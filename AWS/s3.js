// =============================================================
// s3.js — AWS S3: Production Use Cases
// =============================================================
// Covers:
//   1.  Upload small file        — PutObject (buffer / string)
//   2.  Multipart upload         — large files (> 5 MB) via Upload helper
//   3.  Pre-signed PUT URL       — let clients upload directly (no server proxy)
//   4.  Pre-signed GET URL       — time-limited download link for private objects
//   5.  Download object          — GetObject, stream to file
//   6.  Copy object              — server-side copy within or across buckets
//   7.  Delete object            — remove a single key
//   8.  Batch delete             — delete up to 1000 keys in one call
//   9.  List objects             — paginate through keys with a prefix
//   10. Head object              — check existence + metadata without downloading
//   11. Object tagging           — add/read/remove tags for cost allocation or lifecycle
//   12. Lifecycle rule info      — understand expiry / transition rules (reference)
//   13. Server-side encryption   — SSE-S3 and SSE-KMS upload options
//   14. Presigned POST policy    — structured upload with server-enforced limits
//
// Note: s3Upload.js already covers the pre-signed PUT flow used in the
// Express server. This file covers everything else for completeness.
//
// Run:
//   node s3.js
//
// Prerequisites:
//   npm install @aws-sdk/client-s3 @aws-sdk/lib-storage @aws-sdk/s3-request-presigner dotenv
// =============================================================

const {
    S3Client,
    PutObjectCommand,
    GetObjectCommand,
    CopyObjectCommand,
    DeleteObjectCommand,
    DeleteObjectsCommand,
    ListObjectsV2Command,
    HeadObjectCommand,
    PutObjectTaggingCommand,
    GetObjectTaggingCommand,
    CreateMultipartUploadCommand,
    UploadPartCommand,
    CompleteMultipartUploadCommand,
    AbortMultipartUploadCommand,
} = require("@aws-sdk/client-s3");

const { Upload } = require("@aws-sdk/lib-storage");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const { createWriteStream, createReadStream } = require("fs");
const { pipeline } = require("stream/promises");

require("dotenv").config();

// -------------------------------------------------------------
// CLIENT SETUP
// -------------------------------------------------------------
const s3 = new S3Client({
    region: "ap-south-1",
    credentials: {
        accessKeyId: process.env.ACCESS_KEY_ID,
        secretAccessKey: process.env.SECRET_ACCESS_KEY,
    },
});

const BUCKET = process.env.S3_BUCKET || "my-production-bucket";


// =============================================================
// 1. UPLOAD SMALL FILE — PutObject (< 5 MB, in-memory)
// =============================================================
// Use case: store a generated JSON report, a thumbnail image,
// or a small config file. For files larger than 5 MB always use
// multipart upload (see #2) — PutObject has a 5 GB limit but
// large single-part uploads fail more often on network errors.
// -------------------------------------------------------------
async function uploadSmallFile(key, content, contentType = "application/json") {
    const command = new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,                          // path inside the bucket, e.g. "reports/2024/jan.json"
        Body: typeof content === "string" ? Buffer.from(content) : content,
        ContentType: contentType,

        // CacheControl: tells CloudFront / browsers how long to cache this object.
        // "no-cache" forces revalidation. "max-age=31536000" = cache 1 year (for hashed filenames).
        CacheControl: "no-cache",

        // Metadata: arbitrary key-value pairs stored with the object.
        // Retrievable via HeadObject without downloading the body.
        Metadata: {
            uploadedBy: "orders-api",
            environment: process.env.NODE_ENV || "development",
        },

        // StorageClass: cost vs retrieval speed trade-off.
        //   STANDARD           — frequent access (default)
        //   STANDARD_IA        — infrequent access, cheaper storage, retrieval fee
        //   INTELLIGENT_TIERING — auto-moves between tiers based on access patterns
        //   GLACIER_IR         — archive, millisecond retrieval
        //   GLACIER            — archive, minutes/hours retrieval
        StorageClass: "STANDARD",

        // ServerSideEncryption: see #13 for details
        // ServerSideEncryption: "AES256",
    });

    const response = await s3.send(command);
    console.log("Uploaded:", key, "| ETag:", response.ETag);
    return response.ETag;
}


// =============================================================
// 2. MULTIPART UPLOAD — large files (> 5 MB)
// =============================================================
// Use case: upload a 2 GB database export, a video file, or any
// large asset. The Upload helper splits the file into parts
// (default 5 MB each), uploads them in parallel, and retries
// failed parts automatically. Much more reliable than PutObject
// for large files on unstable networks.
// -------------------------------------------------------------
async function uploadLargeFile(key, filePath) {
    const fileStream = createReadStream(filePath);

    const upload = new Upload({
        client: s3,
        params: {
            Bucket: BUCKET,
            Key: key,
            Body: fileStream,
            ContentType: "application/octet-stream",
            StorageClass: "STANDARD",
        },
        // partSize: size of each part in bytes (5 MB minimum, 5 GB maximum)
        partSize: 10 * 1024 * 1024,        // 10 MB parts
        // queueSize: how many parts to upload concurrently
        queueSize: 4,
        // leavePartsOnError: false = automatically abort and clean up on failure
        leavePartsOnError: false,
    });

    // Progress callback — useful for upload bars or CloudWatch metrics
    upload.on("httpUploadProgress", (progress) => {
        const pct = progress.total
            ? Math.round((progress.loaded / progress.total) * 100)
            : "?";
        console.log(`  Upload progress: ${pct}% (${progress.loaded} / ${progress.total} bytes)`);
    });

    const response = await upload.done();
    console.log("Multipart upload complete:", response.Key);
    return response;
}


// =============================================================
// 3. PRE-SIGNED PUT URL — client uploads directly to S3
// =============================================================
// Use case: a mobile app or browser uploads a file directly to S3
// without routing gigabytes of data through your server.
// The server generates a time-limited signed URL; the client PUTs
// to it with the correct Content-Type. Your S3 bucket stays private.
// (This is the pattern already shown in s3Upload.js.)
// -------------------------------------------------------------
async function getPresignedPutUrl(key, contentType, expiresInSeconds = 300) {
    const command = new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        ContentType: contentType,          // client MUST send this exact Content-Type header
    });

    const url = await getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
    console.log("Pre-signed PUT URL (valid for", expiresInSeconds, "s):", url.split("?")[0]);
    return url;
}


// =============================================================
// 4. PRE-SIGNED GET URL — time-limited download link
// =============================================================
// Use case: generate a download link for a private invoice PDF
// that expires in 15 minutes. Send this URL to the user via email
// or API response. The bucket never needs to be public.
// -------------------------------------------------------------
async function getPresignedGetUrl(key, expiresInSeconds = 900) {
    const command = new GetObjectCommand({
        Bucket: BUCKET,
        Key: key,
        // ResponseContentDisposition: tells the browser to download, not render.
        // ResponseContentDisposition: `attachment; filename="${key.split("/").pop()}"`,
    });

    const url = await getSignedUrl(s3, command, { expiresIn: expiresInSeconds });
    console.log("Pre-signed GET URL (valid for", expiresInSeconds, "s)");
    return url;
}


// =============================================================
// 5. DOWNLOAD OBJECT — stream to a local file
// =============================================================
// Use case: a Lambda or EC2 worker downloads a large CSV from S3,
// processes it row-by-row using a stream (no full in-memory load),
// and writes the output back to S3.
// -------------------------------------------------------------
async function downloadToFile(key, destPath) {
    const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
    const response = await s3.send(command);

    // response.Body is a Readable stream — pipe to disk using stream/promises
    await pipeline(response.Body, createWriteStream(destPath));

    console.log("Downloaded:", key, "→", destPath);
    console.log("Content-Length:", response.ContentLength, "bytes");
}

// Or load small files fully into memory as a Buffer:
async function downloadToBuffer(key) {
    const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
    const response = await s3.send(command);

    const chunks = [];
    for await (const chunk of response.Body) {
        chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    console.log("Downloaded to buffer:", key, `(${buffer.length} bytes)`);
    return buffer;
}


// =============================================================
// 6. COPY OBJECT — server-side copy (no data leaves AWS)
// =============================================================
// Use case: move a processed file from an "inbox" prefix to an
// "archive" prefix after processing. No data transfer cost —
// the copy happens entirely within S3 infrastructure.
// Also used for: renaming keys, changing storage class,
// adding/changing metadata without re-uploading the body.
// -------------------------------------------------------------
async function copyObject(sourceKey, destKey, destBucket = BUCKET) {
    const command = new CopyObjectCommand({
        CopySource: `${BUCKET}/${sourceKey}`,   // "sourceBucket/sourceKey"
        Bucket: destBucket,
        Key: destKey,

        // MetadataDirective: COPY = keep original metadata | REPLACE = use new metadata
        MetadataDirective: "COPY",

        // To change storage class on copy (e.g. archive after processing):
        // StorageClass: "STANDARD_IA",

        // To change encryption on copy:
        // ServerSideEncryption: "aws:kms",
        // SSEKMSKeyId: "alias/my-key",
    });

    await s3.send(command);
    console.log("Copied:", sourceKey, "→", destKey);
}


// =============================================================
// 7. DELETE OBJECT — remove a single key
// =============================================================
// Use case: delete a temporary upload after it has been processed
// and moved to its final location.
// -------------------------------------------------------------
async function deleteObject(key) {
    const command = new DeleteObjectCommand({ Bucket: BUCKET, Key: key });
    await s3.send(command);
    console.log("Deleted:", key);
}


// =============================================================
// 8. BATCH DELETE — delete up to 1000 keys in one API call
// =============================================================
// Use case: clean up all temp files for a completed job,
// or expire files not covered by a lifecycle rule.
// One API call instead of N DeleteObject calls.
// -------------------------------------------------------------
async function batchDeleteObjects(keys) {
    const BATCH_SIZE = 1000;  // S3 hard limit per DeleteObjects call

    for (let i = 0; i < keys.length; i += BATCH_SIZE) {
        const batch = keys.slice(i, i + BATCH_SIZE);

        const command = new DeleteObjectsCommand({
            Bucket: BUCKET,
            Delete: {
                Objects: batch.map(key => ({ Key: key })),
                Quiet: true,    // true = only return errors, not every deleted key
            },
        });

        const response = await s3.send(command);

        if (response.Errors?.length > 0) {
            console.error("Delete errors:", response.Errors);
        }

        console.log(`Batch ${Math.floor(i / BATCH_SIZE) + 1}: deleted ${batch.length} keys`);
    }
}


// =============================================================
// 9. LIST OBJECTS — paginate through keys with a prefix
// =============================================================
// Use case: find all report files for a given customer ID,
// or list all pending uploads in an "inbox" folder prefix.
// ListObjectsV2 paginates using ContinuationToken (not page numbers).
// -------------------------------------------------------------
async function listObjects(prefix) {
    let keys = [];
    let token;

    do {
        const command = new ListObjectsV2Command({
            Bucket: BUCKET,
            Prefix: prefix,               // e.g. "invoices/CUST-42/" — acts like a folder filter
            MaxKeys: 100,                 // objects per page (1–1000)
            ContinuationToken: token,
            // Delimiter: "/" — groups keys by "folder" level, returns CommonPrefixes
            // Delimiter: "/",
        });

        const response = await s3.send(command);

        for (const obj of response.Contents || []) {
            keys.push({
                key: obj.Key,
                size: obj.Size,
                lastModified: obj.LastModified,
                storageClass: obj.StorageClass,
            });
        }

        token = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (token);

    console.log(`Listed ${keys.length} objects under prefix: ${prefix}`);
    return keys;
}


// =============================================================
// 10. HEAD OBJECT — check existence + metadata (no body download)
// =============================================================
// Use case: verify a file was uploaded before triggering a
// processing job, or read file size / content-type without
// transferring the full file. Costs 1 GET request (same as GetObject).
// -------------------------------------------------------------
async function getObjectMetadata(key) {
    try {
        const command = new HeadObjectCommand({ Bucket: BUCKET, Key: key });
        const response = await s3.send(command);

        const metadata = {
            exists: true,
            contentLength: response.ContentLength,
            contentType: response.ContentType,
            lastModified: response.LastModified,
            etag: response.ETag,
            storageClass: response.StorageClass,
            metadata: response.Metadata,     // your custom key-value pairs
        };

        console.log("Object metadata:", metadata);
        return metadata;

    } catch (err) {
        if (err.name === "NotFound" || err.$metadata?.httpStatusCode === 404) {
            console.log("Object does not exist:", key);
            return { exists: false };
        }
        throw err;
    }
}


// =============================================================
// 11. OBJECT TAGGING — add tags for lifecycle rules / cost allocation
// =============================================================
// Use case: tag uploaded files with { status: "pending" }.
// An S3 lifecycle rule expires all objects tagged status=processed
// after 30 days, reducing storage costs automatically.
// Also used for AWS Cost Explorer — tag objects by customer/project.
// -------------------------------------------------------------
async function tagObject(key, tags) {
    // tags: { status: "processed", customerId: "CUST-42" }
    const command = new PutObjectTaggingCommand({
        Bucket: BUCKET,
        Key: key,
        Tagging: {
            TagSet: Object.entries(tags).map(([Key, Value]) => ({ Key, Value })),
        },
    });

    await s3.send(command);
    console.log("Tags applied to:", key, tags);
}

async function getObjectTags(key) {
    const command = new GetObjectTaggingCommand({ Bucket: BUCKET, Key: key });
    const response = await s3.send(command);

    const tags = Object.fromEntries(response.TagSet.map(t => [t.Key, t.Value]));
    console.log("Tags on", key, ":", tags);
    return tags;
}


// =============================================================
// 12. SERVER-SIDE ENCRYPTION (SSE) — encrypt at rest
// =============================================================
// Three SSE options (choose one per object or set bucket default):
//
//   SSE-S3  (AES256) — AWS manages keys, free, no extra config.
//                      Set: ServerSideEncryption: "AES256"
//
//   SSE-KMS          — your KMS key, audit trail, key rotation,
//                      cross-account access control. Extra cost per API call.
//                      Set: ServerSideEncryption: "aws:kms"
//                           SSEKMSKeyId: "alias/my-key" (or full ARN)
//
//   SSE-C            — you provide the encryption key in every request.
//                      AWS never stores the key. Key management is your responsibility.
//                      Set: SSECustomerAlgorithm: "AES256"
//                           SSECustomerKey: <32-byte Buffer>
//
// Production recommendation: enable SSE-S3 as the bucket default
// (Bucket → Properties → Default encryption) so every upload is
// automatically encrypted without needing per-request params.
// -------------------------------------------------------------
async function uploadEncryptedWithKMS(key, content, kmsKeyId) {
    const command = new PutObjectCommand({
        Bucket: BUCKET,
        Key: key,
        Body: Buffer.from(content),
        ContentType: "application/json",
        ServerSideEncryption: "aws:kms",
        SSEKMSKeyId: kmsKeyId,    // "alias/my-key" or full ARN
    });

    const response = await s3.send(command);
    console.log("Uploaded with KMS encryption:", key, "| ETag:", response.ETag);
    return response.ETag;
}


// =============================================================
// DEMO — runs all functions with sample data
// =============================================================
async function main() {
    console.log("\n--- S3 Production Use Cases ---\n");

    // 1. Upload a small JSON report
    await uploadSmallFile(
        "reports/2024/jan-summary.json",
        JSON.stringify({ month: "January", revenue: 48200, orders: 312 }),
        "application/json"
    );

    // 2. Check it exists before processing
    await getObjectMetadata("reports/2024/jan-summary.json");

    // 3. Pre-signed GET URL — send to a user for a 15-minute download window
    await getPresignedGetUrl("reports/2024/jan-summary.json", 900);

    // 4. Pre-signed PUT URL — let a client upload directly
    await getPresignedPutUrl("uploads/user-42/profile.jpg", "image/jpeg", 300);

    // 5. Copy processed file from inbox to archive
    await copyObject("inbox/order-export.csv", "archive/2024/order-export.csv");

    // 6. Tag the archived file for lifecycle management
    await tagObject("archive/2024/order-export.csv", { status: "archived", year: "2024" });

    // 7. List all reports under a prefix
    await listObjects("reports/2024/");

    // 8. Batch delete temp files after processing
    await batchDeleteObjects([
        "tmp/job-001/chunk-1.json",
        "tmp/job-001/chunk-2.json",
        "tmp/job-001/chunk-3.json",
    ]);

    // 9. Multipart upload of a large local file
    // await uploadLargeFile("uploads/big-export.csv", "./big-export.csv");

    // 10. Download to buffer (small file)
    // const buf = await downloadToBuffer("reports/2024/jan-summary.json");
    // console.log("Content:", buf.toString());
}

main().catch(console.error);

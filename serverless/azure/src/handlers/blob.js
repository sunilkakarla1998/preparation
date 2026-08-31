// ==============================================================
// src/handlers/blob.js — Azure Functions Blob Trigger Handler
// ==============================================================
// Triggered when a file is uploaded/modified in the "uploads" container.
// Equivalent to AWS S3 Lambda trigger.
//
// Blob trigger binding:
//   context.bindings.myBlob — the blob content (Buffer by default)
//   name                    — the blob name from the path pattern {name}
//
// EventGrid source (recommended over LogsAndContainers):
//   - Near real-time delivery (< 1s vs up to 10 min polling delay)
//   - Requires Event Grid System Topic for the storage account
//   - Scales better at high volume
//
// Use cases:
//   - Image resizing / thumbnail generation
//   - CSV / Excel ingestion into SQL
//   - PDF text extraction
//   - Virus scanning on upload
//   - Metadata extraction and cataloguing
// ==============================================================

'use strict';

const { getDb } = require('../db');

/**
 * @param {import('@azure/functions').Context} context
 * @param {Buffer} blob - the uploaded file content
 */
module.exports = async function process(context, blob) {
  // The blob name comes from the path pattern {name} in serverless.yml
  const blobName = context.bindingData.name;
  const blobSize = blob ? blob.length : 0;

  context.log(`[blob] Processing upload: ${blobName} (${blobSize} bytes)`);

  if (!blob || blobSize === 0) {
    context.log.warn(`[blob] Empty blob received: ${blobName} — skipping`);
    return;
  }

  try {
    // ── Step 1: Determine file type from extension ────────────
    const ext = blobName.split('.').pop().toLowerCase();
    context.log(`[blob] File type: ${ext}`);

    // ── Step 2: Record the upload in SQL ─────────────────────
    const db = getDb();
    await db.query(
      `INSERT INTO file_uploads (fileName, fileSize, fileType, status, uploadedAt)
       VALUES (@fileName, @fileSize, @fileType, 'PROCESSING', GETUTCDATE())`,
      { fileName: blobName, fileSize: blobSize, fileType: ext }
    );

    // ── Step 3: Process by type ──────────────────────────────
    switch (ext) {
      case 'csv':
        await processCsv(context, blob, blobName);
        break;
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
        await processImage(context, blob, blobName);
        break;
      case 'pdf':
        context.log(`[blob] PDF processing not yet implemented: ${blobName}`);
        break;
      default:
        context.log(`[blob] No specific processor for .${ext} — stored metadata only`);
    }

    // ── Step 4: Mark upload as complete ──────────────────────
    await db.query(
      `UPDATE file_uploads SET status = 'COMPLETED' WHERE fileName = @fileName`,
      { fileName: blobName }
    );

    context.log(`[blob] Successfully processed: ${blobName}`);

  } catch (err) {
    context.log.error(`[blob] Failed to process ${blobName}:`, err.message);
    // Update status to FAILED so retries or manual inspection can pick it up
    try {
      await getDb().query(
        `UPDATE file_uploads SET status = 'FAILED', errorMessage = @err WHERE fileName = @fileName`,
        { err: err.message, fileName: blobName }
      );
    } catch (dbErr) {
      context.log.error('[blob] Could not update failure status:', dbErr.message);
    }
    throw err; // Re-throw to trigger Function retry policy
  }
};

// ── CSV processing (example: parse rows into SQL) ────────────
async function processCsv(context, buffer, fileName) {
  const content = buffer.toString('utf8');
  const lines = content.split('\n').filter(Boolean);
  const headers = lines[0].split(',');
  context.log(`[blob/csv] ${lines.length - 1} rows, headers: ${headers.join(', ')}`);
  // TODO: insert rows into the appropriate table via getDb().query(...)
}

// ── Image processing stub (resize, thumbnail, etc.) ─────────
async function processImage(context, buffer, fileName) {
  context.log(`[blob/image] Image received: ${fileName} — thumbnail generation placeholder`);
  // TODO: use sharp / jimp to resize and save back to a thumbnails/ container
}

const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

const client = new S3Client({
    region: "ap-south-2",
});

const getS3Files = async () => {

    const command = new GetObjectCommand({
        Bucket: "testserverlesslambda-v1",
        Key: "runCCT.sh",
    });
    
    const url = await getSignedUrl(client, command, {
        expiresIn: 3600,
    });
    
    return url;
}

module.exports = {
    getS3Files
}
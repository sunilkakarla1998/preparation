const express = require("express");
const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
require('dotenv').config(); 
const cors = require("cors");
const app = express();
app.use(cors());

const s3Client = new S3Client({
    region: "ap-south-1",
    credentials: {
        accessKeyId: process.env.ACCESS_KEY_ID,
        secretAccessKey: process.env.SECRET_ACCESS_KEY
    }
});

app.get("/presigned-url", async (req, res) => {
    try {
        const { fileName, contentType } = req.query;

        const command = new PutObjectCommand({
            Bucket: "testpublicbucketty",
            Key: `encryptionKey/${Date.now()}-${fileName}`,
            ContentType: contentType
        });

        const uploadUrl = await getSignedUrl(
            s3Client,
            command,
            {
                expiresIn: 300
            }
        );

        res.json({
            success: true,
            uploadUrl
        });

    } catch (err) {
        console.error(err);

        res.status(500).json({
            success: false,
            message: err.message
        });
    }
});

app.listen(3000, () => {
    console.log("Server running on port 3000");
});
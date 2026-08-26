// const { S3Client, GetObjectCommand } = require("@aws-sdk/client-s3");
// const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
// require('dotenv').config(); 

// const s3Client = new S3Client({
//   region: "ap-south-1",
//   credentials: {
//     accessKeyId: process.env.ACCESS_KEY_ID,
//     secretAccessKey: process.env.SECRET_ACCESS_KEY,
//   },
// });

// async function generateDownloadUrl() {
// //   const command = new GetObjectCommand({
// //     Bucket: "testpublicbucketty",
// //     Key: "Resume.pdf",
// //   });

//  const command = new GetObjectCommand({
//     Bucket: "testpublicbucketty",
//     Key: "encryptionKey/1782403278877-SKILL.md",
//   });

//   const url = await getSignedUrl(s3Client, command, {
//     expiresIn: 3600, // 1 hour
//   });

//   console.log(url);
// }

// generateDownloadUrl();

// const multiUpload = async () => {
//   // Add a bigger sozed file at the same root folder and try this code. 
//   const {S3Client} = require('@aws-sdk/client-s3'); 
//   const {Upload} = require('@aws-sdk/lib-storage'); 
//   const fs = require('fs'); 

//   let file = await fs.createReadStream('./Redis-Insight-mac-arm64.dmg'); 
//   const s3Client = new S3Client({ region: 'ap-south-2'}); 

//   const upload = new Upload({
//     client: s3Client,
//     params: {
//       Bucket: 'serverless-framework-deployments-ap-south-2-64e1a7aa-dbb2', 
//       Key: 'BigFileRedis.dmg', 
//       Body: file
//     }, 
//     partSize: 10 * 1024 * 1024, 
//     queueSize: 4
//   }); 

//   upload.on('httpUploadProgress', (progress) => {
//     let percentage = Math.round((progress.loaded/progress.total)*100); 
//     console.log("File uploaded : ", percentage);
//   });

//   await upload.done()
//   console.log("File uploaded successfully");

// };

// multiUpload(); 




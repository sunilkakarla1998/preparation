const express = require("express");
const app = express();
const cors = require('cors');
const { getS3Files } = require('./s3.js')
app.use(express.json())
const logger = require("/opt/nodejs/utils.js");

app.use(cors());

app.post('/v1/login', (req, res) => {
    res.send('Ok...Serverless Login API is working!!!!!')
})

app.post('/v1/getPreSignedURL', async (req, res) => {
    let url = await getS3Files(); 
    res.send({url}); 
})

app.post('/v1/pathParam/:pathParam', async (req, res) => {
    let pathParam = req.params.pathParam; 
    let queryParam = req.query.queryParam;
     logger.info("If you see this log, you are accessing Layers utils.js code");

    console.log({pathParam, queryParam})
    res.send({pathParam, queryParam}); 
})

const serverless = require("serverless-http");
module.exports.lambdaServerlessFunction = serverless(app);


// const fs = require('fs');

// const sizeInMB = 50; // change this to desired size
// const content = 'aaaaa';
// const repeatCount = (sizeInMB * 1024 * 1024) / content.length;

// const data = content.repeat(repeatCount);
// fs.writeFileSync('50mb.txt', data);

// console.log('File created: data.txt');


// const axios = require('axios');

// const func = async () => {

//     for (var i = 0; i < 1000; i++) {
//         // try {
//             await axios.get('http://localhost:3000/limit').then((res) => {
//                 console.log("res : ", res.data); 
//             }).catch((err) => {
//                 console.log("err.response.status : ", err.response.status)
//                 console.log("err.response.data : ", err.response.data)
//                 throw err.response.data
//             })
//             console.log(i+1)
//         // } catch (error) {
//         //     // console.log("error.response.status : ", error.response.status)
//         //     // console.log("error.response.data : ", error.response.data)
//         //     // throw error.response.data
//         // };
//     };
// }

// func();

// Basic program to use all daily used npm modules : 
// npm install express dotenv cors helmet morgan cookie-parser
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const app = express();

// Global Middleware Configuration Stack
app.use(helmet()); 
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(morgan('common'));
app.use(cookieParser());
app.use(express.json()); // Built-in parsing engine

// Sample API endpoint
app.get('/api/v1/health', (req, res) => {
  res.json({ status: "healthy", timestamp: new Date() });
});

const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => console.log(`Server handling traffic on port ${PORT}`));
app.listen(3000, () => {
    console.log("Server is running at "+ PORT); 
})

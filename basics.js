// const express = require('express');
// const app = express();


// // CORS : 
// const cors = require('cors');
// let allowedOrigins = ["http://localhost:3000", "http://localhost:3001/", null, 'null']; 

// const allowedOptions = {
//     origin: ((origin, callback) => {
//         console.log("origin : ", origin);
//         if(!origin){
//             return callback(null, true)
//         }
//         if (allowedOrigins.indexOf(origin) !== -1) {
//             callback(null, true)
//         } else {
//             throw Error("Blocked by CORS policy! This origin is not allowed access.")
//         }
//     }),
//     methods: ['GET', "POST"],
//     allowedHeaders: ["Content-Type", "Authorization"],
//     credentials: true
// }

// app.use(cors(allowedOptions))

// app.get('/', (req, res) => {
//     res.send("Working...")
// })

// app.post('/', (req, res) => {

//     res.cookie('key', 'value', {
//         httpOnly: true, 
//         secure: true, 
//         maxAge: 3600000
//     })
   
//     console.log("req.cookies : ", req.cookies.key)

//     res.send({ "data": "Working..." })
// })

// app.listen(3000, () => {
//     console.log("Server is listening at 3000 port")
// });

// // // OS : 

// const os = require('os'); 

// console.log(os.platform()); 
// console.log(os.cpus().length); 
// console.log(os.arch());
// console.log(os.freemem())

// // Path : 
// const path = require('path'); 

// let folderPath = path.join(__dirname, 'public/'); 
// console.log(folderPath); 

// let extName = path.extname('index.html'); 
// console.log(extName); 

// let parsedData = path.parse('/config/src/index.js'); 
// console.log(parsedData); 

// crypto : 

const crypto = require('crypto');



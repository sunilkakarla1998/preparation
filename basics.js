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

// // crypto : 

// const crypto = require('crypto');

// console.log(crypto.randomUUID())

// console.log(crypto.randomBytes(16).toString('hex')); 

// // // DOTENV : 
// require('dotenv').config(); 

// const dbPwd = process.env.DB_PASSWORD; 
// console.log(dbPwd); 

// // CORS 
// const cors = require('cors');

// const express = require('express'); 
// const app = express(); 
// const allowedOrigins = ['http://localhost']
// const corsOptions = {
//     origin: ((origin, callback) => {
//         if(!origin) callback(null, true)
//         if(allowedOrigins.indexOf(origin) !== -1){
//             callback(null, true)
//         }else{
//             callback(new Error("Not a allowed Origin!"))
//         }
//     }), 
//     allowedHeaders: ['Content-Type'], 
//     methods: ['GET', 'POST'], 
//     credentials: true
// }
// app.use(cors(corsOptions))

// app.get('/', (req, res) => {
//     res.send("Working!!!")
// })

// app.listen(3000, () => {
//     console.log("Server is listening at 3000"); 
// }); 


// // Cookie parser : used to parse cookies in the backend : 

// const cookieParser = require('cookie-parser'); 
// const cookie_secret = 'jndiewncwncnewnc'; // To keep the secrets tamper proof. 

// app.use(cookieParser(cookie_secret)); 

// // express rate limit 

// const expressRateLimit = require('express-rate-limit'); 

// let limiter = expressRateLimit({
//     windowMs: 5 * 60 * 1000, 
//     max : 100, 
//     standardHeaders: true, 
//     legacyHeaders: false, 
//     message: {
//         status: 429, 
//         error: 'Too many requests!!!!'
//     }
// })

// const app = require('express')(); 

// // Global limit
// // app.use(limiter); 

// // Limit for each endpoint 
// app.get('/limit', limiter, (req, res) => {
//     res.send("Can't access this message at 101 call in 5 min window") 
// })

// app.get('/unlimit', (req, res) => {
//     res.send("No Rate limit") 
// })

// app.listen(3000, () => {
//     console.log("Server is listening at 3000"); 
// }); 

// // bcrypt : 
// const brcyptFun = async () => {

//     const bcrypt = require('bcrypt');
//     // Creating hash (Registration) 
//     const password = "User@123";
//     const SALT_ROUNDS = 10;

//     let encryptedHash = await bcrypt.hash(password, SALT_ROUNDS);
//     console.log(encryptedHash)
//     // Validating Hash with entered password in Login 
//     let loginPassword = 'User@123';

//     let isMatch = await bcrypt.compare(loginPassword, encryptedHash);
//     console.log("Matching : ", isMatch);
// }

// brcyptFun();

// Here is the change for new_branch branch 

// Just the changes to use git stash 
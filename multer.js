const express = require('express');
const app = express(); 
app.use(express.json());
app.use(express.urlencoded({extended: true})); 
const multer = require('multer'); 

const storage = multer.diskStorage({
    destination : ((req, file, cb) => {
        cb(null, './fileStorage/')
    }), 
    filename: ((req, file, cb) => {
        cb(null, file.originalname)
    })
})

const upload = multer({storage: storage}); 

app.get('/', (req, res) => {
    res.send("API is up and running!")
})

// avatar name is the name of file input field 
app.post('/uploadFilwWithMulter', upload.single('avatar'), (req, res) => {
    console.log({req});
    
    if(!req.file){
        res.statusCode(401);
    }
    res.send("File upload successfully! Check fileStorage folder.")
})

app.listen(3000, () => {
    console.log("Server is listening at port : ", 3000);
}); 
 
let fs = require('fs'); 

// // Asynchronous : 
// // readFile
// fs.readFile('./practice1.js', 'utf8', (err, res) => {
//     if(err){
//         console.log({err});
//     }
//     console.log("Async response");
// }); 

// // // Synchronous : 
// let otp = fs.readFileSync('./practice1.js', 'utf8'); 
// console.log("Sync response");

// console.log("Waiting....");

// Write file : 

// fs.writeFile('./createdFile.txt', "Hello world!!", (err, res) => {
//     if(err){
//         console.log(errr)
//     }
//     console.log("File created successfully");
// })

// fs.appendFile('./createdFile.txt', "\nNew Date added", (err, res) => {
//     if(err){
//         console.log(err)
//     }
//     console.log("File appened successfully"); 
// })

// fs.rename('./createdFile.txt', 'newFile.txt', (err, res)=> {
//     if(err){
//         console.log(err)
//     }
//     console.log("File renamed successfully")
// })


// // Sync : 
// const fun = async () => {
//     await fs.writeFileSync('./syncFile.txt', "Sync file Content", 'utf8')
// }; 

// fun(); 

// // mkdir 

// fs.mkdir('./newFolder/', ((err, res) => {
//     if(err){
//         console.log(err)
//     }
//     console.log(res); 
// }))


// fs.readdir('./newFolder', (err, res) => {
//     if(err){
//         console.log(err)
//     }
//     console.log(res)
// })


// fs.unlink('./newFolder/NewFile.txt', (err, res) => {
//     if(err){
//         console.log(err)
//     }
//     console.log(res)
// })


const fs = require('fs');

// const readStream = fs.createReadStream('50MB.mp4');
// console.log({readStream})
// const writeStream = fs.createWriteStream('destination_copy.mp4');
// console.log({writeStream})

// // Directly pipe the readable data straight into the write stream
// readStream.pipe(writeStream);

// // watch - to watch the changes in the directory

// fs.watch('../streams', (eventType, fileName) => {
//     console.log("---------")
//     console.log(eventType, fileName)
// }); 

// // otp : 
// If change is made and saved file : change stream.js
// If we delete the file : rename stream.js

// // Write stream : 

// const readableStream = fs.createReadStream('50MB.mp4', {
//     encoding: 'utf8', 
//     highWaterMark: 64 * 1024
// }); 

// readableStream.on('data', (chunks) => {
//     console.log({chunks})
// })

// readableStream.on('end', () => {
//     console.log("Reading completed"); 
// }); 

// // Writable stream 
// const writableStream = fs.createWriteStream('newFileText.txt'); 

// writableStream.write('New file content is here'); 
// writableStream.write('\nHere is the second line'); 

// writableStream.end(); 

// console.log(fs.readFileSync('./newFileText.txt', 'utf8'))


// Duplex streams : 


const path = require('path'); 

let folderPath = path.join(__dirname, 'public/'); 
console.log(folderPath); 

let extName = path.extname('index.html'); 
console.log(extName); 

let parsedData = path.parse('/config/src/index.js'); 
console.log(parsedData); 


const fs = require('fs');

const sizeInMB = 50; // change this to desired size
const content = 'aaaaa';
const repeatCount = (sizeInMB * 1024 * 1024) / content.length;

const data = content.repeat(repeatCount);
fs.writeFileSync('50mb.txt', data);

console.log('File created: data.txt');

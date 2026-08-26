const {parentPort, workerData} = require('worker_threads'); 

console.log('Worker Started....'); 
let sum = 0; 

for(var i=0; i<100; i++){
    sum += 1
}
sum += workerData; 

parentPort.postMessage(sum)

console.log('Worker Ended....'); 

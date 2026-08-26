const {Worker} = require('worker_threads'); 
const express = require('express'); 
const app = express(); 
const path = require('path'); 

app.get('/worker', (req, res) => {

    console.log("Entered API..."); 

    const worker = new Worker((path.join(__dirname, 'worker.js')), {workerData: 2000}); 

    worker.on('message', (result) => {
        console.log({result}); 
        res.send(result)
    }); 

    worker.on('error', (error) => {
        console.log({error});
        res.send(error); 
    }); 
    worker.on('exit', (code) => {
        console.log("Process exited with ecit code : ", code); 
    })
}); 

app.listen(3000, () => {
    console.log("Server is istening at 3000 port");
})


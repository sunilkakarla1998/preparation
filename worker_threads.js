// const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

// if (isMainThread) {
//   // --- This is the MAIN THREAD (e.g., your Express server) ---
//   console.log('Main thread: Launching a worker thread to do heavy math...');
//     for(var i=0; i<50; i++){
//         console.log(i);
//     }
//   // Spawn a worker and pass it some data
//   const worker = new Worker(__filename, {
//     workerData: { num: 40 }
//   });

//   // Listen for the result from the worker
//   worker.on('message', (result) => {
//     console.log(`Main thread received result: ${result}`);
//   });

//   worker.on('error', (err) => console.error(err));
  
//   console.log('Main thread: I am NOT blocked! I can still handle web requests!');

// } else {
//   // --- This is the WORKER THREAD ---
//   // It runs completely independently on its own CPU core
//   console.log("Worker thread....");
  
//   const number = workerData.num;
  
//   // Simulate a CPU-heavy task (like calculating a Fibonacci number)
//   function fibonacci(n) {
//     if (n <= 1) return n;
//     return fibonacci(n - 1) + fibonacci(n - 2);
//   }

//   const result = fibonacci(number);

//   // Send the result back to the main thread
//   parentPort.postMessage(result);
// }



function heavyTask() {
    let sum = 0;

    for (let i = 0; i < 10000000000; i++) {
        sum += i;
    }

    console.log("Heavy Task Finished");
}

console.log("Started");

heavyTask();

console.log("Hello World");
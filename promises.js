// const axios = require("axios"); 
// let retryCount = 1; 

// const promiseFun = () => {
//     return new Promise((resolve, reject) => {
//         axios.get("https://jsonplaceholder.typicode.com/posts").then((response) => {
//             resolve(response.data); 
//         }).catch((error) => {
//             if(error.statusCode === 429 && retryCount <= 3){
//                 retryCount++
//                 promiseFun();
//             }else{
//                 reject(error)
//             }
//         })
//     })
// }; 

// const promFun = promiseFun()
// promiseFun().then((value) => {
//     console.log("Value : ", value);
// }).catch((error) => {
//     console.log("Catch : ", error);
// }).finally(() => {
//     console.log("Finllay is here");
// }); 



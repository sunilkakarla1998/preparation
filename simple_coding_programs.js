// // Reverse a string : 
// let str = "abcde";
// let revstr = ""; 
// console.log(str.length);

// // 1. 
// for(var i=str.length-1; i>0; i--){
//     revstr += str[i]
// }

// console.log(revstr);
// // 2.
// revstr = str.split('').reverse().join(""); 
// console.log(revstr);

// // 3. 
// let indexes = Object.keys(str); // To get indexes of an array 
// console.log(indexes);
// indexes = indexes.reverse(); // To reverse an array 

// for (var i of indexes){
//     revstr += str[i]
// }

// console.log(revstr);

// // Palindrome : 
// // 1. 
// let palstr = "malayalam"; 
// let flag = true
// for (var i=0; i<palstr.length-1; i++){
//     if(palstr[i] !== palstr[palstr.length-1 - i]){
//         flag = false
//         break
//     }
// }
// console.log(flag ? "Yes, Its palindrome" : "No, Its not a palindrome");

// // 2. 
// let revpalstr = palstr.split('').reverse().join(''); 
// console.log(palstr === revpalstr ? "Yes, Its palindrome" : "No, Its not a palindrome");

// // Find largest number 
// // 1.
let largarray = [4, 25, 6, 1, 9, 5];
// let largno=0; 
// for(var i=0; i<largarray.length; i++){
//     largarray[i] > largno && (largno = largarray[i])
// }
// console.log(largno);
// // 2. 
// largarray = largarray.sort((a,b) => a-b);
// console.log(largarray[largarray.length-1]);

// // Sort an array  
// let sortarr = [4,1,25,9,2]; 

// // let n = sortarr.length;

// // for (var i=0; i<n; i++){
// //     for (var j=0; j<n-i-1; j++){
// //         if (sortarr[j] > sortarr[j+1]){
// //             let temp = sortarr[j]; 
// //             sortarr[j] = sortarr[j+1]
// //             sortarr[j+1] = temp
// //         }
// //     }
// // }
// // console.log(sortarr);

// // 2. 
// sortarr = sortarr.sort((a,b) => a-b)
// console.log(sortarr);

// // Remove duplicates : 
// let duparr = [1,2,3,1,2,5]; 
// // 1. 
// duparr = [...new Set(duparr)]
// console.log(duparr);

// // 2. 
// let dupfree = []; 
// duparr.forEach((e) => !dupfree.includes(e) && dupfree.push(e)); 
// console.log(duparr);

// // Count charachter occurances : 
// let charocc = 'abccda'; 
// let occobj = {}
// for(var i of charocc){
//     if(occobj[i]){
//         occobj[i] = occobj[i] +1
//     }else{
//         occobj[i] = 1
//     }
// }
// console.log(occobj);


// // Find missing number in an array 
// let missarr = [1,2,9,1,3,5,6]; 

// let sortmissarr = missarr.sort((a,b) => a-b); 
// for(var i=0; i<sortmissarr.length; i++){
//     if(sortmissarr[i] !== (sortmissarr[i+1] -1) && sortmissarr[i] !== sortmissarr[i+1]){
//         console.log("Missing character found : ", sortmissarr[i] +1);
//         break
//     }
// }; 

// JS Classes : 

// class Newclass {
//     constructor(init){
//         this.name = init
//         console.log("this : ", this);
//     }
//     fun = () => {
//         console.log("this.init : ", this.init);
//     }
// }

// const newclass = new Newclass("Sunil"); 
// console.log(newclass.name);

// class ClassName {
//     constructor(param){

//     }
//     funName = () => {

//     }; 
// }; 

// // To detect memory efficiency : 
// setInterval(()=>{

// console.log(
// process.memoryUsage()
// );
// console.log();


// },5000);

// // Retry mechanism using Promise : 

// const retryMech = (count, delay) => {
//     console.log("count : ", count);
//     return new Promise((resolve, reject) => {
//         if(false){
//             resolve("Success");
//         }else{
//             if(count > 0){
//                 count--
//                 setTimeout(() => retryMech(count, delay).then(resolve).catch(reject), delay)
//             }else{
//                 reject("Failed after multiple retries.")
//             }
//         }
//     })
// }

// retryMech(3, 2000).then((value) => {
//     console.log("Success", value);
// }).catch((error) => {
//     console.log("Error : ", error);
// }).finally(() => {
//     console.log("Finally");
// });

// Async asyn/await : 

// const retryFun = async () => {
//     try {
//         let result = await retryMech(3, 2000)
//         console.log(result);
//     } catch (error) {
//         console.log("Error : ", error);
//     }
// }
// retryFun()

// // // Remove consecutive duplicates : 
// let str = "abcdeedcbazkz";
// let finstr = ""

// const fun = (str) => {
//     for (var i = 0; i < str.length; i++) {
//         if (str[i] === str[i + 1]) {
//             str = str.replace(str[i] + str[i + 1], '')
//             return fun(str)
//         } else {
//             if(i === str.length -1){
//                 return str
//             }
//         }
//     };
// }

// console.log("Duplicate free : ", fun(str));




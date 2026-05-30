// // Find two numbers whose sum equals target.
// // output should be 9 
// 0(n)2 Quadratic time complexity solution 
let arr = [1,2,11,7,15]; 
let target = 9

// for(var i=0; i<arr.length; i++){
//     for(var j=i+1; j<arr.length; j++){
//         if(arr[i] + arr[j] === 9){
//             console.log([i, j]);
//             break
//         }
//     }
// }

// // 0(n) linear time complexity solution 

// const fun = (arr, target) => {
//     let set = new Set(); 
//     for (let i=0; i<arr.length; i++){
//         if(set.has(arr[i]))
//             return [arr[i], target - arr[i]]
//         else 
//             set.add(target - arr[i])
//     }
//     return "No possibility"
// }
// console.log(fun(arr, target)); 


// // Move zeros to the end 

// let arr = [0, 1, 0, 0, 2,5, 0, 3, 12]; 
// const moveZeroes = (nums) => {
//   let j = 0; 
//   nums.forEach((item, i) => {
//     if(item !== 0){
//         [nums[i], nums[j]] = [nums[j], nums[i]]
//         j++
//     }
//   })
//   return nums
// };

// // Example
// console.log(moveZeroes(arr));

// // Rotate the array to the right by k steps.
// let nums = [1,2,3,4,5,6,7]
// k = 2

// let right_array = nums.slice(k+1); 
// let left_array = nums.slice(0, k+1);

// console.log([...right_array, ...left_array]); 

// Range sum query - Immutable : 
// let x = [-2,0,3,-5,2,-1]; 

// const sortArray = (x) => {
    
//     let sortedArray = new Array(x.length)
//     sortedArray[0] = x[0]; 
//     for(var i=1; i<x.length; i++){
//         sortedArray[i] = sortedArray[i-1] + x[i]
//     }
//     return sortedArray; 
// }; 


// const fun = (left, right) => {
//     let sArray = sortArray(x); 
//     
//     if (left === 0) {
//         return sArray[right]
//     }else {
//         return sArray[right] - sArray[left-1]
//     }
// }

// console.log(fun(0,2)) // 1
// console.log(fun(2,5)) // -1
// console.log(fun(0,5)) // -3

// // Valid anagram  :

// let s = "anagram"
// let t = "nagaram"
// let obj = {}

// for (var i=0; i<s.length; i++){
//     let ele = s[i]
//     if(obj[ele]){
//         obj[ele] += 1
//     }else{
//         obj[ele] = 1
//     }
// }

// for (var i=0; i<t.length; i++){
//     let ele = t[i]

//     if(obj[ele]){
//         obj[ele]--; 
//     }else{
//         console.log("Not Anagram");
//         break
//     }
//     console.log("Anagram");
//     break
// }

// // Find missing number ; 

// let x = [1,4,2,5,6,7]; 

// x = x.sort((a,b) => a-b) //ascending

// for(var i=0; i<x.length; i++){
//     if(x[i] !== x[i+1]-1 && (x[i+1] !== undefined)){
//         console.log("Missing number is ", x[i]+1)
//     }
// }


// //Find Maximum Consecutive Ones : 
// let x = [1,1,0,1,1,1]; 

// const fun = (x) => {
    
//     let count = 0
//     let maxCount = 0
    
//     for(var i=0; i<x.length; i++){
//         if(x[i] === 1){
//             count++
//             if(count > maxCount){
//                 maxCount = count 
//             }
//         }else{
//             count = 0
//         }
//     }
//     return maxCount; 
// }

// console.log(fun(x)); 

// // Intersection of Two Arrays

// let [arr1, arr2] = [[1,2,3], [2,3,4]]

// let set1 = new Set(arr1); 
// let result = []

// for(var ele of new Set(arr2)){
//     if(set1.has(ele))
//         result.push(ele)
// }
// console.log(result);

// // Add plus one 

// function plusOne(digits) {
    
//     for(var i=digits.length-1; i>=0; i--){
        
//         if(digits[i] <9){
//             digits[i]++
//             return digits
//         }
//         digits[i] = 0
//     }
    
//     digits.unsift(1)
//     return digits
// }

// console.log("------", plusOne([1,2,3,9])); 


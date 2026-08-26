// // Find two numbers whose sum equals target.
// // output should be 9 
// 0(n)2 Quadratic time complexity solution 
// let arr = [1,2,11,7,15]; 
// let target = 9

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
// let nums = [1,2,3,4,5,6,7]; 
// k = 2; 

// let right_array = nums.slice(k+1); 
// let left_array = nums.slice(0, k+1);

// console.log([...right_array, ...left_array]); 
// // 2. 
// function rotate(nums, k) {
//     let n = nums.length; 
    
//     let res = new Array(n)
//     for(var i=0; i<n; i++){
//         res[(i+k)%n] = nums[i]; 
//     }
//     return res
// }

// console.log(rotate([1,2,3,4,5,6,7], 3));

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

// // Find First Non-Repeating Character

// let str = "aabbcdde";

// for(var i=0; i < str.length; i++){
//     if(str[i] !== str[i+1]){
//         console.log(str[i]);
//         break; 
//     }else{
//         i++
//     }
// }; 

// // Find Most Frequent Character

// let x = "javascript"; 
// let obj = {}; 

// for(var i=0; i<x.length; i++){
//     let ele = x[i]; 
//     if(obj[ele]){
//         obj[ele] += 1
//     }else{
//         obj[ele] = 1
//     }
// }

// let [max, count] = [0,0]

// for(var i in obj){
//     if(obj[i] > count){
//         count = obj[i]
//         max = i
//     }
// }
// console.log(count, max); 

// // String Compression 
// // "aabcccccaaa" → "a2b1c5a3"

// let x = "a2b1c5a3"; 
// let str = ""; 

// for(var i=0; i<x.length; i++){
//     str += x[i].repeat(x[i+1])
// }

// console.log(str); 

// // Longest Common Prefix 
// let x= ["flower","flow","flight"]; 

// let maxLength = 0; 
// for(var i=0; i<x.length; i++){
//     if(maxLength < x[i].length){
//         maxLength = x[i].length; 
//     }
// }

// let comPrefix = ''; 

// for(var i=0; i<maxLength; i++){
//     if((x[0][i] === x[1][i]) && (x[0][i] === x[2][i])){
//         comPrefix += x[0][i]
//     }
// }
// console.log(comPrefix)
// // OR 
// let x = ["flower", "flow", "flight"]; 
// let prefix = x[0]

// for(var i=1; i<x.length; i++){
//     while(!x[i].startsWith(prefix)){
//         prefix = prefix.slice(0,-1); 
//     };
// };


// console.log(prefix); 

// // Remove Consecutive Duplicates
// let x = "aabbccdd"; 
// let result = ''; 

// for(var i=0; i<x.length; i++){
//    if(x[i] !== x[i+1]){
//         result += x[i]
//    }
// }

// console.log(result); 

// Longest Substring Without Repeating Characters 
let x = "abcabcbb"; 

let set = new Set(); 
let maxLen = 0;
let left = 0; 

for(var right=0; right<x.length; right++){

    while(set.has(x[right])){
        set.delete(x[left]);
        left++; 
    }
    set.add(x[right]);

    maxLen = Math.max(maxLen, right-left+1); 
}

console.log(maxLen); 

// ----------------------------- Arrays ---------------------------------
// // // Find Largest Element
// let x = [5, 2, 9, 1]; 

// let big = 0; 
// let second = 0 // second larges element 
// for(var i=0; i<x.length; i++){
//     if(x[i] > big){
//         if(big !== 0){
//             second = big
//         }
//         big = x[i]
//     }
// }
// console.log(big, second);

// // Remove adjacent consecutive duplicates

// let x = "abcdeedcbazkz"; 
// let res = []

// for(var i=0; i<x.length; i++){
//     let las_ele = res[res.length - 1]
//     if(res.length > 0 && las_ele === x[i]){
//         res.pop()
//     }else{
//         res.push(x[i])
//     }
// }
// res = res.join('');

// console.log(res); 

// // Best selling price : 
// let prices = [7,1,5,3,6,4];

// let curMin = prices[0]; 
// let curMax = 0; 

// for(var i=0; i<prices.length; i++){
    
//     curMin = Math.min(prices[i], curMin);
//     curMax = Math.max(curMax, prices[i] - curMin); 
// }

// console.log(curMax) // 5 

// // Valid paranthesis : 

// // Example usage:
// const isValid = (paranthesis) => {
//     let expectedPara = {
//         "{": "}", 
//         "[": "]", 
//         "(": ")"
//     }; 
//     let stack =[]

//     for(var i=0;i<paranthesis.length; i++){
//         let ele = paranthesis[i]; 
//         if(expectedPara[ele]){
//             stack.push(expectedPara[ele])
//         }else{
//             if(stack.pop() !== ele){
//                 return false
//             }
//         }
//     };
//     return true; 
// };


// console.log(isValid("{[()]}")); // Output: true
// // console.log(isValid("{[(])}")); // Output: false

// // Merge Two sorted arrays : 

// let [x, y] = [[1,3,5], [2,4,6]];

// console.log(x, y); 

// let i=0; 
// let j=0; 
// let result =[]

// while(i< x.length && j<y.length){
//     if(x[i] < y[j]){
//         result.push(x[i])
//         i++
//     }else{
//         result.push(y[j])
//         j++
//     }
// }

// while(i< x.length){
//     result.push(x[i])
//     i++
// }

// while(j< y.length){
//     result.push(y[j])
//     j++
// }

// console.log(result); 

// // Maximum Sub Array : 
// let x = [-2,1,-3,4,-1,2,1,-5,4]; 
// let curSum = x[0];
// let maxSum = x[0];

// for(var i=0; i<x.length; i++){
//   curSum = Math.max(x[i], x[i] + curSum);
//   maxSum = Math.max(curSum, maxSum)
// };

// console.log(maxSum);

// // Product of Array Except Self
// let x = [1,2,3,4]; 

// let res = new Array(x.length).fill(1); 

// let prefix = 1;

// for(var i=0; i<x.length; i++){
//     res[i] = prefix;
//     prefix *= x[i]
// }

// let suffix = 1;
// for(var i=x.length-1; i>=0; i--){
//     res[i] *= suffix;
//     suffix *= x[i]
// }

// console.log(res)

// // Longest Substring Without Repeating Characters
// let x = "abcabcbb"; 
// let res = [];
// let max = 1; 
// let count = 0

// for(var i=0; i<x.length; i++){
    
//     if(res.includes(x[i])){
//         res = []
//         count = 0
//     }else{
//         count += 1
//         res.push(x[i])
//         if(count > max){
//             max = count
//         }
//     }
// }

// console.log(max); 

// // Container With Most Water
// let x = [1,8,6,2,5,4,8,3,7];

// let left = 0;
// let right = x.length -1;
// let maxArea = 0; 

// while (left < right){
    
//     let width = right - left; 
//     let currArea = Math.min(x[right], x[left]) * width; 
//     maxArea = Math.max(maxArea, currArea)
//     if(x[left] < x[right]){
//         left++
//     }else{
//         right--
//     }
// }

// console.log(maxArea); // 49 

// // Break palindrome : 
// let x = 'abccba'; 

// const fun = (x) => {
//     if(x.length === 1)
//         x = ""
//     x = x.split('')
    
//     for(var i=0; i<x.length/2; i++){
//         if(x[i] !== 'a'){
//             x[i] = 'a'
//             return x.join('')
//         }
//     }
//     x[x.length - 1] = 'b'; 
//     return x.join(''); 
// }

// console.log(fun(x)); 

// // Find the contiguous subarray with the largest sum
// let x = [-2,1,-3,4,-1,2,1,-5,4]; 

// function ABC (x){
//     let curSum = x[0]; 
//     let maxSum = x[0]; 
//     let tempStart = 0;
//     let start = 0;
//     let end = 0; 
    
//     for(var i=1; i<x.length; i++){
//         if(x[i] > curSum + x[i]){
//             curSum = x[i]
//             tempStart = i
//         }else{
//             curSum += x[i]
//         }
//         if(curSum > maxSum){
//             maxSum = curSum; 
//             start = tempStart;
//             end = i
//         }
//     }
//     return {
//         maxSum, 
//         contiguousArray: x.slice(start, end+1)
//     }
// }

// console.log(ABC(x)); 

// You are given an array of meeting times [start, end]. A person can attend all meetings if none of them overlap. 
// Write a function: function canAttend(meetings) { ... } 
// Example 1: 
// canAttend([[1,3], [2,4], [5,6]]); 
// Output: false  (because [1,3] and [2,4] overlap) 
// Example 2: 
// canAttend([[1,2], [3,4], [5,6]]); 
// Output: true  (no overlaps) 

// function canAttend(meetings) {
//     if (meetings.length <= 1) return true;

//     // Sort by start time
//     meetings.sort((a, b) => a[0] - b[0]);

//     for (let i = 1; i < meetings.length; i++) {
//         const prevEnd = meetings[i - 1][1];
//         const currStart = meetings[i][0];

//         // Overlap condition
//         if (currStart < prevEnd) {
//             return false;
//         }
//     }

//     return true;
// }

// // Examples
// console.log(canAttend([[1,3], [2,4], [5,6]])); // false
// console.log(canAttend([[1,2], [3,4], [5,6]])); // true

// // Find the least length consecutive array which give the expected sum

// const x = [2, -1, 2, 1, 2, 1, 1, 3];
// const sum = 3;

// let map = new Map();
// let minLength = Infinity; 
// let curSum = 0;
// let finArr = []

// for(var i=0;i<x.length;i++){
//     curSum += x[i];
    
//     let neededSum = curSum - sum; 
//     if(map.has(neededSum)){
//         let prevIndex = map.get(neededSum);
//         let length = i-prevIndex; 
        
//         if(minLength > length){
//             minLength  = length
//             finArr = x.slice(prevIndex+1, i+1); 
//         }
        
//     }
//     map.set(curSum, i)
// };

// console.log(minLength, finArr)

// // Flatten an Array without a global array : 
// function flatten(arr) {
//   return arr.reduce((acc, item) => {
//     return acc.concat(
//       Array.isArray(item) ? flatten(item) : item
//     );
//   }, []);
// }

// console.log(flatten([1, [2, [3]], 4]));

// Valid palindrome 
let x = 'MalayalaM';
let n = x.length

for(var i=0; i<x.length/2; i++){
    console.log(x[i], x[n-i-1]); 
    
    if(x[i] !== x[n-i-1]){
        console.log("Not a palindrome")
    }
}

// // Trapping Rain Water -- IMP (Need to learn) : 
// let x = [0,1,0,2,1,0,1,3,2,1,2,1]; 

// let left = 0;
// let right = x.length-1;

// let leftMost = 0;
// let rightMost = 0;

// let water = 0; 

// while(left < right){
    
//     if(x[left] < x[right]){
        
//         if(x[left] >= leftMost){
//             leftMost = x[left]
//         }else{
//             water += leftMost - x[left]
//         }
//         left++
//     }else{
//         if(x[right] >= rightMost){
//             rightMost = x[right]; 
//         }else{
//             water += rightMost - x[right]; 
//         }
//         right--; 
//     }
// }

// console.log(water); 

// Best time to buy and sell : 
let x = [7,1,5,3,6,4]; 

let minPrice = Infinity
let maxPrice = 0; 

for(var i=0; i<x.length; i++){
    
    let price = x[i]; 
    if(minPrice > price){
        minPrice = price; 
    }
    maxPrice = Math.max(maxPrice, price - minPrice)
};

console.log(maxPrice); 

// Longest Repeating character replacement : 
let s = "AABABBA", k = 1; 

const fun = (s, k) => {
    let left = 0;
    let maxCount = 0;
    let maxLength = 0; 
    let freq = {}; 

    for(var right=0; right<s.length; right++){
        let char = s[right]; 
        freq[char] = (freq[char] || 0) + 1; 

        maxCount = Math.max(maxCount, freq[char]); 

        if(right-left + 1 - maxCount > k){
            freq[s[left]]--;
            left++
        }
        maxLength = Math.max(maxLength, right-left + 1); 

    }
    return maxLength; 

}

console.log(fun(s, k)); 

// 	Permutation in String -- Need to learn 

// Binary Search : 
let x = [1,2,3,4,5]; 
let target = 2; 

let left = 0;
let right = x.length-1; 

while (left <= right){
    let mid = left + Math.floor((right-left)/2);

    if(x[mid] === target){
        console.log(x[mid], 'found')
        break
    }else if(x[mid] < target){
        left = mid + 1
    }else{
        right = mid - 1
    }
}

// Climbing stairs : 
let x = 10;

if(x === 2) console.log('x is 10'); 

let prev1 = 2; 
let prev2 = 1; 

for(var i=3; i<=x; i++){
    let current = prev1 + prev2; 
    prev2 = prev1; 
    prev1 = current
}

console.log(prev1)

// Merged Intervals : 
let x = [[1, 10], [2, 5], [3, 7]]

x = x.sort((a,b) => a[0] - b[0]); 

let merged = [x[0]]; 

for(var i=1; i<x.length; i++){
    let curEle = x[i];
    let lastEle = merged[merged.length-1]; 

    if(lastEle[1] >= curEle[0]){
        lastEle = Math.max(lastEle[1], curEle[1]); 
    }else{
        merged.push(curEle); 
    }
}

console.log(merged); 

// Longest Palindromic Substring : 
let x = "babad"; 
let maxLen = 0; 
let start = 0; 

const expandFromCorner = (left, right) => {
    while(left >= 0 && right < x.length && x[left] === x[right]){
        left--; 
        right++; 
    }
    return right - left - 1; 
}

for(var i=0; i<x.length; i++){

    let len1 = expandFromCorner(i,i); 
    let len2 = expandFromCorner(i, i+1); 
    let len = Math.max(len1, len2); 

    if(len > maxLen){
        maxLen = len; 
        start = i-Math.floor((len-1)/2); 
    }
}

console.log(x.substring(start, start+maxLen)); 

// Flatten Deep Nested Object
let x = {
a:1,
b:{
   c:{
      d:2
   }
}
}

let res = {}; 

const fun = (obj, parentKey) => {

    for(var key in obj){

        let newKey = parentKey ? `${parentKey}.${key}` : key; 

        if(typeof obj[key] === 'object'){
            fun(obj[key], newKey); 
        }else{
            res[newKey] = obj[key]; 
        }
    }
    return res; 

}

console.log(fun(obj)); 

// Ratelimiting per each IP in a window time period and for no of requests : 
const express = require('express');
const app = express(); 
let map = new Map(); 

const rateLimiter = ((req, res, next) => {

    let ip = req.ip; 


    let window_ms = 60 * 1000; 
    let max_no_of_request = 5; 

    let now = new Date(); 

    let record = map.get(ip); 

    if(!record){
        map.set(ip, {
            count: 1, 
            windowStart: now
        })
        return next()
    }

    if(now - record.windowStart >= window_ms){
        map.set({
            count: 1, 
            windowStart: now
        })
        return next()
    }

    if(record.count >= max_no_of_request){
        res.status(429).json({
            message: 'Too many requests', 
            status: 429 
        })
    }

    record.count++; 
    return next()

}); 

app.get('/test', rateLimiter, (req, res) => {

})

app.listen(3000, () => {
    console.log('Server is listening at 3000')
})

// Retry API call with exponential backoff
let count = 0; 

const retryFun = (maxCount, time) => {
    if(count < maxCount){
    try {
        let res = axios.get('url');
        return res; 
    } catch (error) {
        count++
        let backOffTime = time *= 2 
        setTimeout(retryFun(count, backOffTime), backOffTime * 1000); 
    }

}else{
    res.status(500).json({
        message: 'Not working', 
        status: 429 
    })
}
}; 

retryFun(0, 1); 


try {
    let res = axios.get('url', {
        timeout: 5000
    })    
    return res; 
} catch (error) {
    if(error.message === 'ECONNABORTED'){
        throw new Error("Server took long time to respond"); 
    }
}

let urls = new Array(100).fill(1); 
let result = []; 

const batchOperation = (batchSize) => {

    for(var i=0; i<urls.length; i += batchSize){
        let batch = urls.slice(i, i+batchSize); 

        let batchPromises = batch.map((e) => {
            let otp = fetch(e); 
            if(!otp){
                throw new Error("Error is occured"); 
            }
            return otp; 
        }); 
        let batchResult = await Promise.allSettled(batchPromises); 
        result.push(batchResult); 
    }

}

batchOperation(10); 

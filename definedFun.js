// // -------------------------------- Strings --------------------------------
// // slice : 
// let x = "nodejs"; 
// console.log(x.slice(1, 4)); // 0de
// console.log(x.slice(2)) // dejs
// console.log(x.slice(-2)) // js

// // substring 
// console.log(x.substring(1, 4)) // ode
// console.log(x.substring(2)) // dejs
// console.log(x.substring(-2)) // Does not support 

// // chatAt 
// console.log(x.charAt(1)) // 0
// console.log(x.charAt(4)) // j 

// // split 
// console.log(x.split('d')) // ["no", "ejs"]

// // replace()
// console.log(x.replace("d", "r")) // norejs
// console.log(x.replace("d", "")) // noejs

// // replaceall 

// x = "little"
// console.log(x.replaceAll('l', '')) // itte

// // includes() is case sensitive 
// console.log(x.includes('l')); // true

// // indexOf 
// console.log(x.indexOf('l')); // 0 - first index found 
// console.log(x.lastIndexOf('l')) // 4

// // trim 
// let str = "   hello   ";
// console.log(str.trim()); // hello - removes spaces on left and right side of string 

// -------------------------------- Arrays ---------------------------------------
// // pop()

// let arr = [1,2,3]; 
// console.log(arr.pop()) // [1,2] - removes and returns last element 
// console.log(arr)

// // // shift()

// let sft = [1,2,3]; 
// console.log(sft.shift()) // Removes and returns first element 
// console.log(sft)

// // unsift()
// let unsft = [1,2,3]; 
// unsft.unshift(6); // Adds 6 element to the first of array
// console.log(unsft); 

// // slice : 
// let arrsl = [1,2,3,4,5]; 
// console.log(arr.slice(1,4)); // [2,3,4] - Removes selected indexed elements from arrsl, but not affect original array
// console.log(arrsl); 

// // find : 
// let ar = [1,2,3,4,5]; 
// let res = ar.find(x => x > 3); 
// console.log(res) // finds the first matching element 

// // findIndex()

// let findres = ar.findIndex(x => x === 3); 
// console.log(findres); 

// // reduce : 

// let redar = [1,3,4,5,6,7]; 
// let finarr = redar.reduce((acc, total) => {
//     return acc + total
// }, 0)
// console.log(finarr) //26 

// // some - If any elemt of array matches 
// let somarr = [1,2,3,4,1,2,3]; 

// let somres = somarr.some(e => e === 2); 
// console.log(somres) // true - as 2 element exists 

// // every()
// let evres = somarr.every(e => e === 2); 
// console.log(evres) // false - as not every element of array has 2 element

// // join()
// console.log(somarr.join('')); // 1234123

// // toString()
// console.log(somarr.toString()) //1,2,3,4,1,2,3

// // .reverse()
// let arraY = [1,2,3,1, 9]; 
// console.log(arraY.reverse()); // reverse whole array 
// console.log(arraY.sort((a,b) => a-b)) //ascending (only numeric sort)

// //validate Array 
// console.log(Array.isArray(arraY)) //true 

// // -------------------------------- Objects --------------------------------

// let user = {
//     name: "Sunil",
//     age: 25
// };

// // To get only keys and values 
// console.log(Object.keys(user)); 
// console.log(Object.values(user))
// console.log(Object.entries(user)) // [["name", "Sunil"], ["age", 25]]

// // assign
// Object.assign(user, {area: "HAL"}); // add another key value pair to object
// console.log(user) 

// // Checking if key exists or not : 
// console.log(Object.hasOwn(user, 'name')); // true 

// console.log(user.hasOwnProperty('name')); // true 

// // // Object.freeze() - Prevents modification
// // Object.freeze(user); 
// // user.name = "Anil";
// // console.log(user.name); // Sunil

// // Object.seal() - Allows modifying existing properties but not adding/removing (Need to comment free code to make this work)
// Object.seal(user); 
// user.name = "Anil";
// console.log(user.name); // Anil

// user.pincode = 560017
// console.log(user.pincode) //undefined

// // Loop through an object : 
// for(let key in user){
//     console.log(key, user[key])
// }

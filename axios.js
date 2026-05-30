// const axios = require('axios');
// const axiosRetry = require('axios-retry').default;

// const client = axios.create();

// // Automatically retry failed requests
// axiosRetry(client, { 
//     retries: 3, 
//     // Automatically recalculates delays using exponential backoff + jitter
//     retryDelay: axiosRetry.exponentialDelay,
//     // Only retry if it was a network error or a 5xx server status code
//     retryCondition: (error) => {
//         return axiosRetry.isNetworkOrIdempotentRequestError(error) || error.response?.status >= 500;
//     }
// });

// // Use this client normally anywhere in your app
// client.get('https://api.example.com/data')
//     .then(res => console.log(res.data));

// Axios : 

const axios = require('axios'); 

// axios.get('https://jsonplaceholder.typicode.com/posts').then((response) => {
//     console.log(response.data);
// }).catch((error) => {
//     console.log(error)
// }); 

// POST : 
let reqBody = {title: "Here is the title", data: "Here is the body"}; 
axios.post('http://localhost:3000/bodycheck', reqBody).then((response) => {
    console.log(response.data);
}).catch((error) => {
    console.log(error)
}); 


axios.post('endpoint', body, headers).then((response) => {

}).catch((error) => {

}); 

// create client  ;
let client = axios.create({
    baseUrl: '', 
    timeout: 5000, 
    headers: {
        "Content-Type": "application/json"
    }
})

client.get('').then((data) => {console.log(data)}).catch((error) => {console.log(error)}); 


client.interceptors.request.use((config) => {

})

client.interceptors.response.use((response) => {
    
})

//     // Automatically handle 401 Unauthorized responses
//     if (response.status === 401) {
//         // Redirect to login page
//         window.location.href = '/login';
//     }
//     return response;
// }, (error) => {
//     return Promise.reject(error);
// });      


// // src/api/client.js
// const apiClient = axios.create({
//   baseURL: 'https://api.production-server.com/v1',
//   timeout: 5000, // Aborts the request automatically if the server lags for more than 5 seconds
//   headers: { 'X-Custom-Header': 'foobar' }
// });

// export default apiClient;

// // src/components/Profile.js
// // Now you can just use clean relative paths anywhere!
// apiClient.get('/users/me');

// axios.interceptors.request.use((config) => {
//     const token = localStorage.getItem('user_jwt_token');
//     if (token) {
//         // Automatically injects the bearer authorization header to every outbound call
//         config.headers.Authorization = `Bearer ${token}`;
//     }
//     return config;
// }, (error) => {
//     return Promise.reject(error);
// });

// axios.interceptors.response.use((response) => {
//     return response; // Pass successful responses straight through
// }, (error) => {
//     if (error.response && error.response.status === 401) {
//         console.warn("Token expired! Redirecting to login screen...");
//         window.location.href = '/login';
//     }
//     return Promise.reject(error);
// });
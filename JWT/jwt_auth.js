
require('dotenv').config();
const express = require('express');
const app = express();
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
const { createdJWT, verifyJWT, decryptJWT } = require('./util.js');
const { createClient } = require('redis')
const redisClient = createClient({
    url: 'redis://localhost:6379'
}); 

redisClient.on('error', (err) => {
    console.log("Redis is not connected : ", err)
}); 

if(!redisClient.isOpen){
    redisClient.connect(); 
    console.log("Redis connected!!!")
}

app.post('/login', async (req, res) => {
    console.log(req);

    //create tokens ; 
    let accessJWT = await createdJWT('access', req.body);
    let refreshJWT = await createdJWT('refresh', req.body);
    redisClient.set(`refreshToken:${req.body.userId}`, refreshJWT)
    console.log({ accessJWT, refreshJWT })
    res.json({ accessJWT, refreshJWT })

});

app.post('/profile', async (req, res) => {

    let jwt = req.headers.authorization;
    console.log("req.headers.authorization : ", req.headers.authorization)
    jwt = jwt.split(" ")[1]; 

    try {
        await verifyJWT(jwt, 'access');
    } catch (error){
        console.log("Token Expired!!!")
        throw {
            status: 401,
            message: 'Access token is expired, call /token to get refresh token', error
        }
    }
    res.json({ user: "Sunil", area: "HAL", id: "12345" })
});


app.post('/token', async (req, res) => {
    let userData = req.body;
    let jwt = await redisClient.get(`refreshToken:${userData.userId}`); 
    console.log("jwt : ", jwt); 

    //Validate refresh token : 
    try {
        await verifyJWT(jwt, 'refresh');
    } catch(error) {
        console.log("Token expired", error)
        throw {
            status: 401,
            message: "Refresh token is expired"
        }
    }

    let accessJWT = await createdJWT('access', userData);
    res.json({ accessJWT });

});

app.listen(3000, () => {
    console.log("App is listening at 3000 port")
});


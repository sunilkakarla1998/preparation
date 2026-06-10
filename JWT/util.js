const jwtClient = require('jsonwebtoken'); 

const createdJWT = (type, userData) => {
    if(type === 'access'){
        return jwtClient.sign(userData, process.env.JWT_ACCESS_SECRET_KEY, {expiresIn: '5min'})
    }else if(type === 'refresh'){
        return jwtClient.sign(userData, process.env.JWT_REFRESH_SECRET_KEY, {expiresIn: '7 days'})
    }else{
        throw "Invalid type to generate token!"
    }
}

const verifyJWT = (jwt, type) => {
    if(type === 'access'){
        return jwtClient.verify(jwt, process.env.JWT_ACCESS_SECRET_KEY)
    }else if(type === 'refresh'){
        return jwtClient.verify(jwt, process.env.JWT_REFRESH_SECRET_KEY)
    }else{
        throw "Invalid type to verify token!"
    }
}

const decryptJWT = (jwt, type) => {
    console.log("To be Done")
}

module.exports = {
    createdJWT, 
    verifyJWT, 
    decryptJWT
}

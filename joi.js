const express = require('express'); 
const app = express(); 
app.use(express.json()); 
const joi = require('joi'); 

let registrationSchema = joi.object({
    username: joi.string()
    .required()
    .min(3)
    .max(10)
    .alphanum()
    .messages({
        'string.min': 'Message length should be min 3', 
        'string.max': 'Message length should be max 10', 
        'any.required': 'Its a mandatory field', 
    }),
    age: joi.number()
    .required()
    .min(18)
    .max(99)
    .messages({
        'any.required': 'Age is a mandatory field', 
        'number.min': 'Min number is 18', 
        'number.max': 'Max number is 99'  
    })
}); 

const validateReq = (schema) => {
    return (req, res, next) => {
        let {error, value} = schema.validate(req.body, {abortEarly: false})
        if(error){
            throw error
        }
        req.body = value
        next()
    }
}

app.post('/validate', validateReq(registrationSchema),  (req, res) => {
    res.send('Validated successfully'); 
}); 

app.listen(3000, () => {
    console.log('Server is listening at 3000'); 
}); 


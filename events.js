const eventEmitter = require('events'); 
const event = new eventEmitter(); 
let data = {
    name: 'Sunil', 
    age: 24, 
    area: 'HAL'
}

event.on('greet', (message) => {
    console.log({message})
}); 

event.emit('greet', data); 


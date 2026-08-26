
// const Redis = require('ioredis'); 

const Redis = require('ioredis'); 
// const {Redis} = require('@upstash/redis'); 

const redis = new Redis({
    // To use ioredis - Live TCP connection 
    // host: '127.0.0.1', 
    // port: 6379, 
    // password: '' // optional for local 

    // Hosted Redis Config : 
    host: 'orthogonal-box-ear-30455.db.redis.io', 
    username: 'default', 
    password: 'cQZryz18RphehXC1khhrzwCyVtqzQtQK', 
    port : 10804


    // // For Upstash Config - HTTP connection 
    // url: 'https://sincere-kitten-129378.upstash.io', 
    // token: 'gQAAAAAAAfliAAIgcDFmYmI5YTdkM2M5YWY0MGQ4OTU1NjY0NGQzMTNhY2E4Mw'
});
redis.on('connect', () => { console.log('Redis server connected'); })
redis.on('ready', () => { console.log('Ready to serve requests!!'); })
redis.on('reconnecting', () => { console.log("Reconnecting!!") }); 
redis.on('error', (e) => { console.log('Error is : ', e); }); 
redis.on('end', () => { console.log('Redis connection is Ended!!'); })


const workWithRedis = async () => {
    redis.set('id', '123456'); 

    let id = await redis.get('id');
    console.log({id}); 
    // await redis.del('id'); 
    // console.log("Sould not find id, as its is deleted ", await redis.get('id')); 

    // redis.hset('object', {
    //     id: 123, 
    //     name: 'sunil', 
    //     age: 24 
    // });

    // console.log("Whole object : ", await redis.hgetall("object"));
    // console.log("Specific key's value : ", await redis.hget("object", "name"));

    // console.log("Lets delete age from object")

    // await redis.hdel('object', 'age'); 

    // console.log('Object after age is deleted', await redis.hgetall('object'));

    // // Add TTL : 
    // await redis.set('keyWithTTL', 'ValueWillBeExpiredIn60Sec', 'EX', 60); 

    // console.log("To check how many secs are still left to expire : ", await redis.ttl('keyWithTTL'));

    // // TO check if data existance : 
    // let res = await redis.exists('id'); 
    // console.log(res ? 'Exists' : 'Deleted');
        
    // await redis.set('id', 'ShouldAddTTL');
    // console.log("Should not have TTL assigned now (-1) : ", await redis.ttl('id'));
    // await redis.expire('id', 60); 
    // console.log('Now check the TTL in sec : ', await redis.ttl('id'));
    
    // To disconnect from Redis : 
    redis.quit(); 

    // Health check 
    // console.log("Should return PONG if its healthy : ", await redis.ping());
    
}; 

workWithRedis(); 


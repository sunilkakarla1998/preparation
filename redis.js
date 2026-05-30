const redis = require("redis");

const client = redis.createClient();
await client.connect();

async function getUser(id) {
    const cached = await client.get(id);
    if (cached) {
        console.log("Cache Hit");
        return JSON.parse(cached);
    }

    console.log("DB Query");

    const user = await fetchUser();

    await client.set(
        id,
        JSON.stringify(user),
        {
            EX: 60
        }
    );
    return user;
}
const redis = require('redis');
const dotenv = require('dotenv');

dotenv.config();

let redisClient;

if (process.env.USE_REDIS === 'true') {
    redisClient = redis.createClient({
        url: process.env.REDIS_URL || 'redis://localhost:6379'
    });

    redisClient.on('error', (err) => console.error('Redis Client Error', err));
    redisClient.on('connect', () => console.log('Connected to Redis Successfully'));

    (async () => {
        try {
            await redisClient.connect();
        } catch (error) {
            console.error('Could not connect to Redis:', error);
        }
    })();
} else {
    console.log('Redis is disabled (USE_REDIS=false). Falling back to direct database / in-memory modes.');
    // Create a mock client so that any direct client calls (like keys, del, connect) don't crash
    redisClient = {
        get: async () => null,
        set: async () => 'OK',
        del: async () => 0,
        keys: async () => [],
        connect: async () => {},
        quit: async () => {},
        on: () => {}
    };
}

module.exports = redisClient;

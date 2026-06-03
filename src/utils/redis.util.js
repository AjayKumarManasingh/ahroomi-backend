const redisClient = require('../config/redis');

// In-memory store fallback for crucial transient data like OTPs when Redis is OFF
const inMemoryStore = new Map();

/**
 * Set a value in Redis or in-memory store with an optional expiration time
 * @param {string} key 
 * @param {any} value 
 * @param {number} ttlSeconds - Time to live in seconds
 */
const set = async (key, value, ttlSeconds = 3600) => {
    if (process.env.USE_REDIS === 'true') {
        const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
        await redisClient.set(key, stringValue, {
            EX: ttlSeconds
        });
    } else {
        // If Redis is disabled, save crucial transient data (like OTPs) in-memory
        if (key.startsWith('otp:')) {
            const expiresAt = Date.now() + (ttlSeconds * 1000);
            inMemoryStore.set(key, { value, expiresAt });
            // Set an auto-delete timeout to clear memory
            setTimeout(() => {
                inMemoryStore.delete(key);
            }, ttlSeconds * 1000);
        }
    }
};

/**
 * Get a value from Redis or in-memory store
 * @param {string} key 
 * @returns {Promise<any>}
 */
const get = async (key) => {
    if (process.env.USE_REDIS === 'true') {
        const value = await redisClient.get(key);
        if (!value) return null;
        
        try {
            return JSON.parse(value);
        } catch (e) {
            return value;
        }
    } else {
        if (key.startsWith('otp:')) {
            const record = inMemoryStore.get(key);
            if (!record) return null;
            if (Date.now() > record.expiresAt) {
                inMemoryStore.delete(key);
                return null;
            }
            return record.value;
        }
        return null; // Return null for general caches, forcing DB lookup
    }
};

/**
 * Delete a key from Redis or in-memory store
 * @param {string} key 
 */
const del = async (key) => {
    if (process.env.USE_REDIS === 'true') {
        await redisClient.del(key);
    } else {
        if (typeof key === 'string') {
            inMemoryStore.delete(key);
        } else if (Array.isArray(key)) {
            key.forEach(k => inMemoryStore.delete(k));
        }
    }
};

/**
 * Set a key only if it doesn't exist (useful for simple locks or unique OTPs)
 */
const setNX = async (key, value, ttlSeconds = 300) => {
    if (process.env.USE_REDIS === 'true') {
        const stringValue = typeof value === 'object' ? JSON.stringify(value) : String(value);
        return await redisClient.set(key, stringValue, {
            EX: ttlSeconds,
            NX: true
        });
    } else {
        if (key.startsWith('otp:')) {
            if (inMemoryStore.has(key)) return null;
            const expiresAt = Date.now() + (ttlSeconds * 1000);
            inMemoryStore.set(key, { value, expiresAt });
            setTimeout(() => {
                inMemoryStore.delete(key);
            }, ttlSeconds * 1000);
            return 'OK';
        }
        return 'OK';
    }
};

module.exports = {
    set,
    get,
    del,
    setNX,
    client: redisClient
};

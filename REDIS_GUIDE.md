# Redis Implementation Guide 🚀

This guide explains how Redis is implemented in the backend to improve performance and handle short-lived data like OTPs.

## 1. Why Redis?
We use Redis for two main reasons:
1.  **High-Speed OTP Storage**: Instead of writing OTPs to MongoDB (slow), we store them in Redis. They automatically expire after 5 minutes.
2.  **API Caching**: We cache heavy database queries (like Banners) so the frontend gets data in milliseconds without hitting the database.

---

## 2. Setup & Installation

### Step 1: Install Redis Server
If you don't have Redis installed, follow these steps:
*   **Windows**: Download [Redis-x64-3.0.504.msi](https://github.com/microsoftarchive/redis/releases) or use WSL (`sudo apt install redis-server`).
*   **Docker**: `docker run --name ahroomi-redis -p 6379:6379 -d redis`

### Step 2: Install Node.js Dependency
Run this command in your `backend` folder:
```bash
npm install redis
```

### Step 3: Environment Variables
Add these to your `.env` file:
```env
REDIS_URL=redis://localhost:6379
```

---

## 3. How to Run

1.  **Start Redis Server**: Ensure your Redis server is running on port 6379.
2.  **Start Backend**: `npm run dev`
    *   You should see `Connected to Redis Successfully` in the console.

---

## 4. Implementation Details

### A. Redis Utility (`src/utils/redis.util.js`)
We created a helper to make get/set operations easy:
```javascript
const redis = require('./utils/redis.util');

// Set a value for 1 hour
await redis.set('key', data, 3600);

// Get a value
const data = await redis.get('key');

// Delete a value
await redis.del('key');
```

### B. OTP Flow (`AuthService`)
*   When a user requests an OTP, it is stored in Redis with the key `otp:email@example.com`.
*   It is set to expire in **300 seconds (5 mins)**.
*   Verification checks Redis first. If it's not there, the OTP is expired.

### C. Banner Caching (`BannerController`)
*   `GET /banners`: Checks Redis key `banners:all`. If found, returns immediately.
*   **Cache Invalidation**: Whenever you `Create`, `Update`, or `Delete` a banner, we delete the `banners:all` key so the next request gets fresh data.

---

## 5. Useful Commands 🛠️

### A. Docker Management
| Action | Command |
| :--- | :--- |
| **Start Redis** | `docker run --name ahroomi-redis -p 6379:6379 -d redis` |
| **Stop Redis** | `docker stop ahroomi-redis` |
| **Start Again** | `docker start ahroomi-redis` |
| **Enter CLI** | `docker exec -it ahroomi-redis redis-cli` |

### B. Redis CLI (Inside the container)
Once you run `redis-cli`, use these:
*   `KEYS *` : Show all stored keys.
*   `GET <key>` : View data inside a key (e.g., `GET banners:all`).
*   `TTL <key>` : Check how many seconds until the key expires (useful for OTPs).
*   `DEL <key>` : Manually delete a cache key.
*   `FLUSHALL` : **Danger!** Deletes everything in Redis.

---

## 6. GUI Tools (Optional)
If you want a visual view of your data, download **[Redis Insight](https://redis.com/redis-enterprise-software/redis-insight/)**.
*   **Host**: `localhost`
*   **Port**: `6379`

---

## 7. Next Steps for Optimization
*   **Product Caching**: Cache individual product details.
*   **Rate Limiting**: Prevent hackers from brute-forcing your login using Redis-based rate limiting.
*   **Cart Storage**: Move active shopping carts to Redis for lightning-fast checkout.


const redis = require("./src/utils/redis.util");

async function clearCategoryCache() {
  try {
    console.log("Starting Category Cache Clearance...");
    
    // Find all keys that start with category_slug:
    const keys = await redis.client.keys('category_slug:*');
    console.log(`Found ${keys.length} slug-based cache keys.`);
    
    const otherKeys = ['categories:all', 'categories:active', 'categories:popular'];
    const allKeysToDelete = [...keys, ...otherKeys];
    
    if (allKeysToDelete.length > 0) {
      await Promise.all(allKeysToDelete.map(key => redis.del(key)));
      console.log("Successfully cleared all category-related cache keys!");
    } else {
      console.log("No category cache keys found to clear.");
    }
    
    process.exit(0);
  } catch (error) {
    console.error("Failed to clear cache:", error);
    process.exit(1);
  }
}

clearCategoryCache();

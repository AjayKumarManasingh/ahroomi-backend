require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    const [results] = await sequelize.query(`
      SELECT * FROM t_dtl_product_images;
    `);
    
    console.log("All records in t_dtl_product_images:");
    console.log(JSON.stringify(results, null, 2));
    
  } catch (error) {
    console.error("CRITICAL ERROR:", error);
  } finally {
    await sequelize.close();
  }
}

run();

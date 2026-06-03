require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const { ProductSql: Product } = require("../models/sql");

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    const products = await Product.findAll({
      attributes: ['id', 'productName', 'sku', 'categoryId', 'hsnCodeId']
    });
    
    console.log(`Total products: ${products.length}`);
    products.forEach(p => {
      console.log(`ID: ${p.id} | Name: ${p.productName.substring(0, 40)} | SKU: ${p.sku} | Category ID: ${p.categoryId} | HSN Code ID: ${p.hsnCodeId}`);
    });
    
  } catch (error) {
    console.error("CRITICAL ERROR:", error);
  } finally {
    await sequelize.close();
  }
}

run();

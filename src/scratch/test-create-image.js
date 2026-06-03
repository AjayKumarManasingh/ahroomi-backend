require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const { ProductImageSql } = require("../models/sql");

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    console.log("Attempting to insert a product image...");
    const img = await ProductImageSql.create({
      product_id: 76,
      thumbnail: "/product-upload/test-thumb.jpg",
      alt: "test alt",
      title: "test title"
    });
    
    console.log("Image saved successfully:", img.toJSON());
    
  } catch (error) {
    console.error("CRITICAL ERROR during insert:", error);
  } finally {
    await sequelize.close();
  }
}

run();

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const { ProductVariantSql } = require("../models/sql");

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    const variants = await ProductVariantSql.findAll({
      limit: 10
    });
    
    console.log("Existing product variants:");
    console.log(JSON.stringify(variants, null, 2));
    
  } catch (error) {
    console.error("CRITICAL ERROR:", error);
  } finally {
    await sequelize.close();
  }
}

run();

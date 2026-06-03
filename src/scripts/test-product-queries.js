require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const { ProductSql, CategorySql, HsnSql, ProductVariantSql, ProductImageSql } = require('../models/sql');

async function runTest() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");

    console.log("\n--- Querying Products with Includes ---");
    const products = await ProductSql.findAll({
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ],
      limit: 1
    });
    console.log("Products loaded successfully:", products.length);

  } catch (err) {
    console.error("Test execution failed with error:\n", err);
  } finally {
    await sequelize.close();
  }
}

runTest();

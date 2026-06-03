require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const { ProductSql } = require('../models/sql');

async function testCreate() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");

    console.log("\n--- Testing Product Creation ---");
    const { CategorySql } = require('../models/sql');
    const category = await CategorySql.findOne();
    if (!category) {
      console.log("No categories found in database. Please run seed script first.");
      return;
    }
    
    console.log("Using category ID:", category.id, "Name:", category.categoryName);

    // Delete if existing to avoid unique constraint errors
    await ProductSql.destroy({ where: { sku: "TEST-BULK-123" } });

    const newProduct = await ProductSql.create({
      productName: "Test Product Bulk Upload",
      productSlug: "test-product-bulk-upload",
      sku: "TEST-BULK-123",
      categoryId: category.id,
      basePriceMrp: 100,
      basePriceSelling: 90
    });
    console.log("Product created successfully! ID:", newProduct.id);

  } catch (err) {
    console.error("Product creation failed with error:\n", err);
  } finally {
    await sequelize.close();
  }
}

testCreate();

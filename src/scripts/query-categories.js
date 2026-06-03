require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const Category = require('../models/sql/Category');

async function checkSchema() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");
    const [results] = await sequelize.query(
      "SELECT column_name, data_type, character_maximum_length FROM information_schema.columns WHERE table_name = 't_mst_categories';"
    );
    console.log("Columns of 't_mst_categories':");
    results.forEach(col => {
      console.log(`- ${col.column_name} (${col.data_type})`);
    });

    console.log("\n--- Querying all Category rows ---");
    const categories = await Category.findAll({ order: [['id', 'ASC']] });
    console.log(`Found ${categories.length} categories.`);
    categories.forEach(cat => {
      console.log(`ID: ${cat.id}, Name: ${cat.categoryName}, Slug: ${cat.slug}, Thumbnail: ${cat.thumbnail}, Banner: ${cat.banner}`);
    });
  } catch (err) {
    console.error("Error executing schema check:", err);
  } finally {
    await sequelize.close();
  }
}

checkSchema();

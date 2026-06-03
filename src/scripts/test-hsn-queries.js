require('dotenv').config();
const { HsnSql, CategorySql } = require('../models/sql');
const { sequelize } = require('../config/sequelize');

async function testQuery() {
  try {
    await sequelize.authenticate();
    console.log("Database connected.");
    
    console.log("Running HsnSql.findAll with CategorySql include...");
    const hsnCodes = await HsnSql.findAll({
      include: [{
        model: CategorySql,
        as: 'category',
        attributes: ['id', 'categoryName', 'slug', 'isActive']
      }],
      order: [['created_on', 'DESC']],
      logging: console.log
    });
    
    console.log(`Success! Fetched ${hsnCodes.length} HSN records.`);
  } catch (err) {
    console.error("Error during query:", err);
  } finally {
    await sequelize.close();
  }
}

testQuery();

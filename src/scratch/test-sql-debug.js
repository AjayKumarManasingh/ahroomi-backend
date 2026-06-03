require('dotenv').config();
const { sequelize } = require('../config/sequelize');

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected.");
    
    // We will run the failing SQL query directly to see the exact Postgres error and character position
    const sql = `
      SELECT "ProductSql".* FROM (
        SELECT "ProductSql"."product_id" AS "id", "ProductSql"."category_id" AS "categoryId", "ProductSql"."hsn_code_id" AS "hsnCodeId"
        FROM "t_mst_products" AS "ProductSql" 
        LIMIT 1
      ) AS "ProductSql"
      LEFT OUTER JOIN "t_mst_categories" AS "category" 
      ON "ProductSql"."categoryId" = "category"."category_id";
    `;
    
    const results = await sequelize.query(sql);
    console.log("Success! Results:", results);
  } catch (err) {
    console.error("SQL query failed with error:\n", err);
  } finally {
    await sequelize.close();
  }
}

run();

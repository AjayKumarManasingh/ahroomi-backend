require('dotenv').config();
const { sequelize } = require('../config/sequelize');

async function inspect() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");
    const results = await sequelize.query(
      "SELECT product_id, product_name, sku, base_price_mrp, base_price_selling FROM t_mst_products;",
      { type: sequelize.QueryTypes.SELECT }
    );
    console.log("Products count:", results.length);
    results.forEach(row => {
      console.log(JSON.stringify(row));
    });
  } catch (err) {
    console.error("Error inspecting products table:", err);
  } finally {
    await sequelize.close();
  }
}

inspect();


require('dotenv').config();
const { sequelize } = require('../config/sequelize');

async function inspect() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");
    const [results] = await sequelize.query(
      "SELECT column_name, data_type, character_maximum_length FROM information_schema.columns WHERE table_name = 't_mst_hsn_codes';"
    );
    console.log("Columns of 't_mst_hsn_codes':");
    results.forEach(col => {
      console.log(`- ${col.column_name} (${col.data_type})`);
    });
  } catch (err) {
    console.error("Error inspecting HSN table:", err);
  } finally {
    await sequelize.close();
  }
}

inspect();

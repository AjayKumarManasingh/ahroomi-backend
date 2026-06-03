require('dotenv').config();
const { sequelize } = require('../config/sequelize');

async function migrate() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");

    console.log("Upgrading 't_mst_products' to add 'hsn_code_id' bigint column...");
    
    // Add column if it does not exist
    await sequelize.query(`
      ALTER TABLE t_mst_products 
      ADD COLUMN IF NOT EXISTS hsn_code_id bigint;
    `);
    
    console.log("Column 'hsn_code_id' added/verified successfully.");

    // Add category_id column if it does not exist in t_mst_hsn_codes
    console.log("Upgrading 't_mst_hsn_codes' to add 'category_id' bigint column...");
    await sequelize.query(`
      ALTER TABLE t_mst_hsn_codes 
      ADD COLUMN IF NOT EXISTS category_id bigint;
    `);
    console.log("Column 'category_id' in 't_mst_hsn_codes' added/verified successfully.");

    // Inspect the table schema again to verify HSN category_id
    const [hsnVerify] = await sequelize.query(`
      SELECT column_name, data_type 
      FROM information_schema.columns 
      WHERE table_name = 't_mst_hsn_codes' AND column_name = 'category_id';
    `);
    
    if (hsnVerify.length > 0) {
      console.log(`Verification: column '${hsnVerify[0].column_name}' exists in 't_mst_hsn_codes' with type '${hsnVerify[0].data_type}'.`);
    } else {
      console.error("Verification failed: column 'category_id' in 't_mst_hsn_codes' was not found!");
    }

  } catch (err) {
    console.error("Migration failed with error:", err);
  } finally {
    await sequelize.close();
  }
}

migrate();

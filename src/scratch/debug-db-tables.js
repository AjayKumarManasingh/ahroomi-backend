require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    // Check databases
    const [dbs] = await sequelize.query(`
      SELECT datname FROM pg_database WHERE datistemplate = false;
    `);
    console.log("Databases in Postgres:", dbs.map(d => d.datname));

    // Check tables
    const [tables] = await sequelize.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema='public'
      ORDER BY table_name;
    `);
    console.log("Tables in DB:", tables.map(t => t.table_name));

    // Get count of products
    const [products] = await sequelize.query(`
      SELECT count(*) FROM t_mst_products;
    `);
    console.log("Product count:", products[0].count);

    // Get count of variants
    const [variants] = await sequelize.query(`
      SELECT count(*) FROM t_dtl_product_variants;
    `);
    console.log("Variant count:", variants[0].count);

    // Get product images count
    const [images] = await sequelize.query(`
      SELECT count(*) FROM t_dtl_product_images;
    `);
    console.log("Product images count:", images[0].count);

    if (images[0].count > 0 || products[0].count > 0 || variants[0].count > 0) {
      const [imgRows] = await sequelize.query(`
        SELECT * FROM t_dtl_product_images LIMIT 10;
      `);
      console.log("Sample image rows:", imgRows);

      const [prodRows] = await sequelize.query(`
        SELECT * FROM t_mst_products LIMIT 5;
      `);
      console.log("Sample product rows:", prodRows);

      const [varRows] = await sequelize.query(`
        SELECT * FROM t_dtl_product_variants LIMIT 5;
      `);
      console.log("Sample variant rows:", varRows);
    }
    
  } catch (error) {
    console.error("CRITICAL ERROR:", error);
  } finally {
    await sequelize.close();
  }
}

run();

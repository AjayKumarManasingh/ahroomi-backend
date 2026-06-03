const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(
    process.env.DB_NAME || 'ahroomi',
    process.env.DB_USER || 'postgres',
    process.env.DB_PASSWORD || 'postgres',
    {
        host: process.env.DB_HOST || 'localhost',
        dialect: 'postgres',
        port: process.env.DB_PORT || 5432,
        logging: false,
        pool: {
            max: 5,
            min: 0,
            acquire: 30000,
            idle: 10000
        }
    }
);

const connectPostgres = async () => {
    try {
        await sequelize.authenticate();
        console.log('📦 Postgres Connected Successfully.');
        await sequelize.sync({ force: false });
        console.log('📦 Postgres Models Synced.');

        // Auto-run schema upgrades to ensure the columns exist in DB
        console.log('📦 Ensuring schema upgrades are applied...');
        try {
            await sequelize.query(`
                ALTER TABLE t_mst_hsn_codes 
                ADD COLUMN IF NOT EXISTS category_id bigint;
            `);
            console.log('📦 Column category_id verified/added in t_mst_hsn_codes.');
        } catch (alterHsnErr) {
            console.error('⚠️ Failed to verify/add category_id in t_mst_hsn_codes:', alterHsnErr.message);
        }

        try {
            await sequelize.query(`
                ALTER TABLE t_mst_products 
                ADD COLUMN IF NOT EXISTS hsn_code_id bigint;
            `);
            console.log('📦 Column hsn_code_id verified/added in t_mst_products.');
        } catch (alterProductErr) {
            console.error('⚠️ Failed to verify/add hsn_code_id in t_mst_products:', alterProductErr.message);
        }

        try {
            await sequelize.query(`
                ALTER TABLE t_mst_stocks 
                ADD COLUMN IF NOT EXISTS product_id bigint,
                ADD COLUMN IF NOT EXISTS last_updated_by bigint;
            `);
            console.log('📦 Columns product_id and last_updated_by verified/added in t_mst_stocks.');
        } catch (alterStockErr) {
            console.error('⚠️ Failed to verify/add columns in t_mst_stocks:', alterStockErr.message);
        }
    } catch (error) {
        console.error('❌ Postgres Connection Error:', error);
    }
};

module.exports = { sequelize, connectPostgres };

// Load models after exporting sequelize to avoid circular dependency
require('../models/sql/index'); 

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { Client } = require('pg');
const bcrypt = require('bcrypt');
const { sequelize } = require('../config/sequelize');
const UserSql = require('../models/sql/User');

// Load models so Sequelize knows about all schema tables
require('../models/sql/index');

async function recreateDatabase() {
    const dbHost = process.env.DB_HOST || 'localhost';
    const dbPort = process.env.DB_PORT || 5432;
    const dbUser = process.env.DB_USER || 'postgres';
    const dbPassword = process.env.DB_PASSWORD || 'postgres';
    const dbName = process.env.DB_NAME || 'ahroomi';

    console.log(`🔌 Initializing generic PG client to connect to host: ${dbHost}:${dbPort} as user: ${dbUser}...`);

    // First connect to default 'postgres' database to ensure our target DB exists
    const client = new Client({
        host: dbHost,
        port: dbPort,
        user: dbUser,
        password: dbPassword,
        database: 'postgres'
    });

    try {
        await client.connect();
        console.log('✅ Connected to postgres default database.');

        // Check if database exists
        console.log(`🔍 Checking if database "${dbName}" exists...`);
        const res = await client.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [dbName]);
        
        if (res.rowCount === 0) {
            console.log(`🔨 Database "${dbName}" does not exist. Creating database...`);
            // CREATE DATABASE cannot run inside a transaction block, pg module handles it fine
            await client.query(`CREATE DATABASE "${dbName}"`);
            console.log(`✅ Database "${dbName}" created successfully.`);
        } else {
            console.log(`ℹ️ Database "${dbName}" already exists.`);
        }
    } catch (err) {
        console.error('❌ Error checking/creating database:', err.message);
        try { await client.end(); } catch (e) {}
        process.exit(1);
    } finally {
        try { await client.end(); } catch (e) {}
    }

    console.log('\n🔄 Transitioning to Sequelize to sync models and create tables...');

    try {
        // Authenticate database connection
        await sequelize.authenticate();
        console.log('✅ Connected to ahroomi database via Sequelize.');

        // Sync schemas (force: true will drop existing tables if any, and create everything fresh)
        console.log('🔄 Recreating all tables using sequelize.sync({ force: true })...');
        await sequelize.sync({ force: true });
        console.log('✅ All tables generated successfully.');

        // Seeding initial admin users so the website is immediately usable
        console.log('\n👤 Seeding initial admin users...');
        const commonPasswordHash = await bcrypt.hash('123456', 10);

        const usersToSeed = [
            {
                email: 'manasinghajayakumar@gmail.com',
                role: 'SUPER_ADMIN',
                user_code: 'USR_SA_001',
                first_name: 'Ajayakumar',
                last_name: 'Manasingh',
                phone: '9999999991',
                password: commonPasswordHash,
                is_active: true,
                is_email_verified: true,
                is_phone_verified: true
            },
            {
                email: 'adminmain@gmail.com',
                role: 'ADMIN',
                user_code: 'USR_AD_001',
                first_name: 'Main',
                last_name: 'Admin',
                phone: '9999999992',
                password: commonPasswordHash,
                is_active: true,
                is_email_verified: true,
                is_phone_verified: true
            },
            {
                email: 'admin@gmail.com',
                role: 'CMS',
                user_code: 'USR_CMS_001',
                first_name: 'CMS',
                last_name: 'Admin',
                phone: '9999999993',
                password: commonPasswordHash,
                is_active: true,
                is_email_verified: true,
                is_phone_verified: true
            }
        ];

        for (const userData of usersToSeed) {
            console.log(`   👤 Creating user: ${userData.email} (${userData.role})...`);
            await UserSql.create(userData);
        }

        console.log('🎉 Seeding successfully completed!');
        console.log('🚀 Database fully initialized and ready!');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error initializing database schemas:', err);
        process.exit(1);
    }
}

recreateDatabase();

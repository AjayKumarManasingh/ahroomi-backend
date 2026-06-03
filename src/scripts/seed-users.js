const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const bcrypt = require('bcrypt');
const { sequelize } = require('../config/sequelize');
const UserSql = require('../models/sql/User');

async function seedUsers() {
    try {
        console.log('🔌 Connecting to Postgres database...');
        await sequelize.authenticate();
        console.log('✅ Connected successfully.');

        // Sync models to make sure t_mst_users table exists
        console.log('🔄 Syncing models...');
        await sequelize.sync({ force: false });
        console.log('✅ Sync completed.');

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
            console.log(`👤 Seeding user: ${userData.email} with role: ${userData.role}...`);
            const existingUser = await UserSql.findOne({ where: { email: userData.email } });

            if (existingUser) {
                console.log(`ℹ️ User ${userData.email} already exists. Updating credentials...`);
                await existingUser.update({
                    role: userData.role,
                    password: userData.password,
                    first_name: userData.first_name,
                    last_name: userData.last_name,
                    is_active: true
                });
                console.log(`✅ User ${userData.email} updated successfully.`);
            } else {
                // Also double check if phone or user_code is taken to avoid unique key issues
                const phoneCheck = await UserSql.findOne({ where: { phone: userData.phone } });
                const codeCheck = await UserSql.findOne({ where: { user_code: userData.user_code } });
                
                if (phoneCheck || codeCheck) {
                    console.log(`⚠️ Warning: Phone ${userData.phone} or User Code ${userData.user_code} already belongs to another user.`);
                    console.log(`Changing unique phone/code to avoid collision...`);
                    if (phoneCheck) {
                        userData.phone = Math.floor(1000000000 + Math.random() * 9000000000).toString();
                    }
                    if (codeCheck) {
                        userData.user_code = 'USR' + Date.now().toString().slice(-6) + Math.floor(Math.random() * 100).toString();
                    }
                }

                await UserSql.create(userData);
                console.log(`✅ User ${userData.email} created successfully.`);
            }
        }

        console.log('🎉 Seeding successfully completed!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding users:', error);
        process.exit(1);
    }
}

seedUsers();

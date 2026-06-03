require('dotenv').config();
const { CmsSql } = require('../models/sql');

async function dumpData() {
    try {
        console.log('--- CMS Pages ---');
        const pages = await CmsSql.findAll();
        pages.forEach(p => {
            console.log(`Slug: ${p.slug}, Title: ${p.title}`);
            console.log(`  Content:`, JSON.stringify(p.content, null, 2));
        });
    } catch (err) {
        console.error('Error:', err);
    }
    process.exit();
}

dumpData();

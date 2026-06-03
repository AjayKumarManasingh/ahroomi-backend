require('dotenv').config();
const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { sequelize } = require('../config/sequelize');
const Category = require('../models/sql/Category');

async function restore() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully.");

    const excelPath = path.join(__dirname, '../../category-upload/file-1779447689844-385276291.xlsx');
    const targetDir = path.join(__dirname, '../../category-upload');

    if (!fs.existsSync(excelPath)) {
      console.error(`Excel file not found at ${excelPath}`);
      return;
    }

    console.log(`Reading Excel file: ${excelPath}`);
    const workbook = XLSX.readFile(excelPath);
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const data = XLSX.utils.sheet_to_json(sheet);

    console.log(`Found ${data.length} rows in Excel.`);
    const files = fs.readdirSync(targetDir);

    for (let i = 0; i < data.length; i++) {
      const itemRaw = data[i];
      
      // Normalize keys: lowercase, trim, and strip spaces/underscores/dashes
      const item = Object.keys(itemRaw).reduce((acc, key) => {
        const k = key.toLowerCase().trim().replace(/[\s_-]+/g, '');
        acc[k] = itemRaw[key];
        return acc;
      }, {});

      let categoryName = item.categoryname || item.name || item.title;
      if (!categoryName) {
        const matchedKey = Object.keys(itemRaw).find(k => {
          const norm = k.toLowerCase().trim().replace(/[\s_-]+/g, '');
          return norm.includes('categoryname') || norm.includes('category') || norm === 'name' || norm === 'title';
        });
        if (matchedKey) categoryName = itemRaw[matchedKey];
      }

      if (!categoryName) {
        console.log(`Row ${i + 2}: Omitted due to missing Category Name`);
        continue;
      }

      let slug = item.slug;
      if (!slug) {
        const matchedSlugKey = Object.keys(itemRaw).find(k => {
          const norm = k.toLowerCase().trim().replace(/[\s_-]+/g, '');
          return norm === 'slug' || norm === 'categoryslug';
        });
        if (matchedSlugKey) slug = itemRaw[matchedSlugKey];
      }

      if (!slug) {
        slug = categoryName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
      }

      console.log(`\nProcessing Category: "${categoryName}" (slug: "${slug}")`);

      const category = await Category.findOne({ where: { slug } });
      if (!category) {
        console.log(`  => Category with slug "${slug}" not found in database. Skipping.`);
        continue;
      }

      let thumbnailPath = null;
      let bannerPath = null;

      const thumbnailFile = item.thumbnail || item.thumbnailurl || item.thumbnailimage;
      const bannerFile = item.banner || item.bannerurl || item.bannerimage;

      // Match Thumbnail
      if (thumbnailFile) {
        const cleanThumb = String(thumbnailFile).trim().replace(/\\/g, '/');
        if (cleanThumb.startsWith('/') || cleanThumb.startsWith('http://') || cleanThumb.startsWith('https://')) {
          thumbnailPath = cleanThumb;
        } else {
          const thumbLower = cleanThumb.toLowerCase();
          // First try to match index-based thumb generated in past runs
          const indexPattern = `-${i}.`;
          let matchedFile = files.find(f => f.toLowerCase().startsWith('thumb-') && f.includes(indexPattern));
          
          if (!matchedFile) {
            // General match
            matchedFile = files.find(f => {
              const fLower = f.toLowerCase();
              const fBase = path.basename(f, path.extname(f)).toLowerCase();
              return fLower === thumbLower || fBase === thumbLower || fLower.includes(thumbLower) || thumbLower.includes(fBase);
            });
          }

          if (matchedFile) {
            thumbnailPath = `/uploads/${matchedFile}`;
            console.log(`  => Matched thumbnail file: "${matchedFile}"`);
          } else {
            // Check if there are generic matching thumbnails on disk
            // E.g. search for keywords in slug like "giftset", "pocket", etc.
            const keywords = slug.split('-');
            const genericMatch = files.find(f => {
              const fLower = f.toLowerCase();
              return fLower.startsWith('thumbnail-') && keywords.some(k => k.length > 3 && fLower.includes(k));
            });
            if (genericMatch) {
              thumbnailPath = `/uploads/${genericMatch}`;
              console.log(`  => Matched generic thumbnail file: "${genericMatch}"`);
            } else {
              const hasExt = path.extname(cleanThumb) !== '';
              thumbnailPath = `/uploads/${cleanThumb}${hasExt ? '' : '.jpg'}`;
              console.log(`  => Fallback thumbnail path: "${thumbnailPath}"`);
            }
          }
        }
      }

      // Match Banner
      if (bannerFile) {
        const cleanBanner = String(bannerFile).trim().replace(/\\/g, '/');
        if (cleanBanner.startsWith('/') || cleanBanner.startsWith('http://') || cleanBanner.startsWith('https://')) {
          bannerPath = cleanBanner;
        } else {
          const bannerLower = cleanBanner.toLowerCase();
          // First try to match index-based banner generated in past runs
          const indexPattern = `-${i}.`;
          let matchedFile = files.find(f => f.toLowerCase().startsWith('banner-') && f.includes(indexPattern));

          if (!matchedFile) {
            // General match
            matchedFile = files.find(f => {
              const fLower = f.toLowerCase();
              const fBase = path.basename(f, path.extname(f)).toLowerCase();
              return fLower === bannerLower || fBase === bannerLower || fLower.includes(bannerLower) || bannerLower.includes(fBase);
            });
          }

          if (matchedFile) {
            bannerPath = `/uploads/${matchedFile}`;
            console.log(`  => Matched banner file: "${matchedFile}"`);
          } else {
            // Try generic match using slug keywords
            const keywords = slug.split('-');
            const genericMatch = files.find(f => {
              const fLower = f.toLowerCase();
              return fLower.startsWith('banner-') && keywords.some(k => k.length > 3 && fLower.includes(k));
            });
            if (genericMatch) {
              bannerPath = `/uploads/${genericMatch}`;
              console.log(`  => Matched generic banner file: "${genericMatch}"`);
            } else {
              const hasExt = path.extname(cleanBanner) !== '';
              bannerPath = `/uploads/${cleanBanner}${hasExt ? '' : '.jpg'}`;
              console.log(`  => Fallback banner path: "${bannerPath}"`);
            }
          }
        }
      }

      const updates = {};
      if (thumbnailPath) updates.thumbnail = thumbnailPath;
      if (bannerPath) updates.banner = bannerPath;

      if (Object.keys(updates).length > 0) {
        await Category.update(updates, { where: { id: category.id } });
        console.log(`  => Successfully updated category ID ${category.id} in database.`);
      } else {
        console.log(`  => No updates for category ID ${category.id}.`);
      }
    }

    console.log("\nDatabase categories successfully restored/repaired!");

  } catch (error) {
    console.error("Error during restoration:", error);
  } finally {
    await sequelize.close();
  }
}

restore();

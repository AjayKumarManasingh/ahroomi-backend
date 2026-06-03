require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const Category = require('../models/sql/Category');

async function testCreate() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected.");

    const testSlug = `test-cat-${Date.now()}`;
    const newCatObj = {
      categoryName: "Test Category With Images",
      slug: testSlug,
      thumbnail: "/uploads/test-thumbnail.jpg",
      banner: "/uploads/test-banner.jpg",
      isActive: true
    };

    console.log("Creating category using Sequelize...");
    const created = await Category.create(newCatObj);
    console.log("Successfully created. ID:", created.id);
    console.log("Returned from memory:", {
      id: created.id,
      categoryName: created.categoryName,
      thumbnail: created.thumbnail,
      banner: created.banner
    });

    console.log("\nQuerying direct from database with raw SQL...");
    const [rawRows] = await sequelize.query(
      `SELECT category_id, category_name, thumbnail_url, banner_url FROM t_mst_categories WHERE slug = '${testSlug}';`
    );
    console.log("Raw Database Row:", rawRows[0]);

    console.log("\nDeleting test category...");
    await Category.destroy({ where: { id: created.id } });
    console.log("Deleted test category.");

  } catch (err) {
    console.error("Test error:", err);
  } finally {
    await sequelize.close();
  }
}

testCreate();

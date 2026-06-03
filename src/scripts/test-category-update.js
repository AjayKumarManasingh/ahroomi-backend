require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const Category = require('../models/sql/Category');

async function testUpdate() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected.");

    const testSlug = `test-update-${Date.now()}`;
    const newCatObj = {
      categoryName: "Test Update Category",
      slug: testSlug,
      thumbnail: null,
      banner: null,
      isActive: true
    };

    console.log("Creating category...");
    const created = await Category.create(newCatObj);
    console.log("Created ID:", created.id);

    console.log("\nUpdating category using Category.update()...");
    const updateData = {
      categoryName: "Test Update Category (Updated)",
      thumbnail: "/uploads/new-thumbnail.jpg",
      banner: "/uploads/new-banner.jpg"
    };

    await Category.update(updateData, { where: { id: created.id } });
    console.log("Update completed.");

    console.log("\nQuerying direct from database with raw SQL...");
    const [rawRows] = await sequelize.query(
      `SELECT category_id, category_name, thumbnail_url, banner_url FROM t_mst_categories WHERE category_id = ${created.id};`
    );
    console.log("Raw Database Row:", rawRows[0]);

    console.log("\nDeleting test category...");
    await Category.destroy({ where: { id: created.id } });
    console.log("Deleted.");

  } catch (err) {
    console.error("Test error:", err);
  } finally {
    await sequelize.close();
  }
}

testUpdate();

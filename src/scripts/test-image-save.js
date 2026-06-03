require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const {
  ProductSql: Product,
  ProductImageSql,
  CategorySql
} = require("../models/sql");

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Authenticated successfully.");

    // Check if category exists
    let cat = await CategorySql.findOne();
    if (!cat) {
      cat = await CategorySql.create({
        categoryName: "Test Category",
        slug: "test-category",
        isActive: true
      });
      console.log("Created a test category:", cat.id);
    } else {
      console.log("Using existing category:", cat.id, cat.categoryName);
    }

    // Create a product to test images
    const prodName = `Test Image Product - ${Date.now()}`;
    const product = await Product.create({
      productName: prodName,
      productSlug: prodName.toLowerCase().replace(/ /g, '-').replace(/[^\w-]+/g, ''),
      categoryId: cat.id,
      sku: `SKU-${Date.now()}`,
      status: 'PENDING_APPROVAL',
      isActive: false,
      basePriceMrp: 100,
      basePriceSelling: 80,
      seo: {}
    });
    console.log("Created test product:", product.id, product.productName);

    // Create a thumbnail image
    const thumbImg = await ProductImageSql.create({
      product_id: product.id,
      thumbnail: "/product-upload/Self care-Hair Oil -img 1.jpg",
      longImage: null,
      alt: product.productName,
      title: product.productName
    });
    console.log("Created thumbnail image record:", thumbImg.toJSON());

    // Create a gallery long image
    const longImg = await ProductImageSql.create({
      product_id: product.id,
      thumbnail: null,
      longImage: "/product-upload/Self care-Hair Oil -img 2.jpg",
      alt: product.productName,
      title: product.productName
    });
    console.log("Created long image record:", longImg.toJSON());

    // Refetch product with images
    const refetched = await Product.findByPk(product.id, {
      include: [{ model: ProductImageSql, as: 'images' }]
    });

    console.log("Refetched product successfully. Images in product:");
    console.log(JSON.stringify(refetched.images, null, 2));

    // Cleanup the test data
    await ProductImageSql.destroy({ where: { product_id: product.id } });
    await Product.destroy({ where: { id: product.id } });
    console.log("Cleaned up test product and image records successfully.");

  } catch (error) {
    console.error("ERROR:", error);
  } finally {
    await sequelize.close();
  }
}

run();

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const productController = require('../controllers/product.controller');

// Mock request and response
const req = {
  params: { id: '76' },
  body: {
    // Mimicking frontend payload structure
    data: JSON.stringify({
      productName: "Moringa & Rosemary Hair Oil Updated",
      productSlug: "moringa-rosemary-curry-leaf-hair-oil-fall-control",
      category: "17",
      tags: ["rosemary", "moringa"],
      shortDescription: "Strengthen roots and stimulate growth.",
      longDescription: "Power of Moringa & Rosemary AHroomi Hair Oil.",
      sku: "HO30",
      hsnCode: "2",
      isFeatured: false,
      variants: [
        {
          _id: "73",
          size: "ml",
          quantity: 30,
          mrp: 550,
          sellingPrice: 550,
          costPrice: 0,
          discountType: "none",
          discountValue: 0,
          finalPrice: 550,
          isActive: true
        }
      ]
    }),
    thumbnailAlt: "new thumbnail alt text",
    thumbnailTitle: "new thumbnail title text",
    longImageAlt: "new long image alt text",
    longImageTitle: "new long image title text"
  },
  files: {
    thumbnail: [
      {
        filename: "test-thumbnail-upload.jpg",
        path: "test-thumbnail-upload.jpg",
        originalname: "test-thumbnail-upload.jpg"
      }
    ],
    longImage: [
      {
        filename: "test-longimage-upload.jpg",
        path: "test-longimage-upload.jpg",
        originalname: "test-longimage-upload.jpg"
      }
    ]
  }
};

const res = {
  status: function(code) {
    this.statusCode = code;
    return this;
  },
  json: function(data) {
    this.data = data;
    console.log("RESPONSE CODE:", this.statusCode || 200);
    console.log("RESPONSE DATA:", JSON.stringify(data, null, 2));
    return this;
  }
};

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    console.log("Running updateProduct...");
    await productController.updateProduct(req, res);
    
  } catch (error) {
    console.error("CRITICAL TEST RUN ERROR:", error);
  } finally {
    await sequelize.close();
  }
}

run();

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const { sequelize } = require('../config/sequelize');
const {
  ProductSql: Product,
  ProductVariantSql,
  ProductImageSql,
  CategorySql,
  HsnSql,
  StockSql
} = require("../models/sql");

// Helper to format product responses matching legacy MongoDB schema
const formatProduct = (product, stocks = []) => {
  if (!product) return null;
  const p = product.toJSON ? product.toJSON() : product;

  // Map category
  let categoryObj = null;
  if (p.category) {
    categoryObj = {
      _id: p.category.id,
      categoryName: p.category.categoryName,
      slug: p.category.slug,
      isActive: p.category.isActive
    };
  }

  // Map HSN code
  let hsnObj = null;
  if (p.hsnCode) {
    hsnObj = {
      _id: p.hsnCode.id,
      hsnCode: p.hsnCode.hsnCode,
      gstPercentage: p.hsnCode.gstPercentage
    };
  }

  // Map images
  const images = (p.images || []).map(img => ({
    _id: img.id,
    thumbnail: img.thumbnail,
    longImage: img.longImage,
    alt: img.alt || '',
    title: img.title || ''
  }));

  // Map variants
  const variants = (p.variants || []).map(v => {
    const variantSku = v.sku || `${p.sku}-${v.size}`;
    const stockInfo = stocks.find(s => s.sku === variantSku || (Number(s.productId) === Number(p.id) && s.size === v.size));
    let status = 'IN_STOCK';
    let stockCount = null;

    if (stockInfo) {
      stockCount = stockInfo.availableStock;
      status = stockInfo.stockStatus;
    }

    return {
      _id: v.id,
      size: v.size,
      quantity: v.quantity, // Size
      stockCount: stockCount, // Inventory
      stockStatus: status,
      sku: variantSku,
      lowStockThreshold: v.lowStockThreshold || 10,
      mrp: Number(v.mrp || 0),
      sellingPrice: Number(v.sellingPrice || 0),
      costPrice: Number(v.costPrice || 0),
      discountType: v.discountType || 'none',
      discountValue: Number(v.discountValue || 0),
      finalPrice: Number(v.finalPrice || v.sellingPrice || 0),
      isActive: v.isActive !== false
    };
  });

  // Calculate display price based on variants or base prices
  let displayPrice = {
    mrp: Number(p.basePriceMrp || 0),
    sellingPrice: Number(p.basePriceSelling || 0),
    currency: 'INR'
  };

  if (variants.length > 0) {
    const lowestPriceVariant = variants.reduce((prev, curr) => {
      return (curr.sellingPrice > 0 && curr.sellingPrice < prev.sellingPrice) ? curr : prev;
    }, variants[0]);
    if (lowestPriceVariant) {
      displayPrice = {
        mrp: lowestPriceVariant.mrp,
        sellingPrice: lowestPriceVariant.sellingPrice,
        currency: 'INR'
      };
    }
  }

  return {
    _id: p.id,
    productName: p.productName,
    productSlug: p.productSlug,
    oldSlugs: p.oldSlugs || [],
    tags: p.tags || [],
    shortDescription: p.shortDescription || '',
    longDescription: p.longDescription || '',
    sku: p.sku,
    status: p.status,
    images,
    category: categoryObj,
    hsnCode: hsnObj,
    variants,
    displayPrice
  };
};

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres authenticated successfully.");
    
    // Let's find first product
    const firstProduct = await Product.findOne({ attributes: ['id'] });
    if (!firstProduct) {
      console.log("No products found in DB!");
      return;
    }
    
    const id = firstProduct.id;
    console.log(`Fetching product with ID: ${id}`);
    
    const product = await Product.findByPk(id, {
      include: [
        { model: CategorySql, as: 'category' },
        { model: HsnSql, as: 'hsnCode' },
        { model: ProductVariantSql, as: 'variants' },
        { model: ProductImageSql, as: 'images' }
      ]
    });
    
    if (!product) {
      console.log("Product not found by PK!");
      return;
    }
    
    const stocks = await StockSql.findAll({ where: { productId: id } });
    console.log(`Stocks found: ${stocks.length}`);
    
    const formatted = formatProduct(product, stocks);
    console.log("Formatted product successfully:");
    console.log(JSON.stringify(formatted, null, 2));
    
  } catch (error) {
    console.error("CRITICAL ERROR DURING FETCH:", error);
  } finally {
    await sequelize.close();
  }
}

run();

require('dotenv').config();
const { sequelize } = require('../config/sequelize');
const { ProductSql, ProductVariantSql } = require('../models/sql');

const cleanPrice = (val) => {
  if (val === undefined || val === null) return 0;
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  const cleaned = String(val).replace(/[^0-9.]/g, '');
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
};

async function cleanDatabase() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected successfully. Commencing price cleanup...");

    const products = await ProductSql.findAll({
      include: [{ model: ProductVariantSql, as: 'variants' }]
    });

    console.log(`Found ${products.length} products to check.`);

    let updatedProductsCount = 0;
    let updatedVariantsCount = 0;

    for (const product of products) {
      let productNeedsUpdate = false;
      
      // Clean variants first
      const variants = product.variants || [];
      const cleanedVariants = [];

      for (const v of variants) {
        let variantNeedsUpdate = false;
        const fieldsToClean = ['mrp', 'sellingPrice', 'costPrice', 'discountValue', 'finalPrice'];
        const updates = {};

        for (const field of fieldsToClean) {
          const val = v[field];
          if (val === 'NaN' || val === 'NaN' || (typeof val === 'number' && isNaN(val)) || String(val).toLowerCase() === 'nan') {
            updates[field] = 0;
            variantNeedsUpdate = true;
          } else {
            // Re-clean just to be absolutely sure
            const cleaned = cleanPrice(val);
            if (cleaned !== Number(val)) {
              updates[field] = cleaned;
              variantNeedsUpdate = true;
            }
          }
        }

        if (variantNeedsUpdate) {
          console.log(`  Updating variant SKU ${v.sku} (ID: ${v.id}) with cleaned prices:`, updates);
          await ProductVariantSql.update(updates, { where: { id: v.id } });
          updatedVariantsCount++;
          
          // Apply to our local copy so the product-level recalculation uses correct numbers
          Object.assign(v, updates);
        }
        cleanedVariants.push(v);
      }

      // Check product base prices
      let newBaseMrp = product.basePriceMrp;
      let newBaseSelling = product.basePriceSelling;

      const isMrpNaN = product.basePriceMrp === 'NaN' || (typeof product.basePriceMrp === 'number' && isNaN(product.basePriceMrp)) || String(product.basePriceMrp).toLowerCase() === 'nan';
      const isSellingNaN = product.basePriceSelling === 'NaN' || (typeof product.basePriceSelling === 'number' && isNaN(product.basePriceSelling)) || String(product.basePriceSelling).toLowerCase() === 'nan';

      if (isMrpNaN || isSellingNaN || cleanedVariants.length > 0) {
        if (cleanedVariants.length > 0) {
          const lowestPriceVariant = cleanedVariants.reduce((prev, curr) => {
            return (Number(prev.sellingPrice) < Number(curr.sellingPrice)) ? prev : curr;
          }, cleanedVariants[0]);

          if (lowestPriceVariant) {
            newBaseMrp = cleanPrice(lowestPriceVariant.mrp);
            newBaseSelling = cleanPrice(lowestPriceVariant.sellingPrice);
          } else {
            newBaseMrp = 0;
            newBaseSelling = 0;
          }
        } else {
          newBaseMrp = isMrpNaN ? 0 : cleanPrice(product.basePriceMrp);
          newBaseSelling = isSellingNaN ? 0 : cleanPrice(product.basePriceSelling);
        }

        if (newBaseMrp !== Number(product.basePriceMrp) || newBaseSelling !== Number(product.basePriceSelling)) {
          productNeedsUpdate = true;
        }
      }

      if (productNeedsUpdate) {
        console.log(`Updating Product ID: ${product.id} (${product.productName}) basePriceMrp: ${product.basePriceMrp} -> ${newBaseMrp}, basePriceSelling: ${product.basePriceSelling} -> ${newBaseSelling}`);
        await ProductSql.update({
          basePriceMrp: newBaseMrp,
          basePriceSelling: newBaseSelling
        }, {
          where: { id: product.id }
        });
        updatedProductsCount++;
      }
    }

    console.log(`\nCleanup Complete!`);
    console.log(`Updated Products: ${updatedProductsCount}`);
    console.log(`Updated Variants: ${updatedVariantsCount}`);

  } catch (err) {
    console.error("Cleanup script failed:\n", err);
  } finally {
    await sequelize.close();
  }
}

cleanDatabase();

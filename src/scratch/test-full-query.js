require('dotenv').config();
const { sequelize } = require('../config/sequelize');

async function run() {
  try {
    await sequelize.authenticate();
    console.log("Postgres connected.");
    
    const sql = `
SELECT "ProductSql".*, "category"."category_id" AS "category.id", "category"."category_name" AS "category.categoryName", "category"."slug" AS "category.slug", "category"."short_desc" AS "category.shortDesc", "category"."long_desc" AS "category.longDesc", "category"."thumbnail_url" AS "category.thumbnail", "category"."thumbnail_alt" AS "category.thumbnailAlt", "category"."thumbnail_title" AS "category.thumbnailTitle", "category"."banner_url" AS "category.banner", "category"."banner_alt" AS "category.bannerAlt", "category"."banner_title" AS "category.bannerTitle", "category"."is_active" AS "category.isActive", "category"."is_featured" AS "category.isFeatured", "category"."is_popular" AS "category.isPopular", "category"."seo_metadata" AS "category.seo", "category"."created_on" AS "category.created_on", "category"."updated_on" AS "category.updated_on", "hsnCode"."hsn_id" AS "hsnCode.id", "hsnCode"."hsn_code" AS "hsnCode.hsnCode", "hsnCode"."gst_percentage" AS "hsnCode.gstPercentage", "hsnCode"."cgst_percentage" AS "hsnCode.cgstPercentage", "hsnCode"."sgst_percentage" AS "hsnCode.sgstPercentage", "hsnCode"."igst_percentage" AS "hsnCode.igstPercentage", "hsnCode"."is_active" AS "hsnCode.isActive", "hsnCode"."category_id" AS "hsnCode.categoryId", "hsnCode"."created_on" AS "hsnCode.created_on", "hsnCode"."updated_on" AS "hsnCode.updated_on", "variants"."variant_id" AS "variants.id", "variants"."size" AS "variants.size", "variants"."variant_sku" AS "variants.sku", "variants"."quantity" AS "variants.quantity", "variants"."low_stock_threshold" AS "variants.lowStockThreshold", "variants"."mrp" AS "variants.mrp", "variants"."selling_price" AS "variants.sellingPrice", "variants"."cost_price" AS "variants.costPrice", "variants"."discount_type" AS "variants.discountType", "variants"."discount_value" AS "variants.discountValue", "variants"."final_price" AS "variants.finalPrice", "variants"."is_active" AS "variants.isActive", "variants"."created_on" AS "variants.created_on", "variants"."updated_on" AS "variants.updated_on", "variants"."product_id" AS "variants.product_id", "images"."image_id" AS "images.id", "images"."thumbnail_url" AS "images.thumbnail", "images"."long_image_url" AS "images.longImage", "images"."alt_text" AS "images.alt", "images"."image_title" AS "images.title", "images"."product_id" AS "images.product_id" FROM (
  SELECT "ProductSql"."product_id" AS "id", "ProductSql"."product_name" AS "productName", "ProductSql"."product_slug" AS "productSlug", "ProductSql"."old_slugs" AS "oldSlugs", "ProductSql"."tags", "ProductSql"."short_description" AS "shortDescription", "ProductSql"."long_description" AS "longDescription", "ProductSql"."sku", "ProductSql"."status", "ProductSql"."rejection_reason" AS "rejectionReason", "ProductSql"."gst_rate" AS "gstRate", "ProductSql"."is_active" AS "isActive", "ProductSql"."is_featured" AS "isFeatured", "ProductSql"."total_sold" AS "totalSold", "ProductSql"."base_price_mrp" AS "basePriceMrp", "ProductSql"."base_price_selling" AS "basePriceSelling", "ProductSql"."seo_metadata" AS "seo", "ProductSql"."category_id" AS "categoryId", "ProductSql"."hsn_code_id" AS "hsnCodeId", "ProductSql"."created_on", "ProductSql"."updated_on"
  FROM "t_mst_products" AS "ProductSql" 
  LIMIT 1
) AS "ProductSql" 
LEFT OUTER JOIN "t_mst_categories" AS "category" ON "ProductSql"."categoryId" = "category"."category_id" 
LEFT OUTER JOIN "t_mst_hsn_codes" AS "hsnCode" ON "ProductSql"."hsnCodeId" = "hsnCode"."hsn_id" 
LEFT OUTER JOIN "t_dtl_product_variants" AS "variants" ON "ProductSql"."id" = "variants"."product_id" 
LEFT OUTER JOIN "t_dtl_product_images" AS "images" ON "ProductSql"."id" = "images"."product_id";
    `;
    
    const results = await sequelize.query(sql);
    console.log("Success! Results loaded:", results[0].length);
  } catch (err) {
    console.error("SQL query failed with error:\n", err);
  } finally {
    await sequelize.close();
  }
}

run();

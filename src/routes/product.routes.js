const express = require("express");
const router = express.Router();
const productController = require("../controllers/product.controller");
const upload = require("../config/multer.config");

// Product routes
router.post("/add", upload.fields([
  { name: 'thumbnail', maxCount: 1 },
  { name: 'longImage', maxCount: 1 }
]), productController.addProduct);

router.get("/all", productController.getAllProducts);

router.get("/active", productController.getActiveProducts);
router.get("/featured", productController.getFeaturedProducts);
router.get("/approved-active", productController.getApprovedActiveProducts);

router.get("/categories", productController.getAllCategories);

router.get("/slug/:slug", productController.getProductBySlug);
router.get("/:id", productController.getProductById);

router.put("/:id", upload.fields([
  { name: 'thumbnail', maxCount: 1 },
  { name: 'longImage', maxCount: 10 } // Allow multiple long images like the upload route
]), productController.updateProduct);

router.delete("/:id", productController.deleteProduct);

// Upload images to existing product
router.post("/:id/upload-images", upload.fields([
  { name: 'thumbnail', maxCount: 1 },
  { name: 'longImage', maxCount: 10 }
]), productController.uploadProductImages);

// Delete specific image from a product
router.delete("/:id/image/:imageIndex", productController.deleteProductImage);

// Variant Management routes
router.post("/:id/variants", productController.addVariantToProduct);
router.get("/:id/variants", productController.getProductVariants);
router.put("/:id/variants/:variantId", productController.updateProductVariant);
router.patch("/:id/variants/:variantId/toggle-status", productController.toggleProductVariantStatus);
router.delete("/:id/variants/:variantId", productController.deleteProductVariant);

// Status Update (Approval/Rejection)
router.put("/:id/status", productController.updateProductStatus);

// Bulk Upload Products
router.post("/bulk-upload", upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'zip', maxCount: 1 }
]), productController.bulkUploadProducts);

router.get("/bulk-upload/sample", productController.downloadProductSample);

// SEO Specific Routes (for CMS Role)
router.patch("/:id/seo", productController.updateProductSEO);
router.post("/bulk-upload-seo", upload.single('file'), productController.bulkUploadProductSEO);

module.exports = router;
const express = require("express");
const router = express.Router();
const categoryController = require("../controllers/category.controller");
const upload = require("../config/multer.config");

router.post("/add", upload.fields([
  { name: 'thumbnail', maxCount: 10 },
  { name: 'banner', maxCount: 1 }
]), categoryController.addCategory);

router.get("/all", categoryController.getAllCategories);

router.get("/active", categoryController.getActiveCategories);
router.get("/slug/:slug", categoryController.getCategoryBySlug);

router.get("/popular", categoryController.getPopularCategories);

router.get("/:id", categoryController.getCategoryById);

router.put("/:id", upload.fields([
  { name: 'thumbnail', maxCount: 10 },
  { name: 'banner', maxCount: 1 }
]), categoryController.updateCategory);

router.post("/bulk-upload", upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'zip', maxCount: 1 }
]), categoryController.bulkUploadCategories);

router.post("/bulk-upload-seo", upload.single('file'), categoryController.bulkUploadCategorySEO);

router.delete("/:id", categoryController.deleteCategory);

module.exports = router;
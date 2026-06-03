const express = require("express");
const router = express.Router();
const cmsController = require("../controllers/cms.controller");
const upload = require("../config/multer.config");

// Public
router.get("/", cmsController.getAllCMS);
router.get("/:slug", cmsController.getCMSBySlug);

// Admin (Should add admin auth middleware later)
router.post("/upsert", cmsController.upsertCMS);
router.delete("/:id", cmsController.deleteCMS);

// Image Upload Helper for CMS
router.post("/upload", upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ outcome: false, message: "No file uploaded" });
  }

  // Determine path based on folder
  const filename = req.file.filename;
  const folder = req.originalUrl.includes('/cms') ? 'cms-upload' : 'category-upload';
  const filePath = `/${folder}/${filename}`;

  res.status(200).json({
    outcome: true,
    message: "Image uploaded successfully",
    url: filePath,
  });
});

module.exports = router;
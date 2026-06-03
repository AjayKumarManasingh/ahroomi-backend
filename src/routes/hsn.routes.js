const express = require("express");
const router = express.Router();
const hsnController = require("../controllers/hsn.controller");
const upload = require("../config/multer.config");

// HSN routes
router.post("/add", hsnController.addHSN);
router.post("/bulk-upload", upload.single('file'), hsnController.bulkUploadHSN);
router.get("/all", hsnController.getAllHSN);

router.get("/active", hsnController.getActiveHSN);
router.get("/:id", hsnController.getHSNById);
router.put("/:id", hsnController.updateHSN);
router.delete("/:id", hsnController.deleteHSN);

module.exports = router;

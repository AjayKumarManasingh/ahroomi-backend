const express = require("express");
const router = express.Router();
const pincodeController = require("../controllers/pincode.controller");

const upload = require("../config/multer.config");

router.post("/", pincodeController.create);
router.post("/bulk-upload", upload.single("file"), pincodeController.bulkUpload);
router.get("/all", pincodeController.findAll);
router.get("/check/:code", pincodeController.checkAvailability);
router.put("/:id", pincodeController.update);
router.delete("/:id", pincodeController.delete);

module.exports = router;

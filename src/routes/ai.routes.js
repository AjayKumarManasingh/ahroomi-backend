const express = require("express");
const router = express.Router();
const aiController = require("../controllers/ai.controller");
// Add auth middleware if needed
// const { protect, admin } = require("../middleware/auth.middleware");

router.post("/generate", aiController.generateContent);

module.exports = router;

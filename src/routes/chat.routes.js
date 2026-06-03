const express = require("express");
const router = express.Router();
const chatController = require("../controllers/chat.controller");

router.post("/message", chatController.chat);

module.exports = router;

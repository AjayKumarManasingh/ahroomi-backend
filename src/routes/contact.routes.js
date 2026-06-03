const express = require('express');
const router = express.Router();
const contactController = require('../controllers/contact.controller');

// POST /api/contact/submit
router.post('/submit', contactController.submitContactForm);

// POST /api/contact/newsletter
router.post('/newsletter', contactController.subscribeNewsletter);

module.exports = router;

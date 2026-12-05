const express = require('express');
const { generateCoverLetter, generateEmail } = require('../controllers/cover.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();

// POST /api/cover/generate
router.post('/generate', protect, generateCoverLetter);

// POST /api/cover/email
router.post('/email', protect, generateEmail);

module.exports = router;


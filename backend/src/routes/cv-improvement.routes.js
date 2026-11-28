/**
 * CV Improvement Routes
 * API routes for generating and comparing improved CVs
 */

const express = require('express');
const router = express.Router();
const cvImprovementController = require('../controllers/cv-improvement.controller');
const { protect } = require('../middleware/auth');

// POST /api/cv-improvement - Generate improved CV (protected)
router.post('/cv-improvement', protect, cvImprovementController.generateImprovedCV);

module.exports = router;

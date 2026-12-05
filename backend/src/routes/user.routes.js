const express = require('express');
const { forgotPassword, resetPassword, registerUser, loginUser, getNotificationPreferences, updateNotificationPreferences, getProfile, updateAvatar, removeAvatar, updateProfile, getProfileCv, setProfileCv } = require('../controllers/user.controller');
const { protect } = require('../middleware/auth');
const { upload, handleUploadError } = require('../controllers/upload.controller');
const { getDashboardStats, getRecentMatches, getMatchDetail, deleteMatch } = require('../controllers/user-stats.controller');

const router = express.Router();

// POST /api/users/register
router.post('/register', registerUser);

// POST /api/users/login  
router.post('/login', loginUser);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/me', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.get('/cv', protect, getProfileCv);
router.post('/cv', protect, upload.single('cv'), setProfileCv, handleUploadError);
router.put('/avatar', protect, updateAvatar);
router.delete('/avatar', protect, removeAvatar);
router.get('/notification-preferences', protect, getNotificationPreferences);
router.put('/notification-preferences', protect, updateNotificationPreferences);

// GET /api/users/stats - protected
router.get('/stats', protect, getDashboardStats);

// GET /api/users/recent-matches - protected
router.get('/recent-matches', protect, getRecentMatches);
router.get('/matches/:id', protect, getMatchDetail);

// DELETE /api/users/matches/:id - protected
router.delete('/matches/:id', protect, deleteMatch);

module.exports = router;


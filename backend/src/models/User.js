const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  // Profile picture stored as a small (resized client-side) image data URL.
  avatar: { type: String, default: '' },
  // The CV kept on the profile; used for cover letters until the user replaces it.
  profileCv: { type: mongoose.Schema.Types.ObjectId, ref: 'CV' },
  // Password-reset one-time code (stored hashed, never returned by queries by default).
  resetOtpHash: { type: String, select: false },
  resetOtpExpires: { type: Date, select: false },
  resetOtpAttempts: { type: Number, default: 0, select: false },
  resetOtpSentAt: { type: Date, select: false },
  // Optional profile details the user can fill in.
  phone: { type: String, default: '', trim: true, maxlength: 30 },
  linkedin: { type: String, default: '', trim: true, maxlength: 200 },
  bio: { type: String, default: '', trim: true, maxlength: 500 },
  notificationPreferences: {
    emailEnabled: { type: Boolean, default: true },
    minimumMatchScore: { type: Number, default: 80, min: 0, max: 100 }
  },
  createdAt: { type: Date, default: Date.now }
});

// Remove broken middleware completely
// Password hashing done in controller

userSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);


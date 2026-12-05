const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const EmailNotificationService = require('../services/email-notification.service');
const ProfileCvService = require('../services/profile-cv.service');
const ResumeService = require('../services/resume.service');
const JobSyncService = require('../services/job-sync.service');
const CV = require('../models/CV');
const path = require('path');

// @desc    Register new user
// @route   POST /api/users/register
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !/\S+@\S+\.\S+/.test(email) || typeof password !== 'string' || password.length < 6) {
      return res.status(400).json({ message: 'Name, a valid email and a password of at least 6 characters are required.' });
    }

    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password before saving
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashedPassword });
    
    if (user) {
      const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
      
      res.status(201).json({
        message: 'User created',
        token,
        user: { id: user._id, name: user.name, email: user.email }
      });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Login user
// @route   POST /api/users/login
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    console.log('Login attempt for', email);
    const user = await User.findOne({ email });
    console.log('User found:', !!user, user?._id);

    if (user) {
      const match = await user.matchPassword(password);
      console.log('Password match:', match);
      if (match) {
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });
        return res.json({
          message: 'Login successful',
          token,
          user: { id: user._id, name: user.name, email: user.email }
        });
      }
    }

    // If we reach here, authentication failed
    res.status(401).json({ message: 'Invalid email or password' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getNotificationPreferences = async (req, res) => {
  const saved = req.user.notificationPreferences || {};
  res.json({ notificationPreferences: {
    emailEnabled: saved.emailEnabled !== false,
    minimumMatchScore: saved.minimumMatchScore ?? 80
  } });
};

const updateNotificationPreferences = async (req, res) => {
  const { emailEnabled, minimumMatchScore } = req.body;
  if (typeof emailEnabled !== 'boolean' || !Number.isFinite(minimumMatchScore) || minimumMatchScore < 0 || minimumMatchScore > 100) {
    return res.status(400).json({ message: 'emailEnabled and a minimumMatchScore from 0 to 100 are required' });
  }
  const user = await User.findByIdAndUpdate(req.user._id, { $set: { notificationPreferences: { emailEnabled, minimumMatchScore } } }, { new: true });
  res.json({ notificationPreferences: user.notificationPreferences });
};

const AVATAR_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/;
const MAX_AVATAR_LENGTH = 400000; // characters of base64, roughly 300 KB

// @desc    Current user's profile
// @route   GET /api/users/me
const publicProfile = user => ({
  id: user._id, name: user.name, email: user.email, avatar: user.avatar || '', createdAt: user.createdAt,
  phone: user.phone || '', linkedin: user.linkedin || '', bio: user.bio || ''
});

const getProfile = async (req, res) => { res.json(publicProfile(req.user)); };

// @desc    Update profile details
// @route   PUT /api/users/profile
const updateProfile = async (req, res) => {
  const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
  const name = text(req.body.name, 100);
  if (!name) return res.status(400).json({ message: 'Name is required.' });

  const phone = text(req.body.phone, 30);
  if (phone && !/^[+()\d\s-]{6,30}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid phone number.' });

  let linkedin = text(req.body.linkedin, 200);
  if (linkedin && !/^https?:\/\//i.test(linkedin)) linkedin = `https://${linkedin}`;
  if (linkedin && !/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(linkedin)) return res.status(400).json({ message: 'Enter a valid LinkedIn URL.' });

  const update = { name, phone, linkedin, bio: text(req.body.bio, 500) };
  const user = await User.findByIdAndUpdate(req.user._id, { $set: update }, { new: true });
  res.json(publicProfile(user));
};

// @desc    The CV on the user's profile
// @route   GET /api/users/cv
const getProfileCv = async (req, res) => {
  res.json({ cv: ProfileCvService.describe(await ProfileCvService.getEffectiveCv(req.user._id)) });
};

// @desc    Add or replace the CV on the profile
// @route   POST /api/users/cv   (multipart field "cv")
const setProfileCv = async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose a PDF or DOCX file to upload.' });
    const filePath = path.join(__dirname, '../../uploads', req.file.filename);
    const { text, skills } = await ResumeService.extractResumeWithSkills(filePath);
    if (!text || !text.trim()) return res.status(400).json({ message: 'No text could be read from that file. Use a text-based PDF or a DOCX.' });

    const cv = await CV.create({
      userId: req.user._id,
      filename: req.file.filename,
      originalName: req.file.originalname,
      filePath,
      extractedText: text,
      skills,
      fileSize: req.file.size,
      mimeType: req.file.mimetype
    });
    await User.updateOne({ _id: req.user._id }, { $set: { profileCv: cv._id } });

    // New CV, new skills: refresh job matches in the background without holding up the response.
    JobSyncService.sync({ userId: req.user._id }).catch(error => console.error('Job sync after CV change failed:', error.message));

    res.status(201).json({ cv: ProfileCvService.describe(cv.toObject()), message: 'CV updated. It will be used for your cover letters.' });
  } catch (error) {
    console.error('Profile CV upload error:', error.message);
    res.status(500).json({ message: 'Could not process that CV. Please try another file.' });
  }
};

// @desc    Set the profile picture
// @route   PUT /api/users/avatar
const updateAvatar = async (req, res) => {
  const { avatar } = req.body;
  if (typeof avatar !== 'string' || avatar.length > MAX_AVATAR_LENGTH || !AVATAR_PATTERN.test(avatar)) {
    return res.status(400).json({ message: 'Please choose a JPG, PNG or WebP image under 300 KB.' });
  }
  await User.updateOne({ _id: req.user._id }, { $set: { avatar } });
  res.json({ avatar });
};

// @desc    Remove the profile picture
// @route   DELETE /api/users/avatar
const removeAvatar = async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $set: { avatar: '' } });
  res.json({ avatar: '' });
};

// ── Forgot password (email one-time code) ──────────────────────────────────
const OTP_TTL_MINUTES = 10;
const OTP_RESEND_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_FIELDS = '+resetOtpHash +resetOtpExpires +resetOtpAttempts +resetOtpSentAt';

const hashOtp = (email, otp) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${email}:${otp}`).digest('hex');
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// @desc    Email a 6-digit reset code. Always answers the same way so it cannot be used to find out who has an account.
// @route   POST /api/users/forgot-password
const forgotPassword = async (req, res) => {
  const generic = { message: 'If an account exists for that email, a 6-digit code has been sent. It expires in 10 minutes.' };
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
    if (!/\S+@\S+\.\S+/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });

    const user = await User.findOne({ email }).select(OTP_FIELDS);
    if (!user) return res.json(generic);
    if (user.resetOtpSentAt && Date.now() - user.resetOtpSentAt.getTime() < OTP_RESEND_MS) return res.json(generic);

    const otp = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    user.resetOtpHash = hashOtp(email, otp);
    user.resetOtpExpires = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
    user.resetOtpAttempts = 0;
    user.resetOtpSentAt = new Date();
    await user.save();

    try {
      const result = await EmailNotificationService.sendPasswordResetOtp({ user, otp, ttlMinutes: OTP_TTL_MINUTES });
      // Without SMTP there is no way to deliver the code; show it in the server log when developing.
      if (!result.sent && process.env.NODE_ENV !== 'production') console.warn(`[dev] Password reset code for ${email}: ${otp} (SMTP is not configured)`);
    } catch (error) {
      console.error('Password reset email failed:', error.message);
    }
    res.json(generic);
  } catch (error) {
    console.error('Forgot password error:', error.message);
    res.status(500).json({ message: 'Could not start the password reset. Please try again.' });
  }
};

// @desc    Set a new password using the emailed code
// @route   POST /api/users/reset-password
const resetPassword = async (req, res) => {
  const invalid = { message: 'That code is invalid or has expired. Request a new one.' };
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim() : '';
    const otp = typeof req.body.otp === 'string' ? req.body.otp.trim() : '';
    const { newPassword } = req.body;
    if (!/^\d{6}$/.test(otp)) return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });
    if (typeof newPassword !== 'string' || newPassword.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });

    const user = await User.findOne({ email }).select(OTP_FIELDS);
    if (!user || !user.resetOtpHash || !user.resetOtpExpires || user.resetOtpExpires < new Date()) return res.status(400).json(invalid);

    if ((user.resetOtpAttempts || 0) >= OTP_MAX_ATTEMPTS) {
      await User.updateOne({ _id: user._id }, { $unset: { resetOtpHash: '', resetOtpExpires: '' } });
      return res.status(400).json({ message: 'Too many incorrect attempts. Request a new code.' });
    }
    if (!sameHash(user.resetOtpHash, hashOtp(email, otp))) {
      await User.updateOne({ _id: user._id }, { $inc: { resetOtpAttempts: 1 } });
      return res.status(400).json(invalid);
    }

    const password = await bcrypt.hash(newPassword, 12);
    await User.updateOne({ _id: user._id }, { $set: { password }, $unset: { resetOtpHash: '', resetOtpExpires: '', resetOtpSentAt: '' } });
    res.json({ message: 'Your password has been reset. You can now sign in.' });
  } catch (error) {
    console.error('Reset password error:', error.message);
    res.status(500).json({ message: 'Could not reset your password. Please try again.' });
  }
};

module.exports = { forgotPassword, resetPassword, registerUser, loginUser, getNotificationPreferences, updateNotificationPreferences, getProfile, updateAvatar, removeAvatar, updateProfile, getProfileCv, setProfileCv };


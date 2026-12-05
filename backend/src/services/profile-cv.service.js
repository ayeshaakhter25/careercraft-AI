/**
 * The CV a user keeps on their profile. It is the one used for cover letters,
 * and can be replaced at any time. Users who never chose one fall back to
 * their most recently uploaded CV.
 */

const CV = require('../models/CV');
const User = require('../models/User');

class ProfileCvService {
  static async getEffectiveCv(userId) {
    const user = await User.findById(userId).select('profileCv').lean();
    let cv = user?.profileCv ? await CV.findOne({ _id: user.profileCv, userId }).lean() : null;
    if (!cv) cv = await CV.findOne({ userId }).sort({ uploadedAt: -1 }).lean();
    return cv;
  }

  static describe(cv) {
    if (!cv) return null;
    return {
      id: cv._id,
      filename: cv.filename,
      originalName: cv.originalName || cv.filename,
      uploadedAt: cv.uploadedAt,
      skillsCount: (cv.skills || []).length
    };
  }
}

module.exports = ProfileCvService;

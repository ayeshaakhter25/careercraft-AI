const CV = require('../models/CV');
const Job = require('../models/Job');
const Match = require('../models/Match');
const JobHistory = require('../models/JobHistory');
const SkillService = require('./skill.service');
const JobSourceService = require('./job-source.service');
const User = require('../models/User');
const EmailNotificationService = require('./email-notification.service');

class JobSyncService {
  static running = false;

  static async sync({ userId } = {}) {
    if (this.running) return { skipped: true, reason: 'A sync is already running' };
    this.running = true;
    try {
      const cvQuery = { skills: { $exists: true, $ne: [] } };
      if (userId) cvQuery.userId = userId;
      const cvs = await CV.find(cvQuery).select('_id userId skills').lean();
      // Group CVs that share the same top-5 skills so we don't issue duplicate
      // SerpApi queries, but keep track of which CVs belong to each group so a
      // fetched job is only matched against the CVs whose skills produced it.
      const groups = new Map();
      for (const cv of cvs) {
        const key = cv.skills.slice(0, 5).map(s => s.toLowerCase()).sort().join('|');
        if (!groups.has(key)) groups.set(key, { skills: cv.skills, cvs: [] });
        groups.get(key).cvs.push(cv);
      }
      const fetchedGroups = await Promise.all([...groups.values()].map(async group => ({
        cvs: group.cvs, jobs: await JobSourceService.fetchAll({ skills: group.skills })
      })));
      let newJobs = 0;
      let emailsSent = 0;
      let fetchedCount = 0;
      for (const { cvs: groupCvs, jobs } of fetchedGroups) {
        fetchedCount += jobs.length;
        for (const rawJob of jobs) {
          const skills = SkillService.extractSkills(rawJob.description);
          const jobData = { ...rawJob, skills };
          const existing = await Job.findOne({ source: rawJob.source, externalJobId: rawJob.externalJobId });
          const isNewJob = !existing;
          const job = existing || await Job.create(jobData);
          if (existing) {
            const refreshed = { fetchedAt: new Date(), description: rawJob.description, skills };
            if (rawJob.postedAt) refreshed.postedAt = rawJob.postedAt;
            if (rawJob.closingDate) refreshed.closingDate = rawJob.closingDate;
            await Job.updateOne({ _id: job._id }, { $set: refreshed });
          }
          if (isNewJob) newJobs++;
          // Only match this job against the CVs whose skills produced the
          // search that returned it, so unrelated CVs never see irrelevant jobs.
          for (const cv of groupCvs) {
            const result = SkillService.calculateMatchScore(cv.skills || [], skills);
            await Match.updateOne({ userId: cv.userId, cvId: cv._id, jobId: job._id }, { $set: { matchScore: result.matchScore, matchingSkills: result.matchingSkills, missingSkills: result.missingSkills } }, { upsert: true });
            await JobHistory.updateOne({ userId: cv.userId, jobId: job._id }, { $setOnInsert: { state: 'NEW' } }, { upsert: true });
            const user = await User.findById(cv.userId).select('name email notificationPreferences');
            // The notification service prevents duplicate SENT messages. Calling it
            // here also allows existing, previously un-notified matches to alert a
            // newly created account once SMTP has been configured.
            const emailResult = user && await EmailNotificationService.sendHighMatchAlert({ user, job, match: result });
            if (emailResult?.sent) emailsSent++;
          }
        }
      }
      return { fetched: fetchedCount, newJobs, cvs: cvs.length, emailsSent };
    } finally { this.running = false; }
  }

  static start() {
    const interval = Number(process.env.JOB_SYNC_INTERVAL_MS || (process.env.NODE_ENV === 'production' ? 900000 : 60000));
    setTimeout(() => this.sync().catch(error => console.error('Initial job sync failed:', error.message)), 5000);
    setInterval(() => this.sync().catch(error => console.error('Scheduled job sync failed:', error.message)), interval);
    console.log(`Job scheduler enabled: every ${Math.round(interval / 60000)} minute(s)`);
  }
}
module.exports = JobSyncService;

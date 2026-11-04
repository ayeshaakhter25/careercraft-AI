const path = require('path');
const GroqService = require('../services/groq.service');
const SkillService = require('../services/skill.service');
const ResumeService = require('../services/resume.service');
const JobService = require('../services/job.service');
const CV = require('../models/CV');
const Job = require('../models/Job');
const Match = require('../models/Match');

const STYLES = ['technical', 'achievement', 'creative', 'short'];

// Loads the CV the user picked, or their most recent one.
const loadCv = async (userId, resumeFile) => {
  const filter = { userId };
  if (resumeFile) filter.filename = path.basename(String(resumeFile));
  const cv = await CV.findOne(filter).sort({ uploadedAt: -1 }).lean();
  if (!cv) return null;
  let text = cv.extractedText || '';
  if (!text || text.startsWith('No text could be extracted')) {
    text = await ResumeService.extractResumeText(path.join('uploads', cv.filename)).catch(() => '');
  }
  return { id: cv._id, text, skills: cv.skills?.length ? cv.skills : SkillService.extractSkills(text) };
};

// Resolves the target job from a fetched job (jobId) or a pasted job description (jobFile).
const loadJob = async (userId, { jobId, jobFile, jobTitle, company }) => {
  if (jobId) {
    const job = await Job.findById(jobId).lean();
    // Manual jobs belong to one user; fetched jobs are shared listings.
    if (!job || (job.source === 'manual' && String(job.userId) !== String(userId))) return null;
    return { id: job._id, title: job.title || job.jobTitle, company: job.company, location: job.location, description: job.description || job.originalText || '' };
  }
  if (jobFile) {
    const filename = path.basename(String(jobFile));
    const saved = await Job.findOne({ filename, userId }).lean();
    const description = saved?.description || saved?.originalText || await JobService.getJobDescription(filename);
    const lines = description.split('\n').map(line => line.trim()).filter(Boolean);
    return {
      id: saved?._id,
      title: jobTitle || saved?.title || lines[0]?.slice(0, 80) || 'the advertised position',
      company: company || saved?.company || '',
      location: saved?.location || '',
      description
    };
  }
  return null;
};

/**
 * Generate a cover letter tailored to one job
 * POST /api/cover/generate  { jobId | jobFile, resumeFile?, style? }
 */
const generateCoverLetter = async (req, res) => {
  try {
    const { resumeFile, jobId, jobFile, style = 'technical' } = req.body;
    if (!jobId && !jobFile) return res.status(400).json({ error: 'Choose a job (jobId) or provide a saved job description (jobFile).' });

    const cv = await loadCv(req.user.id, resumeFile);
    if (!cv) return res.status(404).json({ error: 'No CV found. Upload your CV first.' });
    const job = await loadJob(req.user.id, req.body);
    if (!job || !job.description) return res.status(404).json({ error: 'Job not found or it has no description.' });
    job.company = (job.company && job.company !== 'Unknown Company') ? job.company : 'your organisation';

    // Prefer the stored analysis for this CV and job; otherwise compare the skills directly.
    const stored = job.id && await Match.findOne({ userId: req.user.id, cvId: cv.id, jobId: job.id }).lean();
    const match = stored
      ? { matching: stored.matchingSkills || [], missing: stored.missingSkills || [] }
      : (() => { const r = SkillService.calculateMatchScore(cv.skills, SkillService.extractSkills(job.description)); return { matching: r.matchingSkills, missing: r.missingSkills }; })();

    const groq = new GroqService();
    const result = await groq.generateCoverLetter({
      candidate: { name: req.user.name || 'Applicant', skills: cv.skills, cvText: cv.text },
      job, match, style: STYLES.includes(style) ? style : 'technical'
    });

    res.json({
      success: true,
      coverLetter: result.content,
      wordCount: result.content.split(/\s+/).filter(Boolean).length,
      usedSkills: match.matching,
      job: { title: job.title, company: job.company },
      style,
      fallback: !!result.fallback,
      note: result.note
    });
  } catch (error) {
    console.error('Cover letter error:', error);
    res.status(500).json({ error: error.message });
  }
};

/**
 * Generate application email
 * POST /api/cover/email
 */
const generateEmail = async (req, res) => {
  try {
    const { resumeFile, jobTitle, company } = req.body;
    
    const resumeResult = await ResumeService.extractResumeWithSkills(`uploads/${resumeFile}`);
    const { skills } = resumeResult;

    const groq = new GroqService();
    const email = await groq.generateEmailDraft(jobTitle, company || 'the company', skills);

    res.json({ success: true, email });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { generateCoverLetter, generateEmail };

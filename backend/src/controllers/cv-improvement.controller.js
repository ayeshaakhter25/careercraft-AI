/**
 * CV Improvement Controller
 * Handles improved CV generation and comparison
 */

const path = require('path');
const fs = require('fs');
const ResumeService = require('../services/resume.service');
const JobService = require('../services/job.service');
const CVImprovementService = require('../services/cv-improvement.service');

const generateImprovedCV = async (req, res) => {
  try {
    const { resumeFile, jobFile, jobDesc } = req.body;

    if (!resumeFile) {
      return res.status(400).json({ error: 'resumeFile is required' });
    }

    // Extract original CV
    const resumePath = path.join('uploads', resumeFile);
    if (!fs.existsSync(resumePath)) {
      return res.status(404).json({ error: `Resume file not found: ${resumeFile}` });
    }

    const resumeData = await ResumeService.extractResumeWithSkills(resumePath);
    const cvText = resumeData.text || '';
    const resumeSkills = resumeData.skills || [];

    // Extract job description
    let jobText = jobDesc || '';
    if (jobFile && !jobText) {
      jobText = await JobService.getJobDescription(jobFile);
    }

    if (!jobText) {
      return res.status(400).json({ error: 'Job description is required' });
    }

    // Extract job skills for reference
    const SkillService = require('../services/skill.service');
    const jobSkills = SkillService.extractSkills(jobText);

    // Find missing skills
    const matchingSkills = resumeSkills.filter(s => jobSkills.includes(s));
    const missingSkills = jobSkills.filter(s => !resumeSkills.includes(s));

    // Generate improved CV
    const improvement = await CVImprovementService.generateImprovedCV(
      cvText,
      jobText,
      matchingSkills,
      missingSkills
    );

    res.json({
      success: true,
      originalCV: cvText,
      improvedCV: improvement.improvedCV,
      suggestions: improvement.suggestions,
      stats: {
        originalLength: cvText.length,
        improvedLength: improvement.improvedCV.length,
        matchingSkills: matchingSkills.length,
        missingSkills: missingSkills.length
      }
    });

  } catch (error) {
    console.error('CV improvement error:', error);
    res.status(500).json({
      error: 'Failed to generate improved CV',
      message: error.message
    });
  }
};

module.exports = {
  generateImprovedCV
};

const CV = require('../models/CV');
const Job = require('../models/Job');
const Match = require('../models/Match');
const User = require('../models/User');
const JobHistory = require('../models/JobHistory');
const CareerRoadmap = require('../models/CareerRoadmap');
const mongoose = require('mongoose');

const INTERVIEW_CAP = 95;

// Turns weighted factors into the structure the dashboard pop-ups render.
// contribution = score x weight, so the contributions add up to the headline figure.
const buildBreakdown = (factors, cap) => {
  const items = factors.map(factor => ({ ...factor, contribution: Math.round(factor.score * factor.weight * 10) / 10 }));
  const rawTotal = items.reduce((sum, factor) => sum + factor.score * factor.weight, 0);
  const total = Math.round(cap ? Math.min(cap, rawTotal) : rawTotal);
  return { factors: items, rawTotal: Math.round(rawTotal * 10) / 10, cap: cap || null, total };
};

// Get user dashboard statistics
const getDashboardStats = async (req, res) => {
  try {
    const userId = req.user.id;

    // Count user's CVs uploaded
    const cvCount = await CV.countDocuments({ userId });

    // Count user's saved jobs
    const jobsCount = await Job.countDocuments({ userId });

    // Count user's generated covers (TODO: if separate Cover model exists, count from there; using matches as proxy for now)
const coversCount = 0; // No Cover model, set to 0

    // Get average match score
    const oid = new mongoose.Types.ObjectId(userId);
    const matchStats = await Match.aggregate([
      { $match: { userId: oid } },
      {
        $group: {
          _id: null,
          avgScore: { $avg: '$matchScore' },
          count: { $sum: 1 }
        }
      }
    ]);
    const avgMatchScore = matchStats.length > 0 ? Math.round(matchStats[0].avgScore) : 0;

    const [history, roadmaps, manualMatches] = await Promise.all([
      JobHistory.find({ userId }).lean(),
      CareerRoadmap.find({ userId }).lean(),
      Match.find({ userId, analysisType: 'MANUAL' }).sort({ createdAt: 1 }).lean()
    ]);
    const analysisHistory = manualMatches.length ? manualMatches : await Match.find({ userId }).sort({ createdAt: 1 }).lean();
    const previousScore = analysisHistory.length ? Math.round(analysisHistory[0].matchScore) : 0;
    const currentScore = analysisHistory.length ? Math.round(analysisHistory[analysisHistory.length - 1].matchScore) : avgMatchScore;

    // A skill is considered complete if it is completed in at least one roadmap.
    const roadmapSkills = new Map();
    roadmaps.flatMap(roadmap => roadmap.skills || []).forEach(skill => {
      const current = roadmapSkills.get(skill.name);
      if (!current || skill.status === 'COMPLETED') roadmapSkills.set(skill.name, skill.status);
    });
    const initialGaps = roadmapSkills.size || (analysisHistory[0]?.missingSkills || []).length;
    const skillsDone = [...roadmapSkills.values()].filter(status => status === 'COMPLETED').length;
    const remainingGaps = roadmapSkills.size ? initialGaps - skillsDone : (analysisHistory[analysisHistory.length - 1]?.missingSkills || []).length;
    const skillGapReduction = initialGaps ? Math.round(((initialGaps - remainingGaps) / initialGaps) * 100) : 0;
    const roadmapProgress = initialGaps ? Math.round((skillsDone / initialGaps) * 100) : 0;

    const stateCount = state => history.filter(item => item.state === state).length;
    const jobsRecommended = history.length;
    const jobsViewed = stateCount('VIEWED');
    const jobsSaved = stateCount('SAVED');
    const jobsApplied = stateCount('APPLIED');
    const cvHealthEstimate = cvCount ? 70 : 0;
    const applicationProgress = Math.min(100, jobsApplied * 10);
    const interviewBreakdown = buildBreakdown([
      { key: 'matchScore', label: 'Match score', weight: 0.60, score: currentScore, detail: analysisHistory.length ? 'Your most recent CV-vs-job analysis.' : 'No analysis run yet. Analyse your CV against a job description.' },
      { key: 'roadmap', label: 'Roadmap skills completion', weight: 0.25, score: roadmapProgress, detail: initialGaps ? `${skillsDone} of ${initialGaps} roadmap skills completed.` : 'No roadmap skills yet. Generate a roadmap to track skill gaps.' },
      { key: 'cv', label: 'CV availability', weight: 0.15, score: cvHealthEstimate, detail: cvCount ? 'A CV is on file (fixed estimate of 70; run the CV Health Check for a detailed review).' : 'Upload a CV to earn this factor.' }
    ], INTERVIEW_CAP);
    const careerBreakdown = buildBreakdown([
      { key: 'roadmap', label: 'Roadmap progress', weight: 0.40, score: roadmapProgress, detail: initialGaps ? `${skillsDone} of ${initialGaps} roadmap skills completed.` : 'No roadmap skills yet.' },
      { key: 'matchScore', label: 'Current match score', weight: 0.35, score: currentScore, detail: analysisHistory.length ? 'Your most recent CV-vs-job analysis.' : 'No analysis run yet.' },
      { key: 'applications', label: 'Application activity', weight: 0.15, score: applicationProgress, detail: `${jobsApplied} job${jobsApplied === 1 ? '' : 's'} applied. Each application adds 10 points, up to 100.` },
      { key: 'gapReduction', label: 'Skill gap reduction', weight: 0.10, score: skillGapReduction, detail: initialGaps ? `${initialGaps} initial gaps, ${remainingGaps} remaining.` : 'No skill gaps tracked yet.' }
    ]);
    const interviewProbability = interviewBreakdown.total;
    const careerProgress = careerBreakdown.total;

    // Get user info
    const user = await User.findById(userId).select('name');

    res.json({
      userName: user?.name || 'User',
      cvUploads: cvCount,
      jobsSaved: jobsCount,
      avgMatchScore,
      coversGenerated: coversCount,
      analytics: {
        currentScore, previousScore, scoreImprovement: currentScore - previousScore,
        skillsDone, initialGaps, remainingGaps, skillGapReduction, roadmapProgress,
        jobsRecommended, jobsViewed, jobsSaved, jobsApplied,
        interviewProbability, careerProgress, interviewBreakdown, careerBreakdown,
        interviewNote: 'Estimate based on match score, roadmap skill completion, and CV availability. It is not a guarantee.'
      }
    });

  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ message: 'Error fetching stats' });
  }
};

// Get user's recent matches
const getRecentMatches = async (req, res) => {
  try {
    const userId = req.user.id;

    // A dashboard "analysis" means a user deliberately analysed their CV
    // against a pasted JD. Background job matches belong on the Jobs page.
    const matches = await Match.find({ userId })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate('jobId', 'title jobTitle company source userId')
      .lean();

    const recentMatches = matches
      .filter(match => match.analysisType === 'MANUAL' || (match.jobId?.source === 'manual' && String(match.jobId?.userId) === String(userId)))
      .slice(0, req.query.all === 'true' ? 100 : 10)
      .map(match => ({
      id: match._id,
      score: Math.round(match.matchScore),
      jobTitle: match.jobId?.title || match.jobId?.jobTitle || 'Untitled Job',
      company: match.jobId?.company || 'Unknown Company',
      createdAt: match.createdAt
    }));

    res.json(recentMatches);
  } catch (error) {
    console.error('Recent matches error:', error);
    res.status(500).json({ message: 'Error fetching recent matches' });
  }
};

// Get all persisted details for one analysis. Ownership is enforced by userId.
const getMatchDetail = async (req, res) => {
  try {
    const match = await Match.findOne({ _id: req.params.id, userId: req.user.id })
      .populate('cvId', 'originalName filename skills extractedText')
      .populate('jobId', 'title jobTitle company location description originalText skills jobUrl source')
      .lean();
    if (!match || (!match.analysisType && match.jobId?.source !== 'manual') || (match.analysisType === 'AUTOMATED')) return res.status(404).json({ message: 'Analysis not found' });
    res.json({
      id: match._id, matchScore: match.matchScore, sectionScores: match.sectionScores || [], matchingSkills: match.matchingSkills || [],
      missingSkills: match.missingSkills || [], createdAt: match.createdAt, cv: match.cvId,
      job: match.jobId ? {
        title: match.jobId.title || match.jobId.jobTitle || 'Untitled Job', company: match.jobId.company,
        location: match.jobId.location, description: match.jobId.description || match.jobId.originalText || '',
        skills: match.jobId.skills || [], jobUrl: match.jobId.jobUrl, source: match.jobId.source
      } : null
    });
  } catch (error) { res.status(500).json({ message: 'Error fetching analysis details' }); }
};

// Delete a specific match
const deleteMatch = async (req, res) => {
  try {
    const userId = req.user.id;
    const matchId = req.params.id;

    const deletedMatch = await Match.findOneAndDelete({ 
      _id: matchId, 
      userId: userId  // Ensure user can only delete their own matches
    });

    if (!deletedMatch) {
      return res.status(404).json({ message: 'Match not found or unauthorized' });
    }

    res.json({ message: 'Match deleted successfully' });
  } catch (error) {
    console.error('Delete match error:', error);
    res.status(500).json({ message: 'Error deleting match' });
  }
};

module.exports = {
  getDashboardStats,
  getRecentMatches,
  getMatchDetail,
  deleteMatch
};

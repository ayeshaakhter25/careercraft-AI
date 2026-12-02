/**
 * CV Improvement Service
 * Generates improved CV recommendations and optimized versions
 */

const GroqService = require('./groq.service');
const groqService = new GroqService();

const CVImprovementService = {
  /**
   * Generate AI-powered CV improvement suggestions
   * @param {string} cvText - Original CV text
   * @param {string} jobText - Job description text
   * @param {string[]} matchingSkills - Skills already in CV
   * @param {string[]} missingSkills - Skills missing from CV
   * @returns {Promise<object>} improved CV and suggestions
   */
  async generateImprovedCV(cvText, jobText, matchingSkills = [], missingSkills = []) {
    try {
      // Strategy: Enhance without removing - add job keywords inline, reorder by relevance
      const enhanced = await this._enhanceCV(cvText, jobText, matchingSkills, missingSkills);

      return {
        success: true,
        improvedCV: enhanced,
        suggestions: await this._generateSuggestions(cvText, jobText, missingSkills)
      };
    } catch (error) {
      console.error('CV improvement error:', error);
      return this._generateRuleBasedImprovement(cvText, matchingSkills, missingSkills);
    }
  },

  /**
   * Enhance CV by adding job keywords without removing original content
   */
  async _enhanceCV(cvText, jobText, matchingSkills = [], missingSkills = []) {
    if (!groqService.available) {
      return cvText;
    }

    // Extract job keywords to inject into CV naturally
    const jobKeywords = this._extractJobKeywords(jobText);

    const prompt = `You are editing a CV to better highlight existing skills for a job.

ORIGINAL CV:
${cvText}

JOB DESCRIPTION KEYWORDS: ${jobKeywords.slice(0, 15).join(', ')}

Task:
- Keep the CV EXACTLY as is - do NOT remove, shorten, or rewrite anything
- Only ADD job-relevant keywords from the job description where they naturally fit
- For example: if CV mentions "built systems" and job wants "system design", mention "system design" in that bullet
- Focus on making EXISTING content more visible to ATS scanners
- Do NOT change facts, dates, or structure

Output: The SAME CV with strategic keyword additions only.`;

    const enhanced = await groqService.complete(prompt, {
      temperature: 0.3,
      maxTokens: 3000
    });

    return enhanced || cvText;
  },

  /**
   * Extract top keywords from job description
   */
  _extractJobKeywords(jobText) {
    const stopWords = new Set(['the', 'and', 'or', 'is', 'at', 'to', 'in', 'of', 'a', 'an', 'for', 'with', 'by', 'from', 'that', 'this', 'be', 'are', 'you', 'we', 'as', 'your']);
    const words = jobText.toLowerCase().split(/\W+/)
      .filter(w => w.length > 3 && !stopWords.has(w))
      .slice(0, 50);

    return [...new Set(words)]; // Remove duplicates
  },

  /**
   * Generate specific recommendations for CV improvement
   */
  async _generateSuggestions(cvText, jobText, missingSkills) {
    const suggestions = [];

    if (missingSkills.length > 0) {
      suggestions.push({
        type: 'missing_skills',
        title: 'Add Missing Technical Skills',
        description: `Your CV is missing these job-required skills: ${missingSkills.slice(0, 3).join(', ')}. Consider adding any relevant experience with these technologies.`,
        priority: 'high'
      });
    }

    if (!cvText.includes('Summary') && !cvText.includes('Professional') && !cvText.includes('Objective')) {
      suggestions.push({
        type: 'missing_summary',
        title: 'Add Professional Summary',
        description: 'Start with a 2-3 line professional summary that highlights your strengths relevant to this role.',
        priority: 'high'
      });
    }

    if (cvText.length < 500) {
      suggestions.push({
        type: 'short_cv',
        title: 'Expand Your CV',
        description: 'Your CV seems short. Add more details about your projects, achievements, and quantified results.',
        priority: 'medium'
      });
    }

    const actionVerbs = ['developed', 'designed', 'implemented', 'led', 'managed', 'created', 'deployed', 'optimized'];
    const hasActionVerbs = actionVerbs.some(verb => cvText.toLowerCase().includes(verb));
    if (!hasActionVerbs) {
      suggestions.push({
        type: 'weak_verbs',
        title: 'Use Stronger Action Verbs',
        description: 'Replace generic words like "worked" or "responsible for" with strong action verbs: developed, designed, implemented, led, managed, etc.',
        priority: 'medium'
      });
    }

    suggestions.push({
      type: 'ats_keywords',
      title: 'Optimize for ATS (Applicant Tracking Systems)',
      description: `Include job-specific keywords naturally throughout: ${missingSkills.slice(0, 2).join(', ')}. Use the same terminology as the job description.`,
      priority: 'medium'
    });

    return suggestions;
  },

  /**
   * Rule-based improvement when AI is not available
   */
  _generateRuleBasedImprovement(cvText, matchingSkills, missingSkills) {
    const sections = this._parseCV(cvText);

    // Improve summary
    if (!sections.summary) {
      sections.summary = `Skilled professional with expertise in ${matchingSkills.slice(0, 3).join(', ') || 'multiple technical areas'}. Seeking challenging role to apply and expand expertise.`;
    }

    // Add missing skills notice to skills section
    if (missingSkills.length > 0) {
      const suggestion = `\n[Suggestion: Consider adding experience with ${missingSkills.slice(0, 2).join(', ')} to match job requirements]`;
      sections.skills = (sections.skills || '') + suggestion;
    }

    const improvedText = this._formatCV(sections);

    return {
      success: true,
      improvedCV: improvedText,
      suggestions: [
        {
          type: 'missing_skills',
          title: 'Add Missing Skills',
          description: `Highlight or acquire: ${missingSkills.slice(0, 3).join(', ')}`,
          priority: 'high'
        },
        {
          type: 'ats_keywords',
          title: 'Optimize Keywords',
          description: 'Use job description keywords naturally in your experience descriptions.',
          priority: 'medium'
        }
      ]
    };
  },

  /**
   * Simple CV section parser
   */
  _parseCV(cvText) {
    const sections = {
      summary: '',
      experience: '',
      skills: '',
      education: '',
      other: ''
    };

    const lines = cvText.split('\n');
    let currentSection = 'other';

    lines.forEach(line => {
      const lower = line.toLowerCase();
      if (lower.includes('summary') || lower.includes('objective') || lower.includes('professional')) {
        currentSection = 'summary';
      } else if (lower.includes('experience') || lower.includes('work history')) {
        currentSection = 'experience';
      } else if (lower.includes('skill')) {
        currentSection = 'skills';
      } else if (lower.includes('education') || lower.includes('degree')) {
        currentSection = 'education';
      }

      sections[currentSection] += line + '\n';
    });

    return sections;
  },

  /**
   * Format sections back into CV text
   */
  _formatCV(sections) {
    return `
PROFESSIONAL SUMMARY
${sections.summary}

EXPERIENCE
${sections.experience}

SKILLS
${sections.skills}

EDUCATION
${sections.education}

${sections.other}
`.trim();
  }
};

module.exports = CVImprovementService;

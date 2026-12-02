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
      if (!groqService.available) {
        return this._generateRuleBasedImprovement(cvText, matchingSkills, missingSkills);
      }

      const prompt = `You are a professional CV writer. Improve the CV to better match the job while maintaining or increasing keyword matches.

ORIGINAL CV:
${cvText}

JOB DESCRIPTION:
${jobText}

SKILLS ALREADY IN CV: ${matchingSkills.join(', ') || 'None identified'}
SKILLS TO EMPHASIZE: ${missingSkills.join(', ') || 'None identified'}

CRITICAL RULES:
1. PRESERVE all skills, experience, and education from the original CV - do NOT remove or summarize away any information
2. Keep ALL technical keywords, tool names, and technologies mentioned
3. Reorder experience by relevance to the job (most relevant first)
4. Enhance descriptions with action verbs and job-relevant terminology
5. If job requires skills you have, make them MORE VISIBLE in experience descriptions
6. Keep all dates, achievements, and quantified results
7. Add context to skills to show job-relevance without changing facts

Output format: Plain text with sections (PROFESSIONAL SUMMARY, EXPERIENCE, SKILLS, EDUCATION)

IMPORTANT: Every skill and detail from the original MUST still be present - only reword for clarity and emphasis.

Improved CV:`;

      const improvedText = await groqService.complete(prompt, {
        temperature: 0.5,
        maxTokens: 2000
      });

      return {
        success: true,
        improvedCV: improvedText,
        suggestions: await this._generateSuggestions(cvText, jobText, missingSkills)
      };
    } catch (error) {
      console.error('CV improvement error:', error);
      return this._generateRuleBasedImprovement(cvText, matchingSkills, missingSkills);
    }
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

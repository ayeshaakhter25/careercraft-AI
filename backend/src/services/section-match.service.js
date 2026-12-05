/**
 * Section Match Service
 * Breaks the overall CV-vs-job match into per-section scores
 * (Skills, Professional Experience, Education) so the overall number is explainable.
 *
 * Skills are scored deterministically from the skill overlap. Experience and
 * Education are judged by the language model; if it is unavailable or returns
 * something unusable, rule-based estimates are used instead and flagged
 * with source: 'rules'.
 */

const SkillService = require('./skill.service');
const GroqService = require('./groq.service');

// Relative importance of each section. Sections the job does not specify are
// dropped and the remaining weights are re-normalised to 100.
const SECTION_WEIGHTS = { skills: 50, experience: 30, education: 20 };
const LABELS = { skills: 'Skills', experience: 'Professional Experience', education: 'Education' };

// Spelled-out degree names are case-insensitive; abbreviations are matched
// case-sensitively so ordinary words such as "be" or "ms" are not mistaken for degrees.
const DEGREE_LEVELS = [
  { level: 4, name: 'Doctorate', re: /\b(?:doctorate|doctoral|ph\.?d)\b/i, abbr: /\bPhD\b|\bPh\.D\b/ },
  { level: 3, name: "Master's degree", re: /\bmaster'?s?\b(?!\s+of\s+ceremon)/i, abbr: /\b(?:MSc|M\.Sc|MS|M\.S|MBA|MEng|MPhil|MCS|MSCS|MSSE)\b/ },
  { level: 2, name: "Bachelor's degree", re: /\b(?:bachelor'?s?|undergraduate degree|university degree)\b/i, abbr: /\b(?:BSc|B\.Sc|BS|B\.S|BE|B\.E|BTech|B\.Tech|BEng|BSCS|BSSE|BCS|BBA)\b/ },
  { level: 1, name: 'Diploma / associate degree', re: /\b(?:diploma|associate'?s? degree)\b/i, abbr: /\bDAE\b/ }
];

const matchesDegree = (d, text) => d.re.test(text) || d.abbr.test(text);

class SectionMatchService {
  static clamp(n) { return Math.max(0, Math.min(100, Math.round(Number(n) || 0))); }

  // ── Rule-based estimators ────────────────────────────────────────────────

  static requiredDegree(jobText) {
    // Only count degree words that appear as a requirement, e.g. "Bachelor's degree in CS".
    const hasDegreeContext = /\b(?:degree|bachelor'?s?|master'?s?|ph\.?d|diploma|education)\b/i.test(jobText) || DEGREE_LEVELS.some(d => d.abbr.test(jobText));
    if (!hasDegreeContext) return null;
    for (const d of DEGREE_LEVELS) if (matchesDegree(d, jobText)) return d;
    return /\bdegree\b/i.test(jobText) ? DEGREE_LEVELS.find(d => d.level === 2) : null;
  }

  static candidateDegree(cvText) {
    for (const d of DEGREE_LEVELS) if (matchesDegree(d, cvText)) return d;
    return null;
  }

  static rulesEducation(cvText, jobText) {
    const required = this.requiredDegree(jobText);
    if (!required) return { applicable: false, requirement: 'No education requirement found in the job description', score: null, summary: 'The job description does not state an education requirement.', matched: [], gaps: [] };
    const have = this.candidateDegree(cvText);
    const gap = have ? required.level - have.level : null;
    const score = gap === null ? 30 : gap <= 0 ? 100 : gap === 1 ? 65 : 35;
    return {
      applicable: true,
      requirement: `${required.name} or equivalent`,
      score,
      summary: have ? `CV shows a ${have.name}; the job asks for ${required.name}.` : `No degree could be detected in the CV; the job asks for ${required.name}.`,
      matched: have && gap <= 0 ? [have.name] : [],
      gaps: have && gap <= 0 ? [] : [required.name]
    };
  }

  static requiredYears(jobText) {
    const years = [];
    const re = /(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*)?(?:\+\s*)?years?/gi;
    let m;
    while ((m = re.exec(jobText))) {
      const around = jobText.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60);
      if (/experience|exp\b|background|worked|working/i.test(around)) years.push(Number(m[1]));
    }
    return years.length ? Math.max(...years) : null;
  }

  static candidateYears(cvText) {
    // Prefer the Experience section so education date ranges are not counted as work.
    const section = cvText.match(/(?:^|\n)\s*(?:work\s+|professional\s+)?experience[^\n]*\n([\s\S]*?)(?=\n\s*(?:education|projects?|skills|certifications?|achievements|references|awards)\b|$)/i);
    const text = section ? section[1] : cvText;
    const now = new Date();
    const month = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s*,?\\s*';
    const re = new RegExp(`(?:${month})?((?:19|20)\\d{2})\\s*(?:-|–|—|to)\\s*(?:${month})?((?:19|20)\\d{2}|present|current|now|ongoing)`, 'gi');
    const spans = [];
    let m;
    while ((m = re.exec(text))) {
      const start = Number(m[1]);
      const end = /^\d/.test(m[2]) ? Number(m[2]) : now.getFullYear() + now.getMonth() / 12;
      if (end >= start && start >= 1980) spans.push([start, end]);
    }
    spans.sort((a, b) => a[0] - b[0]);
    let total = 0, cursor = -Infinity;
    for (const [start, end] of spans) {
      const from = Math.max(start, cursor);
      if (end > from) total += end - from;
      cursor = Math.max(cursor, end);
    }
    if (total > 0) return Math.round(total * 10) / 10;
    const stated = cvText.match(/(\d{1,2})\s*\+?\s*years?\s+(?:of\s+)?(?:professional\s+|work\s+|industry\s+)?experience/i);
    return stated ? Number(stated[1]) : 0;
  }

  static rulesExperience(cvText, jobText) {
    const required = this.requiredYears(jobText);
    if (required === null) return { applicable: false, requirement: 'No experience requirement found in the job description', score: null, summary: 'The job description does not state a number of years of experience.', matched: [], gaps: [] };
    const have = this.candidateYears(cvText);
    const score = required === 0 ? 100 : this.clamp((have / required) * 100);
    return {
      applicable: true,
      requirement: `${required}+ years of relevant experience`,
      score,
      summary: have ? `About ${have} year${have === 1 ? '' : 's'} of experience detected in the CV against ${required}+ requested.` : `No work history dates could be detected in the CV; the job asks for ${required}+ years.`,
      matched: have >= required ? [`${have} years`] : [],
      gaps: have >= required ? [] : [`${Math.max(0, Math.round((required - have) * 10) / 10)} year(s) short of the requirement`]
    };
  }

  // ── AI assessment ────────────────────────────────────────────────────────

  static async aiAssess(groq, cvText, jobText) {
    const prompt = `You are an experienced technical recruiter. Compare a CV against a job description for two sections only.

JOB DESCRIPTION:
${jobText.slice(0, 3500)}

CV:
${cvText.slice(0, 5000)}

For each section decide what the job requires, then how well the CV satisfies it.
- "education": degree level and field requested by the job.
- "experience": years of experience, seniority and relevance of past roles/projects to the duties of this job.
If the job description says nothing about a section, set "required" to false and "score" to null.
Scores are integers 0-100 where 100 means the requirement is fully met. Be strict and evidence-based: only credit what the CV actually shows.

Return JSON only, in exactly this shape:
{"education":{"required":true,"requirement":"short statement of what the job asks","score":0,"summary":"one or two sentences explaining the score","met":["..."],"gaps":["..."]},"experience":{"required":true,"requirement":"...","score":0,"summary":"...","met":["..."],"gaps":["..."]}}`;
    const out = await groq.completeJSON(prompt, { temperature: 0.2, maxTokens: 2500 });
    const normalise = section => {
      if (!section || typeof section !== 'object') throw new Error('Missing section in model reply');
      const required = section.required !== false && section.score !== null && section.score !== undefined && !Number.isNaN(Number(section.score));
      const strings = list => (Array.isArray(list) ? list : []).filter(x => typeof x === 'string' && x.trim()).slice(0, 6);
      return {
        applicable: required,
        requirement: String(section.requirement || '').slice(0, 200),
        score: required ? this.clamp(section.score) : null,
        summary: String(section.summary || '').slice(0, 400),
        matched: strings(section.met),
        gaps: strings(section.gaps)
      };
    };
    return { education: normalise(out.education), experience: normalise(out.experience) };
  }

  // ── Public API ───────────────────────────────────────────────────────────

  /**
   * @param {{cvText: string, jobText: string, resumeSkills: string[], jobSkills: string[]}} input
   * @returns {Promise<{matchScore: number, matchingSkills: string[], missingSkills: string[], sections: object[]}>}
   */
  static async analyze({ cvText, jobText, resumeSkills, jobSkills }) {
    const skillResult = SkillService.calculateMatchScore(resumeSkills, jobSkills);
    const sections = {
      skills: {
        applicable: true,
        requirement: `${jobSkills.length} skill${jobSkills.length === 1 ? '' : 's'} named in the job description`,
        score: skillResult.matchScore,
        summary: `${skillResult.matchingSkills.length} of ${jobSkills.length} required skills found in the CV.`,
        matched: skillResult.matchingSkills,
        gaps: skillResult.missingSkills,
        source: 'rules'
      }
    };

    let ai = null;
    const groq = new GroqService();
    if (groq.available && cvText && jobText) {
      try { ai = await this.aiAssess(groq, cvText, jobText); }
      catch (error) { console.error('AI section assessment failed, using rules:', error.message); }
    }
    for (const key of ['experience', 'education']) {
      const rules = key === 'experience' ? this.rulesExperience(cvText || '', jobText || '') : this.rulesEducation(cvText || '', jobText || '');
      sections[key] = ai ? { ...ai[key], source: 'ai' } : { ...rules, source: 'rules' };
    }

    const totalWeight = Object.keys(sections).reduce((sum, key) => sum + (sections[key].applicable ? SECTION_WEIGHTS[key] : 0), 0);
    const list = Object.keys(sections).map(key => {
      const section = sections[key];
      const weight = section.applicable ? Math.round((SECTION_WEIGHTS[key] / totalWeight) * 100) : 0;
      return { key, label: LABELS[key], weight, ...section };
    });
    // Keep the displayed weights summing to exactly 100 despite rounding.
    const applicable = list.filter(s => s.applicable);
    const drift = 100 - applicable.reduce((sum, s) => sum + s.weight, 0);
    if (applicable.length) applicable[0].weight += drift;

    const matchScore = this.clamp(applicable.reduce((sum, s) => sum + s.score * s.weight, 0) / 100);
    return { matchScore, matchingSkills: skillResult.matchingSkills, missingSkills: skillResult.missingSkills, sections: list };
  }
}

module.exports = SectionMatchService;

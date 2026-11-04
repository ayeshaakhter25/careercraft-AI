const Groq = require("groq-sdk");
require('dotenv').config();

const MODEL = "openai/gpt-oss-120b";
const REQUEST_TIMEOUT_MS = 30000;

// Each style changes tone and length, not just a label.
const STYLE_GUIDES = {
  technical: 'Technical tone. Lead with the concrete technologies and engineering work that match the role, and name specific tools from the job requirements. About 3 paragraphs, 250-320 words.',
  achievement: 'Achievement-driven tone. Lead with the strongest results and measurable outcomes found in the CV (only if the CV states them) and tie each one to a requirement of the role. About 3 paragraphs, 250-320 words.',
  creative: 'Warm, personable and distinctive tone while staying professional. Open with a hook about the company or the role instead of a cliche. About 3 paragraphs, 250-320 words.',
  short: 'Concise and direct. Two short paragraphs, 120-160 words, covering only the strongest alignment with the role.'
};

class GroqService {
  constructor() {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      console.log('GROQ_API_KEY missing - AI features will use rule-based fallbacks');
      this.client = null;
      return;
    }
    this.client = new Groq({ apiKey: apiKey });
  }

  get available() { return !!this.client; }

  /**
   * Single-turn completion with a request timeout so a slow upstream cannot hang the API.
   * @returns {Promise<string>} the model's text
   */
  async complete(prompt, { temperature = 0.3, maxTokens = 1500 } = {}) {
    const response = await this.client.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: MODEL,
      temperature,
      max_tokens: maxTokens
    }, { timeout: REQUEST_TIMEOUT_MS, maxRetries: 0 });
    return response.choices[0].message.content || '';
  }

  /** Completion that must return a JSON object. Throws when the reply is not valid JSON. */
  async completeJSON(prompt, options = {}) {
    return GroqService.parseJSON(await this.complete(prompt, options));
  }

  static parseJSON(text) {
    const cleaned = String(text || '').replace(/```(?:json)?/gi, '');
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start === -1 || end <= start) throw new Error('Model reply did not contain JSON');
    return JSON.parse(cleaned.slice(start, end + 1));
  }

  /**
   * Generates a cover letter written for one specific job.
   * @param {{candidate: {name: string, skills: string[], cvText: string},
   *          job: {title: string, company: string, location: string, description: string},
   *          match: {matching: string[], missing: string[]}, style: string}} input
   */
  async generateCoverLetter({ candidate, job, match, style = 'technical' }) {
    if (!this.client) {
      return { fallback: true, content: GroqService.templateLetter({ candidate, job, match }), note: 'Add GROQ_API_KEY to .env for AI generation' };
    }

    const guide = STYLE_GUIDES[style] || STYLE_GUIDES.technical;
    const prompt = `You write cover letters that are tailored to one specific job advertisement.

JOB
Title: ${job.title}
Company: ${job.company}
Location: ${job.location || 'Not specified'}
Description:
${(job.description || '').slice(0, 3500)}

CANDIDATE
Name: ${candidate.name}
Skills detected in CV that the job asks for: ${match.matching.join(', ') || 'none detected'}
Job requirements the CV does not show: ${match.missing.join(', ') || 'none'}
CV text:
${(candidate.cvText || '').slice(0, 4500)}

INSTRUCTIONS
- First identify the 3-5 most important requirements in the job description, then align the candidate's real experience, projects, education and skills from the CV to those requirements, using the job's own terminology.
- Use only facts present in the CV text. Never invent employers, degrees, numbers or technologies. For a requirement the CV does not show, do not claim it; at most express eagerness to grow in it, briefly.
- Address the letter to the hiring team at ${job.company} and mention the company and the exact role title in the letter.
- Style: ${guide}
- Plain text only: no markdown, no bullet symbols, no placeholders or square brackets. Begin with "Dear Hiring Team," and end with "Sincerely," followed by the candidate's name on its own line.
- Output the letter only, with no commentary.`;

    try {
      const content = (await this.complete(prompt, { temperature: 0.6, maxTokens: 2500 })).trim();
      if (!content) throw new Error('Empty response');
      return { content };
    } catch (error) {
      console.error('Groq API error:', error.message);
      return { fallback: true, content: GroqService.templateLetter({ candidate, job, match }), note: 'AI service unavailable - generated from a template' };
    }
  }

  /** Job-specific template used when the AI service is not available. No placeholders are left in. */
  static templateLetter({ candidate, job, match }) {
    const strengths = match.matching.length ? match.matching : candidate.skills.slice(0, 5);
    const list = items => items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || '';
    const growth = match.missing.slice(0, 3);
    const paragraphs = [
      'Dear Hiring Team,',
      `I am writing to apply for the ${job.title} position at ${job.company}. Having reviewed the requirements of the role, I believe my background lines up closely with what you are looking for.`,
      strengths.length
        ? `The role calls for ${list(strengths.slice(0, 5))}, and these are skills I already use in my work. I would bring that hands-on experience to your team from the first day.`
        : 'I would bring hands-on experience and a strong commitment to quality to your team from the first day.',
      growth.length
        ? `I am also keen to deepen my experience with ${list(growth)}, which I see as a natural next step for this position.`
        : null,
      `I would welcome the chance to discuss how I can contribute to ${job.company}. Thank you for your time and consideration.`,
      `Sincerely,\n${candidate.name}`
    ];
    return paragraphs.filter(Boolean).join('\n\n');
  }
}

module.exports = GroqService;

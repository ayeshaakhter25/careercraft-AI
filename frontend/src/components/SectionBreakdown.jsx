import React from 'react';
import './Breakdown.css';

function levelClass(score) {
  if (score >= 70) return 'lvl-good';
  if (score >= 45) return 'lvl-mid';
  return 'lvl-low';
}

/**
 * Section-level view of a CV-vs-job match: one row per CV section with its own
 * score, weight in the overall score, and the evidence behind it.
 */
export default function SectionBreakdown({ sections, overall }) {
  if (!Array.isArray(sections) || sections.length === 0) return null;
  const counted = sections.filter(s => s.applicable);

  return (
    <div className="section-breakdown">
      <div className="sb-intro">
        <p>
          How each part of your CV matches what this job asks for. The overall score of <b>{overall}%</b> is the
          weighted average of the sections below.
        </p>
      </div>

      {sections.map(section => (
        <div className={`sb-row ${section.applicable ? '' : 'sb-row-na'}`} key={section.key}>
          <div className="sb-head">
            <span className="sb-label">{section.label}</span>
            {section.applicable ? (
              <>
                <span className="sb-weight" title="Share of the overall score">Weight {section.weight}%</span>
                <span className={`sb-score ${levelClass(section.score)}`}>{section.score}%</span>
              </>
            ) : (
              <span className="sb-weight">Not in job description</span>
            )}
          </div>

          {section.applicable && (
            <div className="sb-bar" role="progressbar" aria-valuenow={section.score} aria-valuemin={0} aria-valuemax={100} aria-label={`${section.label} match`}>
              <i className={levelClass(section.score)} style={{ width: `${section.score}%` }} />
            </div>
          )}

          <p className="sb-requirement"><b>Job asks for:</b> {section.requirement}</p>
          {section.summary && <p className="sb-summary">{section.summary}</p>}

          {section.applicable && (section.matched?.length > 0 || section.gaps?.length > 0) && (
            <div className="tags sb-tags">
              {section.matched?.map(item => <span key={`m-${item}`} className="tag tag-green">{item}</span>)}
              {section.gaps?.map(item => <span key={`g-${item}`} className="tag tag-red">{item}</span>)}
            </div>
          )}
          {section.applicable && (
            <span className="sb-source">{section.source === 'ai' ? 'Assessed by AI' : 'Rule-based estimate'}</span>
          )}
        </div>
      ))}

      {counted.length > 0 && (
        <p className="sb-formula">
          {counted.map(s => `${s.label} ${s.score}% × ${s.weight}%`).join('  +  ')}  =  <b>{overall}%</b>
        </p>
      )}
    </div>
  );
}

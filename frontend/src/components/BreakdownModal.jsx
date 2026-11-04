import React, { useEffect, useRef } from 'react';
import './Breakdown.css';

const SEGMENT_COLORS = ['#1a3a6b', '#C9A84C', '#2e5fa3', '#15803d'];

/** Small "i" button that opens a breakdown dialog. */
export function InfoButton({ label, onClick }) {
  return (
    <button type="button" className="info-btn" onClick={onClick} aria-label={label} title={label}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="11" /><circle cx="12" cy="7.8" r="0.6" fill="currentColor" />
      </svg>
    </button>
  );
}

/**
 * Explains a headline percentage by showing each contributing factor:
 * its own score, its weight, and the points it adds to the final figure.
 */
export default function BreakdownModal({ title, intro, breakdown, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!breakdown) return null;
  const { factors, rawTotal, cap, total } = breakdown;
  const capped = cap && rawTotal > cap;

  return (
    <div className="bd-overlay" onClick={onClose}>
      <div className="bd-modal" role="dialog" aria-modal="true" aria-labelledby="bd-title" onClick={event => event.stopPropagation()}>
        <div className="bd-header">
          <h3 id="bd-title">{title}</h3>
          <button type="button" className="bd-close" onClick={onClose} ref={closeRef} aria-label="Close">×</button>
        </div>

        <div className="bd-body">
          {intro && <p className="bd-intro">{intro}</p>}

          <div className="bd-total">
            <span className="bd-total-value">{total}%</span>
            <div className="bd-stack" aria-hidden="true">
              {factors.map((factor, i) => (
                <i key={factor.key} style={{ width: `${factor.contribution}%`, background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }} title={`${factor.label}: ${factor.contribution} pts`} />
              ))}
            </div>
          </div>

          <ul className="bd-factors">
            {factors.map((factor, i) => (
              <li key={factor.key} className="bd-factor">
                <div className="bd-factor-head">
                  <span className="bd-dot" style={{ background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }} />
                  <span className="bd-factor-label">{factor.label}</span>
                  <span className="bd-factor-weight">Weight {Math.round(factor.weight * 100)}%</span>
                  <span className="bd-factor-score">{factor.score}%</span>
                </div>
                <div className="sb-bar" role="progressbar" aria-valuenow={factor.score} aria-valuemin={0} aria-valuemax={100} aria-label={factor.label}>
                  <i style={{ width: `${Math.max(0, Math.min(100, factor.score))}%`, background: SEGMENT_COLORS[i % SEGMENT_COLORS.length] }} />
                </div>
                <p className="bd-factor-detail">{factor.detail}</p>
                <p className="bd-factor-calc">{factor.score}% × {Math.round(factor.weight * 100)}% = <b>{factor.contribution} points</b></p>
              </li>
            ))}
          </ul>

          <p className="bd-formula">
            {factors.map(f => f.contribution).join(' + ')} = {rawTotal}
            {capped ? <> — capped at {cap}% because no estimate can guarantee an outcome, giving <b>{total}%</b></> : <> → <b>{total}%</b></>}
          </p>
        </div>
      </div>
    </div>
  );
}

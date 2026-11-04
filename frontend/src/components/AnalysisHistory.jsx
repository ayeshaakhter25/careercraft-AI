import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './AnalysisHistory.css';

const level = score => (score >= 70 ? 'ah-good' : score >= 45 ? 'ah-mid' : 'ah-low');
const clean = text => (text ? text.replace(/^#+\s*/, '').trim() : text);

export default function AnalysisHistory({ apiBase }) {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${apiBase}/api/users/recent-matches?all=true`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message);
        setItems(data);
      } catch (err) { setError(err.message || 'Could not load your analyses'); }
    })();
  }, [apiBase]);

  // Details open in a new tab so this list stays available.
  const open = id => window.open(`/analysis-history/${id}`, '_blank', 'noopener');

  return (
    <div className="ah-page">
      <div className="ah-head">
        <div>
          <h2><span className="ah-head-icon">🗂️</span>Analysis History{items ? ` (${items.length})` : ''}</h2>
          <p>Every CV-versus-job analysis you have run. Select one to see its full breakdown.</p>
        </div>
        <button className="ah-new" onClick={() => navigate('/analysis')}>+ New Analysis</button>
      </div>

      {error && <div className="ah-empty">{error}</div>}
      {!error && !items && <div className="ah-empty">Loading your analyses…</div>}
      {items && items.length === 0 && <div className="ah-empty">No analyses yet. Run your first one from the Analysis page.</div>}

      {items && items.length > 0 && (
        <ul className="ah-list">
          {items.map((item, i) => (
            <li key={item.id}>
              <button type="button" className="ah-row" onClick={() => open(item.id)}>
                <span className="ah-icon">{i + 1}</span>
                <span className="ah-info">
                  <b>{clean(item.jobTitle) && clean(item.jobTitle) !== 'Untitled Job' ? clean(item.jobTitle) : `Analysis ${items.length - i}`}</b>
                  <small>Analyzed on {new Date(item.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
                </span>
                <span className={`ah-score ${level(item.score)}`}>{item.score}%</span>
                <span className="ah-open" aria-hidden="true">↗</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

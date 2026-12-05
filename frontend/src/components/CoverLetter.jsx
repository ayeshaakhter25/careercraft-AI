import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import './CoverLetter.css';

const STYLES = [
  { key: 'technical',   label: 'Technical' },
  { key: 'achievement', label: 'Achievement' },
  { key: 'creative',    label: 'Creative' },
  { key: 'short',       label: 'Short' },
];

const openProfile = () => window.dispatchEvent(new Event('open-profile'));

export default function CoverLetter({ jdFilename, addToast, apiBase }) {
  const [activeStyle, setActiveStyle]   = useState('technical');
  const [letter, setLetter]             = useState('');
  const [loading, setLoading]           = useState(false);
  const [allowEdit, setAllowEdit]       = useState(false);
  const [searchParams]                  = useSearchParams();
  const [jobs, setJobs]                 = useState([]);
  // 'job:<id>' for a fetched job, 'jd' for the description pasted on the Analysis page
  const [target, setTarget]             = useState(searchParams.get('jobId') ? `job:${searchParams.get('jobId')}` : (jdFilename ? 'jd' : ''));
  const [generatedFor, setGeneratedFor] = useState(null);
  // The CV on the user's profile: undefined while loading, null when none has been added.
  const [cv, setCv]                     = useState(undefined);

  useEffect(() => {
    const load = () => {
      fetch(`${apiBase}/api/users/cv`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
        .then(res => (res.ok ? res.json() : { cv: null }))
        .then(data => setCv(data.cv))
        .catch(() => setCv(null));
    };
    load();
    window.addEventListener('profile-cv-changed', load);
    return () => window.removeEventListener('profile-cv-changed', load);
  }, [apiBase]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    fetch(`${apiBase}/api/jobs/relevant`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.ok ? res.json() : { jobs: [] })
      .then(data => setJobs(data.jobs || []))
      .catch(() => {});
  }, [apiBase]);

  const selectedJob = target.startsWith('job:') ? jobs.find(j => j._id === target.slice(4)) : null;

  const generate = async () => {
    if (cv === null)        { addToast('Add your CV to your profile first', 'warning'); openProfile(); return; }
    if (!target)            { addToast('Choose the job this cover letter is for', 'warning'); return; }
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res  = await fetch(`${apiBase}/api/cover/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': token ? `Bearer ${token}` : ''
        },
        body: JSON.stringify({
          ...(target.startsWith('job:') ? { jobId: target.slice(4) } : { jobFile: jdFilename }),
          style: activeStyle
        })
      });
      const data = await res.json();
      if (res.ok) {
        setLetter(data.coverLetter || '');
        setGeneratedFor(data.job);
        if (data.fallback) addToast(data.note || 'AI unavailable - a template letter was generated', 'warning');
        else addToast(`Cover letter generated for ${data.job?.title || 'this job'}`, 'success');
      } else {
        if (data.code === 'NO_CV') { setCv(null); openProfile(); }
        addToast(data.error || 'Generation failed', 'error');
      }
    } catch {
      addToast('Network error', 'error');
    } finally {
      setLoading(false);
    }
  };

  const copyText = async () => {
    if (!letter) return;
    try {
      await navigator.clipboard.writeText(letter);
      addToast('Cover letter copied to clipboard', 'success');
    } catch {
      addToast('Could not copy. Select the text and copy it manually.', 'error');
    }
  };

  const downloadDocx = () => {
    // Simple HTML to download as .doc (opens in Word)
    if (!letter) return;
    const html  = `<html><body><pre style="font-family:Calibri,sans-serif;font-size:12pt;">${letter}</pre></body></html>`;
    const blob  = new Blob([html], { type: 'application/msword' });
    const url   = URL.createObjectURL(blob);
    const a     = document.createElement('a');
    a.href = url; a.download = 'cover_letter.doc';
    document.body.appendChild(a); a.click();
    a.remove(); URL.revokeObjectURL(url);
  };

  const printPDF = () => {
    if (!letter) return;
    const win = window.open('', '_blank');
    const safe = letter.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    win.document.write(`
      <html>
        <head>
          <title>Cover Letter</title>
          <style>
            body { font-family: 'Calibri', sans-serif; font-size: 13pt; line-height: 1.7; padding: 3rem; color: #1a1a2e; }
            pre  { white-space: pre-wrap; word-break: break-word; }
          </style>
        </head>
        <body><pre>${safe}</pre></body>
      </html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 400);
  };

  return (
    <div className="cover-page">

      {/* ── CV in use (from the profile) ── */}
      <div className="card cover-card cover-cv">
        <div className="cover-cv-main">
          <span className="cover-cv-icon" aria-hidden="true">📄</span>
          <div className="cover-cv-text">
            <span className="cover-section-title">Your CV</span>
            {cv === undefined ? (
              <span className="cover-cv-name">Loading…</span>
            ) : cv ? (
              <>
                <span className="cover-cv-name" title={cv.originalName}>{cv.originalName}</span>
                <span className="cover-cv-meta">From your profile · used for every cover letter</span>
              </>
            ) : (
              <span className="cover-cv-name cover-cv-missing">No CV on your profile yet. Add one to generate cover letters.</span>
            )}
          </div>
        </div>
        <button type="button" className="btn-download-docx" onClick={openProfile}>{cv ? 'Change CV' : 'Add CV'}</button>
      </div>

      {/* ── Target job ── */}
      <div className="card cover-card">
        <h3 className="cover-section-title">Job</h3>
        <p className="cover-editor-sub">Each letter is written for one job: it uses that job's title, company and requirements, and your CV's matching experience.</p>
        <select
          className="themed-select cover-job-select"
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          aria-label="Job for this cover letter"
        >
          <option value="">Select a job…</option>
          {jdFilename && <option value="jd">Job description from my latest analysis</option>}
          {target.startsWith('job:') && !selectedJob && <option value={target}>Selected job</option>}
          {jobs.map(job => (
            <option key={job._id} value={`job:${job._id}`}>{job.title} — {job.company} ({job.matchScore}% match)</option>
          ))}
        </select>
      </div>

      {/* ── Style Selector ── */}
      <div className="card cover-card">
        <h3 className="cover-section-title">Style Selector</h3>
        <div className="style-tabs">
          {STYLES.map(s => (
            <button
              key={s.key}
              className={`style-tab ${activeStyle === s.key ? 'active' : ''}`}
              onClick={() => setActiveStyle(s.key)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── AI Editor ── */}
      <div className="card cover-card">
        <div className="cover-editor-header">
          <h3 className="cover-section-title">AI Editor</h3>
          <label className="allow-edit-label">
            <input
              type="checkbox"
              checked={allowEdit}
              onChange={(e) => setAllowEdit(e.target.checked)}
            />
            ✏️ Allow editor
          </label>
        </div>
        <p className="cover-editor-sub">
          {generatedFor ? `Letter written for ${generatedFor.title} at ${generatedFor.company}. Tick "Allow editor" to refine it.` : 'Generate a letter, then tick "Allow editor" to refine it.'}
        </p>

        {/* Generate button */}
        <button
          className="btn btn-primary cover-gen-btn"
          onClick={generate}
          disabled={loading}
        >
          {loading ? <><span className="spinner" /> Generating...</> : '✨ Generate Cover Letter'}
        </button>

        {/* Editor area */}
        <div className={`editor-wrap ${!letter ? 'editor-empty' : ''}`}>
          {!letter && !loading && (
            <div className="editor-placeholder">
              <span>🤖</span>
              <p>Your AI-generated cover letter will appear here.</p>
              <p className="editor-placeholder-sub">Click "Generate Cover Letter" above to get started.</p>
            </div>
          )}
          {(letter || loading) && (
            <textarea
              className="cover-editor-textarea"
              value={loading ? 'Generating your cover letter...' : letter}
              onChange={(e) => allowEdit && setLetter(e.target.value)}
              readOnly={!allowEdit}
              rows={18}
            />
          )}
        </div>
      </div>

      {/* ── Download Options ── */}
      <div className="card cover-card cover-downloads">
        <button
          className="btn btn-download-pdf"
          onClick={printPDF}
          disabled={!letter}
        >
          ⬇ Download PDF
        </button>
        <button
          className="btn btn-download-docx"
          onClick={downloadDocx}
          disabled={!letter}
        >
          📄 Export to .docx
        </button>
        <button
          className="btn-download-docx"
          onClick={copyText}
          disabled={!letter}
        >
          📋 Copy as Text
        </button>
      </div>

    </div>
  );
}


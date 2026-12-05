import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './RelevantJobs.css';
import JobTimeline from './JobTimeline';

const STATES = ['NEW', 'VIEWED', 'SAVED', 'APPLIED', 'REJECTED'];
const MAX_TAGS = 5;

const scoreLevel = score => (score >= 70 ? 'jb-good' : score >= 45 ? 'jb-mid' : 'jb-low');

export default function RelevantJobs({ apiBase, addToast }) {
  const navigate = useNavigate();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [preferences, setPreferences] = useState({ emailEnabled: true, minimumMatchScore: 80 });
  const load = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${apiBase}/api/jobs/relevant`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setJobs(data.jobs || []);
    } catch (error) { addToast(error.message || 'Could not load jobs', 'error'); }
    finally { setLoading(false); }
  };
  useEffect(() => {
    load();
    const token = localStorage.getItem('token');
    fetch(`${apiBase}/api/users/notification-preferences`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.ok ? res.json() : null)
      .then(data => data?.notificationPreferences && setPreferences(data.notificationPreferences))
      .catch(() => {});
  }, []);
  const savePreferences = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${apiBase}/api/users/notification-preferences`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ ...preferences, minimumMatchScore: Number(preferences.minimumMatchScore) }) });
    if (res.ok) addToast('Email alert settings saved', 'success');
    else addToast('Could not save email alert settings', 'error');
  };
  const updateState = async (jobId, state) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${apiBase}/api/jobs/${jobId}/history`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ state }) });
    if (res.ok) setJobs(items => items.map(job => job._id === jobId ? { ...job, state } : job));
  };

  if (loading) return <div className="jobs-page"><div className="jb-loading"><span className="spinner spinner-dark" style={{ width: 32, height: 32, borderWidth: 3 }} /><p>Loading your matched jobs…</p></div></div>;

  return <div className="jobs-page">
    <div className="jobs-head">
      <div>
        <h2><span className="jobs-head-icon">💼</span>Relevant Jobs ({jobs.length})</h2>
        <p>Jobs matched to your CV skills, with posting and closing dates.</p>
      </div>
      <button className="jb-btn jb-btn-navy" onClick={load}>Refresh</button>
    </div>

    <div className="jb-alerts">
      <h3 className="jb-alerts-title"><span className="jb-alerts-icon">🔔</span>Email Job Alerts</h3>
      <div className="jb-alerts-controls">
        <label className="jb-check"><input type="checkbox" checked={preferences.emailEnabled} onChange={event => setPreferences({ ...preferences, emailEnabled: event.target.checked })} /> Email me about new high-match jobs</label>
        <label className="jb-score-field">Minimum match
          <input type="number" min="0" max="100" value={preferences.minimumMatchScore} onChange={event => setPreferences({ ...preferences, minimumMatchScore: event.target.value })} />%
        </label>
        <button className="jb-btn jb-btn-navy" onClick={savePreferences}>Save settings</button>
      </div>
    </div>

    {!jobs.length ? <div className="jb-empty"><p>Jobs will appear here after the next scheduled fetch. Upload a CV with skills first.</p></div> : <div className="jb-grid">{jobs.map(job => {
      const skills = job.matchingSkills || [];
      return <article className="jb-card" key={job._id}>
        <div className="jb-card-top">
          <h4 className="jb-title" title={job.title}>{job.title}</h4>
          <span className={`jb-state jb-state-${job.state}`}>{job.state}</span>
        </div>
        <div className="jb-meta"><span className="jb-company">{job.company}</span><span>{job.location}</span></div>
        <JobTimeline postedAt={job.postedAt} closingDate={job.closingDate} />
        <p className="jb-snippet">{job.description?.slice(0, 220) || 'No description available'}</p>

        <div className="jb-match">
          <span className={`jb-match-score ${scoreLevel(job.matchScore)}`}>{job.matchScore}%</span>
          <span className="jb-match-label">match</span>
          <div className="jb-match-bar" aria-hidden="true"><i className={scoreLevel(job.matchScore)} style={{ width: `${Math.min(100, job.matchScore)}%` }} /></div>
        </div>
        <div className="jb-tags">
          {skills.slice(0, MAX_TAGS).map(skill => <span className="tag tag-green" key={skill}>{skill}</span>)}
          {skills.length > MAX_TAGS && <span className="tag">+{skills.length - MAX_TAGS}</span>}
        </div>

        <div className="jb-actions">
          <a className="jb-btn jb-btn-gold" href={job.jobUrl || `https://www.google.com/search?q=${encodeURIComponent(`${job.title} ${job.company} jobs`)}`} target="_blank" rel="noopener noreferrer" onClick={() => job.state === 'NEW' && updateState(job._id, 'VIEWED')}>View job</a>
          <select className="themed-select jb-select" value={job.state} onChange={event => updateState(job._id, event.target.value)} aria-label="Job status">{STATES.map(state => <option key={state}>{state}</option>)}</select>
        </div>
        <button className="jb-btn jb-btn-outline jb-btn-block jb-cover" onClick={() => navigate(`/cover?jobId=${job._id}`)}>✨ Cover letter for this job</button>
      </article>;
    })}</div>}
  </div>;
}

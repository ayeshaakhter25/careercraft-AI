import React, { useEffect, useRef, useState } from 'react';
import './ProfileDrawer.css';
import { initialsOf } from '../utils/initials';

const AVATAR_SIZE = 256;

// Fields shown in the drawer, in order. `type` drives the input in edit mode.
const FIELDS = [
  { key: 'name', label: 'Full name', type: 'text', required: true, max: 100 },
  { key: 'phone', label: 'Phone', type: 'tel', max: 30, placeholder: '+92 300 1234567' },
  { key: 'linkedin', label: 'LinkedIn', type: 'url', max: 200, placeholder: 'linkedin.com/in/your-name' },
  { key: 'bio', label: 'About me', type: 'textarea', max: 500, placeholder: 'A short summary of your background and goals' },
];

// Crops to a centred square and shrinks the photo so it stays a small upload.
function resizeImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = AVATAR_SIZE;
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image.')); };
    image.src = url;
  });
}

const display = value => (value === null || value === undefined || value === '' ? null : String(value));

export default function ProfileDrawer({ apiBase, profile, onProfileChange, onLogout, onClose, addToast }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const headers = { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' };

  useEffect(() => {
    const onKey = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The CV kept on the profile: undefined while loading, null when there is none.
  const cvRef = useRef(null);
  const [cv, setCv] = useState(undefined);
  const [cvBusy, setCvBusy] = useState(false);

  useEffect(() => {
    fetch(`${apiBase}/api/users/cv`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(res => (res.ok ? res.json() : { cv: null }))
      .then(data => setCv(data.cv))
      .catch(() => setCv(null));
  }, [apiBase]);

  const chooseCv = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!/.(pdf|docx)$/i.test(file.name)) { addToast?.('Please choose a PDF or DOCX file.', 'warning'); return; }
    if (file.size > 10 * 1024 * 1024) { addToast?.('That file is over 10 MB.', 'warning'); return; }
    setCvBusy(true);
    try {
      const body = new FormData();
      body.append('cv', file);
      const res = await fetch(`${apiBase}/api/users/cv`, { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }, body });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) throw new Error('The server does not support CV uploads here yet. Restart the backend and try again.');
      if (!res.ok) throw new Error(data.message || data.error || `Upload failed (${res.status})`);
      setCv(data.cv);
      window.dispatchEvent(new Event('profile-cv-changed')); // lets open pages refresh the CV they show
      addToast?.(data.message || 'CV updated', 'success');
    } catch (error) {
      addToast?.(error.message || 'Could not upload your CV', 'error');
    } finally { setCvBusy(false); }
  };

  const choosePhoto = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { addToast?.('Please choose a JPG, PNG or WebP image.', 'warning'); return; }
    setBusy(true);
    try {
      const avatar = await resizeImage(file);
      const res = await fetch(`${apiBase}/api/users/avatar`, { method: 'PUT', headers, body: JSON.stringify({ avatar }) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) throw new Error('The server does not support profile photos yet. Restart the backend and try again.');
      if (res.status === 413) throw new Error('That photo is too large. Try a smaller image.');
      if (!res.ok) throw new Error(data.message || data.error || `Upload failed (${res.status})`);
      onProfileChange({ ...profile, avatar: data.avatar });
      addToast?.('Profile photo updated', 'success');
    } catch (error) {
      addToast?.(error.message || 'Could not update your photo', 'error');
    } finally { setBusy(false); }
  };

  const removePhoto = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/users/avatar`, { method: 'DELETE', headers });
      if (!res.ok) throw new Error();
      onProfileChange({ ...profile, avatar: '' });
      addToast?.('Profile photo removed', 'info');
    } catch { addToast?.('Could not remove your photo', 'error'); }
    finally { setBusy(false); }
  };

  const startEdit = () => {
    setForm(Object.fromEntries(FIELDS.map(field => [field.key, profile[field.key] ?? ''])));
    setEditing(true);
  };

  const saveProfile = async event => {
    event.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/users/profile`, { method: 'PUT', headers, body: JSON.stringify(form) });
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) throw new Error('The server does not support profile details yet. Restart the backend and try again.');
      if (!res.ok) throw new Error(data.message || data.error || `Could not save (${res.status})`);
      onProfileChange({ ...profile, ...data });
      // Keep the stored session in step so the name shows correctly after a reload.
      try { localStorage.setItem('user', JSON.stringify({ ...JSON.parse(localStorage.getItem('user') || '{}'), name: data.name })); } catch { /* ignore */ }
      setEditing(false);
      addToast?.('Profile saved', 'success');
    } catch (error) {
      addToast?.(error.message || 'Could not save your profile', 'error');
    } finally { setBusy(false); }
  };

  const joined = profile.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : null;

  return (
    <div className="pd-overlay" onClick={onClose}>
      <aside className="pd-drawer" role="dialog" aria-modal="true" aria-label="Your profile" onClick={event => event.stopPropagation()}>
        <div className="pd-header">
          <h3>My Profile</h3>
          <button type="button" className="pd-close" onClick={onClose} aria-label="Close profile">×</button>
        </div>

        <div className="pd-body">
          <div className="pd-avatar-wrap">
            <div className="pd-avatar">
              {profile.avatar ? <img src={profile.avatar} alt={`${profile.name}'s profile`} /> : <span>{initialsOf(profile.name)}</span>}
            </div>
            <div className="pd-photo-actions">
              <button type="button" className="pd-link" onClick={() => fileRef.current.click()} disabled={busy}>{profile.avatar ? 'Change photo' : 'Add photo'}</button>
              {profile.avatar && <button type="button" className="pd-link pd-link-muted" onClick={removePhoto} disabled={busy}>Remove</button>}
            </div>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={choosePhoto} />
          </div>

          <section className="pd-cv" aria-label="My CV">
            <div className="pd-cv-title">My CV</div>
            {cv === undefined ? (
              <p className="pd-cv-note">Loading…</p>
            ) : cv ? (
              <div className="pd-cv-card">
                <span className="pd-cv-icon" aria-hidden="true">📄</span>
                <div className="pd-cv-info">
                  <b title={cv.originalName}>{cv.originalName}</b>
                  <small>Added {new Date(cv.uploadedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} · {cv.skillsCount} skills found</small>
                </div>
              </div>
            ) : (
              <p className="pd-cv-note">No CV added yet. Add one to generate cover letters.</p>
            )}
            <button type="button" className="pd-secondary pd-block" onClick={() => cvRef.current.click()} disabled={cvBusy}>
              {cvBusy ? 'Uploading…' : cv ? 'Replace CV' : 'Upload CV'}
            </button>
            <small className="pd-cv-note">Used for every cover letter you generate. PDF or DOCX, up to 10 MB.</small>
            <input ref={cvRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={chooseCv} />
          </section>

          {editing ? (
            <form className="pd-form" id="pd-profile-form" onSubmit={saveProfile}>
              {FIELDS.map(field => (
                <React.Fragment key={field.key}>
                <label className="pd-field">
                  <span>{field.label}{field.required && ' *'}</span>
                  {field.type === 'textarea' ? (
                    <textarea rows={4} maxLength={field.max} placeholder={field.placeholder} value={form[field.key] ?? ''} onChange={e => setForm({ ...form, [field.key]: e.target.value })} />
                  ) : (
                    <input type={field.type} required={field.required} min={field.min} max={field.type === 'number' ? field.max : undefined} maxLength={field.type === 'number' ? undefined : field.max} placeholder={field.placeholder} value={form[field.key] ?? ''} onChange={e => setForm({ ...form, [field.key]: e.target.value })} />
                  )}
                </label>
                {field.key === 'name' && <div className="pd-field"><span>Email</span><p className="pd-readonly">{profile.email}</p></div>}
                </React.Fragment>
              ))}
            </form>
          ) : (
            <dl className="pd-details">
              {FIELDS.map(field => {
                const value = display(profile[field.key]);
                return (
                  <React.Fragment key={field.key}>
                  <div>
                    <dt>{field.label}</dt>
                    <dd className={value ? '' : 'pd-empty'}>
                      {value
                        ? (field.key === 'linkedin' ? <a href={value} target="_blank" rel="noopener noreferrer">{value.replace(/^https?:\/\/(www\.)?/, '')}</a> : value)
                        : 'Not added'}
                    </dd>
                  </div>
                  {field.key === 'name' && <div><dt>Email</dt><dd>{profile.email}</dd></div>}
                  </React.Fragment>
                );
              })}
              {joined && <div><dt>Member since</dt><dd>{joined}</dd></div>}
            </dl>
          )}
        </div>

        <div className="pd-footer">
          {editing ? (
            <div className="pd-edit-actions">
              <button type="button" className="pd-secondary" onClick={() => setEditing(false)} disabled={busy}>Cancel</button>
              <button type="submit" form="pd-profile-form" className="pd-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
            </div>
          ) : (
            <button type="button" className="pd-primary pd-block" onClick={startEdit}>Edit profile</button>
          )}
          <button type="button" className="pd-logout" onClick={onLogout}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
            Log out
          </button>
        </div>
      </aside>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import './Login.css';
import AuthIllustration from './AuthIllustration';

const apiBase = import.meta.env.VITE_API_URL || "http://localhost:5000";
const RESEND_SECONDS = 60;

const HEADINGS = {
  forgot: { title: 'Forgot your password?', subtitle: "Enter your email and we'll send you a 6-digit code." },
  reset:  { title: 'Reset your password', subtitle: 'Enter the code from your email and choose a new password.' },
};

const ICONS = {
  user:   <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></>,
  mail:   <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  lock:   <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  shield: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
};

function Field({ id, label, icon, error, type, ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className="auth-field">
      <label htmlFor={id} className="auth-sr">{label}</label>
      <div className={`auth-input-wrap ${error ? 'has-error' : ''}`}>
        <span className="auth-input-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{ICONS[icon]}</svg>
        </span>
        <input id={id} name={id} type={isPassword && visible ? 'text' : type} className={`auth-input ${isPassword ? 'has-eye' : ''}`} aria-label={label} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} {...inputProps} />
        {isPassword && (
          <button type="button" className="auth-eye" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Hide password' : 'Show password'} aria-pressed={visible} tabIndex={0}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {visible
                ? <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" /><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></>
                : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>}
            </svg>
          </button>
        )}
      </div>
      {error && <div id={`${id}-error`} className="auth-error" role="alert">{error}</div>}
    </div>
  );
}

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('login'); // login | signup | forgot | reset
  const [formData, setFormData] = useState({ name: '', email: '', password: '', confirmPassword: '', otp: '' });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'success' | 'error', text }
  const [errors, setErrors] = useState({});
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const switchMode = (next) => {
    setMode(next);
    setErrors({});
    setMessage(null);
    setFormData(data => ({ name: '', email: data.email, password: '', confirmPassword: '', otp: '' }));
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Email is invalid';

    if (mode === 'signup' && !formData.name.trim()) newErrors.name = 'Full name is required';

    if (mode === 'login' || mode === 'signup' || mode === 'reset') {
      if (!formData.password) newErrors.password = mode === 'reset' ? 'New password is required' : 'Password is required';
      else if (formData.password.length < 6) newErrors.password = 'Password must be at least 6 characters';
    }

    if (mode === 'signup' || mode === 'reset') {
      if (!formData.confirmPassword) newErrors.confirmPassword = 'Please confirm your password';
      else if (formData.password && formData.confirmPassword !== formData.password) newErrors.confirmPassword = 'Passwords do not match';
    }

    if (mode === 'reset' && !/^\d{6}$/.test(formData.otp.trim())) newErrors.otp = 'Enter the 6-digit code';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: name === 'otp' ? value.replace(/\D/g, '').slice(0, 6) : value });
    if (errors[name]) setErrors({ ...errors, [name]: '' });
  };

  const post = async (endpoint, body) => {
    const res = await fetch(`${apiBase}/api/users/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && !data.message) {
      data.message = res.status === 404
        ? 'The server does not support this yet. Restart the backend and try again.'
        : (data.error || `Something went wrong (error ${res.status}). Please try again.`);
    }
    return { ok: res.ok, data };
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setLoading(true);
    setMessage(null);

    try {
      if (mode === 'forgot') {
        const { ok, data } = await post('forgot-password', { email: formData.email.trim() });
        if (!ok) { setMessage({ type: 'error', text: data.message || 'Could not send the code' }); return; }
        setMode('reset');
        setCooldown(RESEND_SECONDS);
        setFormData(d => ({ ...d, password: '', confirmPassword: '', otp: '' }));
        setMessage({ type: 'success', text: data.message });
        return;
      }

      if (mode === 'reset') {
        const { ok, data } = await post('reset-password', { email: formData.email.trim(), otp: formData.otp.trim(), newPassword: formData.password });
        if (!ok) { setMessage({ type: 'error', text: data.message || 'Could not reset your password' }); return; }
        switchMode('login');
        setMessage({ type: 'success', text: data.message });
        return;
      }

      const isLogin = mode === 'login';
      const body = isLogin
        ? { email: formData.email, password: formData.password }
        : { name: formData.name, email: formData.email, password: formData.password };
      const { ok, data } = await post(isLogin ? 'login' : 'register', body);
      if (ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        onLogin(data);
      } else {
        setMessage({ type: 'error', text: data.message || 'Error occurred' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please check your connection.' });
    } finally {
      setLoading(false);
    }
  };

  const resendCode = async () => {
    if (cooldown > 0 || loading) return;
    setLoading(true);
    setMessage(null);
    try {
      const { ok, data } = await post('forgot-password', { email: formData.email.trim() });
      setMessage(ok ? { type: 'success', text: 'A new code has been sent if the account exists.' } : { type: 'error', text: data.message || 'Could not resend the code' });
      if (ok) setCooldown(RESEND_SECONDS);
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please check your connection.' });
    } finally {
      setLoading(false);
    }
  };

  const submitLabel = { login: 'Login', signup: 'Create account', forgot: 'Send code', reset: 'Reset password' }[mode];
  const busyLabel = { login: 'Signing in…', signup: 'Creating…', forgot: 'Sending…', reset: 'Resetting…' }[mode];
  const tabbed = mode === 'login' || mode === 'signup';

  return (
    <div className="auth-page">
      <div className="auth-card">

        {/* ── Left: form ── */}
        <div className="auth-main">
          <div className="auth-top">
            <Link to="/" className="auth-brand"><span className="auth-logo">C</span>Career Craft</Link>
            <Link to="/" className="auth-home">Home</Link>
          </div>

          <div className="auth-form-area">
            {tabbed ? (
              <div className="auth-tabs" role="tablist">
                <button type="button" role="tab" aria-selected={mode === 'login'} className={`auth-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => switchMode('login')} disabled={loading}>Login</button>
                <button type="button" role="tab" aria-selected={mode === 'signup'} className={`auth-tab ${mode === 'signup' ? 'active' : ''}`} onClick={() => switchMode('signup')} disabled={loading}>Sign up</button>
              </div>
            ) : (
              <div className="auth-heading">
                <h1>{HEADINGS[mode].title}</h1>
                <p>{HEADINGS[mode].subtitle}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form" noValidate>
              {mode === 'signup' && (
                <Field id="name" label="Full name" icon="user" type="text" placeholder="Full name" autoComplete="name" value={formData.name} onChange={handleChange} error={errors.name} required />
              )}

              <Field id="email" label="Email address" icon="mail" type="email" placeholder="Email address" autoComplete="email" value={formData.email} onChange={handleChange} error={errors.email} required readOnly={mode === 'reset'} />

              {mode === 'reset' && (
                <Field id="otp" label="6-digit code" icon="shield" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" maxLength={6} value={formData.otp} onChange={handleChange} error={errors.otp} required />
              )}

              {mode !== 'forgot' && (
                <Field id="password" label={mode === 'reset' ? 'New password' : 'Password'} icon="lock" type="password" placeholder={mode === 'reset' ? 'New password' : 'Password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={formData.password} onChange={handleChange} error={errors.password} required />
              )}

              {(mode === 'signup' || mode === 'reset') && (
                <Field id="confirmPassword" label="Confirm password" icon="lock" type="password" placeholder="Confirm password" autoComplete="new-password" value={formData.confirmPassword} onChange={handleChange} error={errors.confirmPassword} required />
              )}

              {message && (
                <div className={`auth-message ${message.type}`} role="alert">{message.text}</div>
              )}

              <div className="auth-actions">
                <div className="auth-links">
                  {mode === 'login' && <button type="button" className="auth-link" onClick={() => switchMode('forgot')} disabled={loading}>Forgot your password?</button>}
                  {mode === 'forgot' && <button type="button" className="auth-link" onClick={() => switchMode('login')} disabled={loading}>Back to login</button>}
                  {mode === 'reset' && (
                    <>
                      <button type="button" className="auth-link" onClick={resendCode} disabled={loading || cooldown > 0}>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}</button>
                      <button type="button" className="auth-link auth-link-muted" onClick={() => switchMode('login')} disabled={loading}>Back to login</button>
                    </>
                  )}
                </div>
                <button type="submit" disabled={loading} className="auth-submit">
                  {loading ? (<><span className="auth-spinner" aria-hidden="true" />{busyLabel}</>) : submitLabel}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ── Right: illustration ── */}
        <aside className="auth-art" aria-hidden="true">
          <span className="auth-ring auth-ring-1" />
          <span className="auth-ring auth-ring-2" />
          <div className="auth-art-inner">
            <AuthIllustration />
            <h2>Land the job that fits you</h2>
            <p>Match your CV to any role, close skill gaps and apply with a tailored cover letter.</p>
          </div>
        </aside>

      </div>
    </div>
  );
}

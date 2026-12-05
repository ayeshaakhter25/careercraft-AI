import React from 'react';
import { Link } from 'react-router-dom';
import './Landing.css';
import AuthIllustration from './AuthIllustration';

const FEATURES = [
  { icon: '🎯', title: 'CV Match Score', text: 'See how well your CV fits any job, broken down by skills, experience and education.' },
  { icon: '✉️', title: 'Tailored Cover Letters', text: 'A fresh cover letter for every job, written around that job\'s own requirements.' },
  { icon: '🔔', title: 'Job Alerts', text: 'Get emailed when a new job matches your CV, with its posting and closing dates.' },
  { icon: '🧭', title: 'Skill Roadmap', text: 'Turn your skill gaps into a weekly learning plan and track your progress.' },
  { icon: '📈', title: 'Career Insights', text: 'Understand your interview probability and overall progress, factor by factor.' },
  { icon: '📚', title: 'Learning Resources', text: 'Curated tutorials, projects and courses for every skill you need to build.' },
];

const STEPS = [
  { icon: '📄', title: 'Upload your CV', text: 'Add your CV in PDF or DOCX format to get started.' },
  { icon: '📋', title: 'Paste a job description', text: 'Paste any job and let AI pick out what it requires.' },
  { icon: '🤖', title: 'Get your analysis', text: 'Receive a match score, skill gaps and a tailored cover letter.' },
];

export default function Landing() {
  return (
    <div className="landing">

      {/* ── Top Nav ── */}
      <nav className="landing-nav">
        <div className="lnav-inner">
          <span className="lnav-logo">
            <span className="lnav-logo-icon">C</span>
            Career Craft
          </span>
          <div className="lnav-links">
            <a href="#features">Features</a>
            <a href="#steps">How it works</a>
          </div>
          <div className="lnav-auth">
            <Link to="/login" className="lnav-login">Login</Link>
            <Link to="/login" className="lnav-signup">Sign up</Link>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <header className="hero-section">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-chip">AI career co-pilot</span>
            <h1 className="hero-title">Land the job that <em>fits you</em></h1>
            <p className="hero-sub">
              Match your CV to any role, close your skill gaps and apply with a cover letter
              written for each job. Everything you need for your search, in one place.
            </p>
            <div className="hero-actions">
              <Link to="/login" className="hero-cta">Get started</Link>
              <a href="#features" className="hero-secondary">See features</a>
            </div>
            <ul className="hero-points">
              <li>Free to start</li>
              <li>PDF and DOCX CVs</li>
              <li>Alerts by email</li>
            </ul>
          </div>

          <div className="hero-art" aria-hidden="true">
            <span className="auth-ring auth-ring-1" />
            <span className="auth-ring auth-ring-2" />
            <AuthIllustration />
          </div>
        </div>
      </header>

      {/* ── Features ── */}
      <section className="features-section" id="features">
        <div className="section-inner">
          <h2 className="section-heading">Everything for your job search</h2>
          <p className="section-sub">From the first match score to the final application.</p>
          <div className="features-grid">
            {FEATURES.map(feature => (
              <div className="feature-card" key={feature.title}>
                <div className="feature-icon">{feature.icon}</div>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Steps ── */}
      <section className="steps-section" id="steps">
        <div className="section-inner">
          <h2 className="section-heading">Three simple steps</h2>
          <p className="section-sub">No setup and no guesswork.</p>
          <div className="steps-grid">
            {STEPS.map((step, index) => (
              <div className="step-card" key={step.title}>
                <div className="step-num">{index + 1}</div>
                <div className="step-icon">{step.icon}</div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Closing call to action ── */}
      <section className="cta-section">
        <div className="cta-card">
          <span className="auth-ring auth-ring-1" />
          <h2>Ready to find your next role?</h2>
          <p>Create your free account and run your first analysis in minutes.</p>
          <Link to="/login" className="hero-cta">Get started</Link>
        </div>
      </section>

      <footer className="landing-footer">© {new Date().getFullYear()} Career Craft. Built to help you get hired.</footer>
    </div>
  );
}

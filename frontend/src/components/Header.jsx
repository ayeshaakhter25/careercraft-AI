import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useNavigate } from 'react-router-dom';
import './Header.css';
import ProfileDrawer from './ProfileDrawer';
import { initialsOf } from '../utils/initials';

export default function Header({ user, onLogout, apiBase, addToast }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [profile, setProfile] = useState({ name: user?.name || 'User', email: user?.email || '', avatar: '' });

  // Other pages (e.g. Cover Letter) can ask for the profile drawer to open.
  useEffect(() => {
    const open = () => setDrawerOpen(true);
    window.addEventListener('open-profile', open);
    return () => window.removeEventListener('open-profile', open);
  }, []);

  // The stored session only has name and email; the picture and join date come from the server.
  useEffect(() => {
    if (!apiBase) return;
    fetch(`${apiBase}/api/users/me`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
      .then(res => res.ok ? res.json() : null)
      .then(data => data && setProfile(data))
      .catch(() => {});
  }, [apiBase]);
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    onLogout();
    navigate('/');
  };

  return (
    <header className="app-header">
      <div className="hdr-inner">

        {/* Brand */}
        <NavLink to="/" className="hdr-brand">
          <span className="hdr-logo-box">C</span>
          Career Craft
        </NavLink>

        {/* Nav Links */}
        <nav className={`hdr-nav ${menuOpen ? 'open' : ''}`}>
          <NavLink to="/"        end className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>Dashboard</NavLink>
          <NavLink to="/analysis"    className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>Analysis</NavLink>
          <NavLink to="/jobs"        className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>Jobs</NavLink>
          <NavLink to="/roadmap"     className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>Roadmap</NavLink>
          <NavLink to="/resources"   className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>Resources</NavLink>
          <NavLink to="/cover"       className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>Cover Letter</NavLink>
          {/* <NavLink to="/cv-health"   className={({ isActive }) => `hdr-link ${isActive ? 'active' : ''}`} onClick={() => setMenuOpen(false)}>CV Health</NavLink> */}
        </nav>

        {/* Right actions */}
        <div className="hdr-right">
          <button className="hdr-profile" onClick={() => setDrawerOpen(true)} aria-label="Open your profile">
            <span className="hdr-avatar">
              {profile.avatar ? <img src={profile.avatar} alt="" /> : initialsOf(profile.name)}
            </span>
            <span className="hdr-user">{profile.name}</span>
          </button>
          {/* Hamburger */}
          <button className="hdr-burger" onClick={() => setMenuOpen(p => !p)} aria-label="Menu">
            {menuOpen ? '✕' : '☰'}
          </button>
        </div>

      </div>
      {/* Portalled to <body>: the header's blur effect would otherwise trap a fixed-position drawer inside it. */}
      {drawerOpen && createPortal(
        <ProfileDrawer
          apiBase={apiBase}
          profile={profile}
          onProfileChange={setProfile}
          onLogout={handleLogout}
          onClose={() => setDrawerOpen(false)}
          addToast={addToast}
        />,
        document.body
      )}
    </header>
  );
}



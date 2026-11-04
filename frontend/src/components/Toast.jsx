import React, { useEffect, useState } from 'react';
import './Toast.css';

const META = {
  success: { title: 'Success', path: 'M20 6L9 17l-5-5' },
  error:   { title: 'Something went wrong', path: 'M18 6L6 18M6 6l12 12' },
  warning: { title: 'Please note', path: 'M12 9v4M12 17h.01' },
  info:    { title: 'Notice', path: 'M12 11v5M12 8h.01' },
};

const Toast = ({ message, type = 'info', duration = 5000, onClose }) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (visible) {
      const timer = setTimeout(() => {
        setVisible(false);
        if (onClose) onClose();
      }, duration);

      return () => clearTimeout(timer);
    }
  }, [visible, duration, onClose]);

  if (!visible) return null;

  const meta = META[type] || META.info;

  return (
    <div className={`toast toast--${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <span className="toast-icon" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d={meta.path} /></svg>
      </span>
      <div className="toast-content">
        <div className="toast-title">{meta.title}</div>
        <div className="toast-message">{message}</div>
      </div>
      <button
        className="toast-close"
        onClick={() => { setVisible(false); if (onClose) onClose(); }}
        aria-label="Dismiss notification"
      >
        ×
      </button>
      <span className="toast-timer" style={{ animationDuration: `${duration}ms` }} />
    </div>
  );
};

export default Toast;

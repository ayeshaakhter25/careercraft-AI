import React from 'react';
import './Breakdown.css';

const DAY = 86400000;
const fmt = (date, timeZone) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });

// Closing dates are stored as UTC end-of-day, so day maths for them is done in UTC.
const utcDay = date => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
const localDay = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

/**
 * Posted → today → closing visual for one job. The bar fills as the application
 * window is used up, and its colour reflects how urgent the deadline is.
 */
export default function JobTimeline({ postedAt, closingDate }) {
  const now = new Date();
  const posted = postedAt ? new Date(postedAt) : null;
  const closing = closingDate ? new Date(closingDate) : null;
  const today = localDay(now);

  const postedDay = posted ? localDay(posted) : null;
  const daysAgo = posted ? Math.max(0, Math.round((today - postedDay) / DAY)) : null;

  if (!closing) {
    return (
      <div className="jt jt-none">
        <div className="jt-dates">
          <span><small>Posted</small>{posted ? `${fmt(posted)} (${daysAgo === 0 ? 'today' : `${daysAgo}d ago`})` : 'Not provided'}</span>
          <span className="jt-right"><small>Closes</small>Not listed</span>
        </div>
      </div>
    );
  }

  const closeDay = utcDay(closing);
  const daysLeft = Math.round((closeDay - today) / DAY);
  const startDay = postedDay ?? Math.min(today, closeDay - 30 * DAY);
  const span = Math.max(DAY, closeDay - startDay);
  const progress = Math.max(0, Math.min(100, ((today - startDay) / span) * 100));
  const state = daysLeft < 0 ? 'closed' : daysLeft <= 3 ? 'urgent' : daysLeft <= 14 ? 'soon' : 'open';
  const label = daysLeft < 0 ? `Closed ${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`
    : daysLeft === 0 ? 'Closes today'
    : `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;

  return (
    <div className={`jt jt-${state}`}>
      <div className="jt-dates">
        <span><small>Posted</small>{posted ? fmt(posted) : 'Not provided'}</span>
        <span className="jt-label">{label}</span>
        <span className="jt-right"><small>Closes</small>{fmt(closing, 'UTC')}</span>
      </div>
      <div className="jt-track" role="img" aria-label={`${label}. Posted ${posted ? fmt(posted) : 'date unknown'}, closes ${fmt(closing, 'UTC')}.`}>
        <i className="jt-fill" style={{ width: `${progress}%` }} />
        {state !== 'closed' && <b className="jt-today" style={{ left: `${progress}%` }} title="Today" />}
      </div>
    </div>
  );
}

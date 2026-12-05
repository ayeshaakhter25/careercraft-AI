/**
 * HTML email templates.
 * Email clients ignore external CSS and most modern layout, so these use nested
 * tables with inline styles only. A plain-text version is always returned too.
 */

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const FONT = "'Segoe UI', Helvetica, Arial, sans-serif";

// Shared outer layout: navy header with the logo, white body, quiet footer.
const layout = ({ preheader, body }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>Career Craft</title>
</head>
<body style="margin:0;padding:0;background-color:#f5f6fa;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f5f6fa;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f6fa;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e8edf6;">
          <tr>
            <td style="background-color:#0d1f3c;background-image:linear-gradient(135deg,#0d1f3c 0%,#1a3a6b 100%);padding:26px 32px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;background-color:#C9A84C;border-radius:9px;color:#ffffff;font-family:${FONT};font-size:18px;font-weight:800;">C</td>
                  <td style="padding-left:12px;font-family:${FONT};font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.2px;">Career Craft</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr><td style="height:4px;line-height:4px;font-size:0;background-color:#C9A84C;">&nbsp;</td></tr>
          <tr>
            <td style="padding:36px 32px 12px 32px;font-family:${FONT};color:#0d1f3c;">
${body}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 32px 32px 32px;font-family:${FONT};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr><td style="border-top:1px solid #e8edf6;padding-top:20px;font-size:12px;line-height:18px;color:#7a90b0;">
                  This is an automated message from Career Craft. Please do not reply to this email.
                </td></tr>
              </table>
            </td>
          </tr>
        </table>
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px;">
          <tr><td align="center" style="padding:18px 8px 0 8px;font-family:${FONT};font-size:12px;color:#94a3b8;">&copy; ${new Date().getFullYear()} Career Craft</td></tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

/** Password reset one-time code email. */
function passwordResetEmail({ name, otp, ttlMinutes }) {
  const firstName = escapeHtml(String(name || '').trim().split(/\s+/)[0] || 'there');

  const body = `
              <h1 style="margin:0 0 8px 0;font-size:24px;line-height:30px;font-weight:800;color:#0d1f3c;">Reset your password</h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:#3d5275;">Hi ${firstName}, use the code below to choose a new password for your Career Craft account.</p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" style="background-color:#f8fafd;border:2px solid #C9A84C;border-radius:14px;padding:24px 16px;">
                    <div style="font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#7a90b0;margin-bottom:10px;">Your verification code</div>
                    <div style="font-family:'Courier New',Consolas,monospace;font-size:38px;line-height:44px;font-weight:700;letter-spacing:10px;color:#0d1f3c;padding-left:10px;">${escapeHtml(otp)}</div>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 6px 0;font-size:14px;line-height:22px;color:#3d5275;">This code expires in <strong style="color:#0d1f3c;">${ttlMinutes} minutes</strong> and can only be used once.</p>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:22px;color:#3d5275;">Enter it on the reset page together with your new password.</p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px 0;">
                <tr>
                  <td style="background-color:#fdf8ec;border-left:4px solid #C9A84C;border-radius:8px;padding:14px 16px;font-size:13px;line-height:20px;color:#6b5420;">
                    <strong>Didn't ask for this?</strong> You can safely ignore this email. Your password will not change, and nobody can reset it without this code.
                  </td>
                </tr>
              </table>`;

  const text = [
    `Hi ${String(name || '').trim().split(/\s+/)[0] || 'there'},`,
    '',
    'Use this code to choose a new password for your Career Craft account:',
    '',
    `    ${otp}`,
    '',
    `It expires in ${ttlMinutes} minutes and can only be used once.`,
    '',
    "Didn't ask for this? You can safely ignore this email. Your password will not change.",
    '',
    '- Career Craft',
  ].join('\n');

  return {
    subject: `${otp} is your Career Craft verification code`,
    html: layout({ preheader: `Your verification code is ${otp}. It expires in ${ttlMinutes} minutes.`, body }),
    text,
  };
}

const DAY = 86400000;
const SAFE_URL = /^https?:\/\//i;
const fmtDate = (date, timeZone) => new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone });

const chips = (items, background, color) => items.map(item =>
  `<span style="display:inline-block;margin:0 6px 8px 0;padding:5px 12px;border-radius:999px;background-color:${background};color:${color};font-family:${FONT};font-size:12px;line-height:16px;font-weight:600;">${escapeHtml(item)}</span>`
).join('');

const label = text => `<div style="font-family:${FONT};font-size:11px;line-height:14px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#7a90b0;margin-bottom:6px;">${text}</div>`;

/**
 * New high-match job alert.
 * @param {{name: string, job: object, match: {matchScore: number, matchingSkills: string[], missingSkills: string[]}, closingDate?: Date}} input
 */
function jobAlertEmail({ name, job, match, closingDate }) {
  const firstName = escapeHtml(String(name || '').trim().split(/\s+/)[0] || 'there');
  const score = Math.round(match.matchScore);
  const tone = score >= 70 ? { bg: '#dcfce7', fg: '#15803d' } : score >= 45 ? { bg: '#fef3c7', fg: '#b45309' } : { bg: '#fee2e2', fg: '#b91c1c' };
  const url = SAFE_URL.test(job.jobUrl || '') ? job.jobUrl : `https://www.google.com/search?q=${encodeURIComponent(`${job.title} ${job.company} jobs`)}`;
  const matching = (match.matchingSkills || []).slice(0, 12);
  const missing = (match.missingSkills || []).slice(0, 8);

  const posted = job.postedAt ? fmtDate(job.postedAt) : 'Not specified';
  let closing = 'Not specified';
  let closingNote = '';
  if (closingDate) {
    closing = fmtDate(closingDate, 'UTC');
    const now = new Date();
    const closeDay = Date.UTC(new Date(closingDate).getUTCFullYear(), new Date(closingDate).getUTCMonth(), new Date(closingDate).getUTCDate());
    const daysLeft = Math.round((closeDay - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / DAY);
    if (daysLeft < 0) closingNote = 'Closed';
    else if (daysLeft === 0) closingNote = 'Closes today';
    else closingNote = `${daysLeft} day${daysLeft === 1 ? '' : 's'} left`;
  }
  const urgent = closingNote && /today|^[1-3] day/.test(closingNote);

  const body = `
              <h1 style="margin:0 0 8px 0;font-size:24px;line-height:30px;font-weight:800;color:#0d1f3c;">A new job matches your CV</h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:#3d5275;">Hi ${firstName}, we found a role that fits your skills.</p>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;background-color:#f8fafd;border:1px solid #e8edf6;border-radius:14px;">
                <tr>
                  <td style="padding:22px 22px 18px 22px;">
                    <div style="font-size:19px;line-height:26px;font-weight:800;color:#0d1f3c;">${escapeHtml(job.title)}</div>
                    <div style="margin-top:4px;font-size:14px;line-height:20px;color:#3d5275;"><strong>${escapeHtml(job.company)}</strong>${job.location ? ` &middot; ${escapeHtml(job.location)}` : ''}</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:0 22px 20px 22px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e8edf6;">
                      <tr>
                        <td width="33%" valign="top" style="padding-top:16px;">
                          ${label('Match')}
                          <span style="display:inline-block;padding:5px 14px;border-radius:999px;background-color:${tone.bg};color:${tone.fg};font-size:16px;line-height:20px;font-weight:800;">${score}%</span>
                        </td>
                        <td width="33%" valign="top" style="padding-top:16px;">
                          ${label('Posted')}
                          <div style="font-size:14px;line-height:20px;font-weight:600;color:#0d1f3c;">${escapeHtml(posted)}</div>
                        </td>
                        <td width="34%" valign="top" style="padding-top:16px;">
                          ${label('Closes')}
                          <div style="font-size:14px;line-height:20px;font-weight:600;color:#0d1f3c;">${escapeHtml(closing)}</div>
                          ${closingNote ? `<div style="margin-top:2px;font-size:12px;line-height:16px;font-weight:700;color:${urgent ? '#b91c1c' : '#15803d'};">${escapeHtml(closingNote)}</div>` : ''}
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              ${matching.length ? `<div style="margin:0 0 18px 0;">${label('Skills you have')}${chips(matching, '#dcfce7', '#166534')}</div>` : ''}
              ${missing.length ? `<div style="margin:0 0 24px 0;">${label('Skills to build')}${chips(missing, '#fdf8ec', '#9d7a2a')}</div>` : ''}

              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
                <tr>
                  <td align="center" bgcolor="#1a3a6b" style="background-color:#1a3a6b;border-radius:999px;">
                    <a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;padding:14px 34px;font-family:${FONT};font-size:15px;line-height:20px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;">View job</a>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 20px 0;font-size:13px;line-height:20px;color:#7a90b0;">You're receiving this because job alerts are on for your account. You can change the minimum match or turn alerts off on the Jobs page.</p>`;

  const text = [
    `Hi ${String(name || '').trim().split(/\s+/)[0] || 'there'},`,
    '',
    'A new job matches your CV:',
    '',
    job.title,
    `${job.company}${job.location ? ` - ${job.location}` : ''}`,
    `Match: ${score}%`,
    `Posted: ${posted}`,
    `Closes: ${closing}${closingNote ? ` (${closingNote})` : ''}`,
    '',
    `Skills you have: ${matching.join(', ') || 'none identified'}`,
    `Skills to build: ${missing.join(', ') || 'none'}`,
    '',
    `View job: ${url}`,
    '',
    '- Career Craft',
  ].join('\n');

  return {
    subject: `New ${score}% match: ${job.title} at ${job.company}`,
    html: layout({ preheader: `${job.title} at ${job.company} is a ${score}% match for your CV.`, body }),
    text,
  };
}

module.exports = { passwordResetEmail, jobAlertEmail, escapeHtml };

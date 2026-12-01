const { mail } = require('../config/env');

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function send({ to, subject, text, html }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${mail.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: mail.from, to, subject, text, html }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Email provider answered ${res.status} ${detail.slice(0, 200)}`);
  }
}

function sendPasswordReset({ to, name, token }) {
  const link = `${mail.appUrl}/reset-password?token=${token}`;
  return send({
    to,
    subject: 'Reset your password',
    text: `Hi ${name},\n\nUse this link to set a new password. It works once and expires in 30 minutes:\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
    html: `<p>Hi ${escapeHtml(name)},</p><p>Use the button below to set a new password. It works once and expires in 30 minutes.</p><p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 18px;background:#4f46e5;color:#fff;border-radius:8px;text-decoration:none">Reset password</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
  });
}

module.exports = { isEnabled: () => mail.enabled, sendPasswordReset };

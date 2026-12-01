import nodemailer, { type Transporter } from 'nodemailer';
import { maskEmail } from '../utils/format.js';
import { env } from '../config/env.js';
import { escapeHtml } from '../utils/format.js';
import { organizationName } from './organization.service.js';

let transporter: Transporter;
const smtpConfigured = Boolean(env.SMTP_HOST);

if (smtpConfigured) {
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
} else {
  // Development fallback: render the message to JSON and log a summary instead of sending.
  transporter = nodemailer.createTransport({ jsonTransport: true });
}

export interface MailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}

/** Send an email. Never throws — failures are logged so user requests are not affected. */
export async function sendMail(opts: MailOptions): Promise<boolean> {
  if (!opts.to) return false;
  try {
    await transporter.sendMail({ from: env.MAIL_FROM, ...opts });
    if (!smtpConfigured) {
      console.info(`✉️  [email not sent — SMTP not configured] to=${maskEmail(opts.to)} subject="${opts.subject}"`);
      return false; // nothing was actually delivered
    }
    return true;
  } catch (err) {
    console.error(`Email to ${maskEmail(opts.to)} failed:`, (err as Error)?.message ?? err);
    return false;
  }
}

/** Fire-and-forget helper for use inside request handlers. */
export const queueMail = (opts: MailOptions) => {
  void sendMail(opts);
};

// ───────────────────────────── Templates ─────────────────────────────

const GREEN = '#123B2A';
const GOLD = '#D4AF65';
const IVORY = '#FAF8F2';

export type Row = [label: string, value: string];

/** Branded, table-based layout that renders consistently across email clients. All dynamic values are escaped. */
export function layout(opts: { title: string; intro: string; rows?: Row[]; outro?: string; cta?: { label: string; url: string } }) {
  const rows = (opts.rows ?? [])
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 0;color:#6b6b6b;font-size:14px;width:40%;vertical-align:top">${escapeHtml(k)}</td><td style="padding:8px 0;color:#222;font-size:14px;font-weight:600">${escapeHtml(v)}</td></tr>`,
    )
    .join('');
  const orgName = organizationName();
  const cta = opts.cta
    ? `<p style="margin:28px 0 0"><a href="${escapeHtml(opts.cta.url)}" style="background:${GOLD};color:${GREEN};padding:12px 24px;border-radius:999px;text-decoration:none;font-weight:700;font-size:14px;display:inline-block">${escapeHtml(opts.cta.label)}</a></p>`
    : '';

  const html = `<!doctype html><html><body style="margin:0;background:${IVORY};font-family:Segoe UI,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${IVORY};padding:32px 12px"><tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.06)">
<tr><td style="background:${GREEN};padding:28px 32px;color:#fff">
  <div style="font-size:12px;letter-spacing:3px;color:${GOLD};font-weight:700;text-transform:uppercase">${escapeHtml(orgName)}</div>
  <div style="font-size:22px;font-family:Georgia,serif;margin-top:8px">${escapeHtml(opts.title)}</div>
</td></tr>
<tr><td style="padding:32px;color:#222;font-size:15px;line-height:1.6">
  <p style="margin:0 0 16px">${escapeHtml(opts.intro)}</p>
  ${rows ? `<table role="presentation" width="100%" style="border-top:1px solid #eee;border-bottom:1px solid #eee;margin:16px 0">${rows}</table>` : ''}
  ${opts.outro ? `<p style="margin:16px 0 0">${escapeHtml(opts.outro)}</p>` : ''}
  ${cta}
</td></tr>
<tr><td style="padding:20px 32px;background:#F1EBDD;color:#6b6b6b;font-size:12px">
  You are receiving this email because of an action you took on the ${escapeHtml(orgName)} website.
  <a href="${escapeHtml(env.PUBLIC_SITE_URL)}" style="color:${GREEN}">${escapeHtml(env.PUBLIC_SITE_URL.replace(/^https?:\/\//, ''))}</a>
</td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    opts.title,
    '',
    opts.intro,
    '',
    ...(opts.rows ?? []).map(([k, v]) => `${k}: ${v}`),
    '',
    opts.outro ?? '',
    opts.cta ? `${opts.cta.label}: ${opts.cta.url}` : '',
    '',
    `— ${orgName}`,
  ].join('\n');

  return { html, text };
}

export const notifyTeam = (subject: string, rows: Row[], replyTo?: string) => {
  if (!env.NOTIFY_EMAIL) return;
  const { html, text } = layout({ title: subject, intro: 'A new submission was received on the website.', rows });
  queueMail({ to: env.NOTIFY_EMAIL, subject: `[Website] ${subject}`, html, text, replyTo });
};

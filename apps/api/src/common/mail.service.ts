import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

type EmailBlock = {
  eyebrow?: string;
  headline: string;
  greeting?: string;
  intro?: string;
  /** Trusted HTML fragment (already escaped / built by callers). */
  introHtml?: string;
  details?: Array<{ label: string; value: string }>;
  note?: string;
  cta?: { label: string; href: string };
  tone?: Tone;
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(@Optional() private readonly config?: ConfigService) {}

  private cfg(key: string, fallback = ''): string {
    return this.config?.get<string>(key) ?? process.env[key] ?? fallback;
  }

  isConfigured(): boolean {
    return Boolean(
      this.cfg('SMTP_HOST') &&
        this.cfg('SMTP_USER') &&
        this.cfg('SMTP_PASS') &&
        this.cfg('SMTP_FROM'),
    );
  }

  appUrl(): string {
    return (
      this.cfg('WEB_APP_URL') ||
      this.cfg('APP_URL') ||
      'https://hr.electi.sa'
    ).replace(/\/$/, '');
  }

  private getTransporter(): Transporter {
    if (this.transporter) return this.transporter;
    const host = this.cfg('SMTP_HOST');
    const port = Number(this.cfg('SMTP_PORT', '587'));
    const user = this.cfg('SMTP_USER');
    const pass = this.cfg('SMTP_PASS');
    if (!host || !user || !pass) {
      throw new Error('SMTP is not configured');
    }
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    return this.transporter;
  }

  async send(input: {
    to: string;
    subject: string;
    html: string;
    text?: string;
    /** When true, `html` is treated as a full document (already wrapped). */
    raw?: boolean;
  }): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
    const to = input.to?.trim().toLowerCase();
    if (!to) return { ok: false, error: 'Missing recipient' };
    if (!this.isConfigured()) {
      this.logger.warn(
        `Email skipped (SMTP not configured): ${input.subject} → ${to}`,
      );
      return { ok: false, skipped: true, error: 'SMTP not configured' };
    }
    try {
      const fromName = this.cfg('SMTP_FROM_NAME', 'Electi HR');
      const from = this.cfg('SMTP_FROM');
      await this.getTransporter().sendMail({
        from: `"${fromName}" <${from}>`,
        to,
        subject: input.subject,
        text: input.text ?? stripHtml(input.html),
        html: input.raw ? input.html : wrapLayout(input.subject, input.html),
      });
      this.logger.log(`Email sent: ${input.subject} → ${to}`);
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Email failed → ${to}: ${msg}`);
      return { ok: false, error: msg };
    }
  }

  /** Professional notification email used by in-app notice / generic alerts. */
  async sendNotification(input: {
    to: string;
    subject: string;
    body: string;
    href?: string;
    eyebrow?: string;
    tone?: Tone;
  }) {
    const href = absoluteUrl(this.appUrl(), input.href);
    return this.send({
      to: input.to,
      subject: polishSubject(input.subject),
      raw: true,
      text: `${input.body}\n\nOpen: ${href}`,
      html: renderEmail({
        eyebrow: input.eyebrow ?? 'Notification',
        headline: polishSubject(input.subject),
        intro: input.body,
        tone: input.tone ?? 'neutral',
        cta: { label: 'Open in Electi HR', href },
      }),
    });
  }

  async sendWelcome(input: {
    to: string;
    fullName: string;
    email: string;
    temporaryPassword: string;
    companyName?: string;
  }) {
    const loginUrl = `${this.appUrl()}/login`;
    const company = input.companyName ?? 'Electi HR';
    return this.send({
      to: input.to,
      subject: `Welcome to ${company} — your login is ready`,
      raw: true,
      text: `Welcome ${input.fullName}. Email: ${input.email}. Temporary password: ${input.temporaryPassword}. Sign in: ${loginUrl}`,
      html: renderEmail({
        eyebrow: 'Onboarding',
        headline: `Welcome to ${company}`,
        greeting: `Dear ${input.fullName},`,
        intro: `Your employee portal account has been created. Use the details below to sign in for the first time.`,
        details: [
          { label: 'Company', value: company },
          { label: 'Work email', value: input.email },
          { label: 'Temporary password', value: input.temporaryPassword },
        ],
        note: 'For security, change your password immediately after your first login.',
        cta: { label: 'Sign in to Electi HR', href: loginUrl },
        tone: 'success',
      }),
    });
  }

  async sendAbsenceNotice(input: {
    to: string;
    fullName: string;
    workDate: string;
    companyName?: string;
  }) {
    const href = `${this.appUrl()}/employee/attendance`;
    return this.send({
      to: input.to,
      subject: `Attendance notice — Absent on ${input.workDate}`,
      raw: true,
      text: `Dear ${input.fullName}, your attendance for ${input.workDate} was marked ABSENT. Open: ${href}`,
      html: renderEmail({
        eyebrow: 'Attendance',
        headline: 'You were marked Absent',
        greeting: `Dear ${input.fullName},`,
        intro: `Your attendance record for the date below has been marked as Absent${
          input.companyName ? ` at ${input.companyName}` : ''
        }. If this is incorrect, please contact HR or submit a correction in the portal.`,
        details: [
          { label: 'Date', value: input.workDate },
          { label: 'Status', value: 'ABSENT' },
          ...(input.companyName
            ? [{ label: 'Company', value: input.companyName }]
            : []),
        ],
        cta: { label: 'Open My Attendance', href },
        tone: 'warning',
      }),
    });
  }

  /** Official letter / certificate emailed to an employee from Document Studio. */
  async sendDocumentLetter(input: {
    to: string;
    fullName: string;
    title: string;
    bodyHtml: string;
    companyName?: string;
    href?: string;
  }) {
    const link = absoluteUrl(
      this.appUrl(),
      input.href || '/employee/notices',
    );
    const company = input.companyName ?? 'Electi HR';
    return this.send({
      to: input.to,
      subject: `${input.title} — ${company}`,
      raw: true,
      text: stripHtml(input.bodyHtml),
      html: renderEmail({
        eyebrow: 'Official document',
        headline: input.title,
        greeting: `Dear ${input.fullName},`,
        introHtml: `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#334047">Please find your <strong>${escapeHtml(input.title)}</strong> from ${escapeHtml(company)} below.</p><div style="margin-top:4px;padding:16px;border:1px solid #e5e7eb;border-radius:12px;background:#fafafa;font-size:14px;line-height:1.55;color:#111827">${input.bodyHtml}</div>`,
        cta: { label: 'Open Electi HR', href: link },
        tone: 'info',
      }),
    });
  }

  async sendRequestSubmitted(input: {
    to: string;
    fullName: string;
    requestType: string;
    summary?: string;
    href?: string;
  }) {
    const link = absoluteUrl(
      this.appUrl(),
      input.href || '/employee/requests',
    );
    const type = input.requestType;
    return this.send({
      to: input.to,
      subject: `${type} request submitted`,
      raw: true,
      text: `Dear ${input.fullName}, your ${type} request was submitted and is pending approval. ${input.summary ?? ''} ${link}`,
      html: renderEmail({
        eyebrow: 'Request',
        headline: `${type} request submitted`,
        greeting: `Dear ${input.fullName},`,
        intro: `Your ${type} request has been submitted successfully and is now pending approval.`,
        details: buildSummaryDetails(input.summary),
        note: 'You will receive another email when a decision is made.',
        cta: { label: 'View your request', href: link },
        tone: 'info',
      }),
    });
  }

  async sendEmailVerification(input: {
    to: string;
    fullName: string;
    companyName: string;
    verifyUrl: string;
  }) {
    return this.send({
      to: input.to,
      subject: `Confirm your email for ${input.companyName}`,
      raw: true,
      text: `Dear ${input.fullName}, confirm your email to activate ${input.companyName} on Electi HR: ${input.verifyUrl}`,
      html: renderEmail({
        eyebrow: 'Welcome',
        headline: 'Confirm your email',
        greeting: `Dear ${input.fullName},`,
        intro: `Thank you for creating ${input.companyName} on Electi HR. Confirm your email address to activate your account and sign in.`,
        note: 'This link expires in 24 hours. If you did not create this account, you can ignore this email.',
        cta: { label: 'Confirm email', href: input.verifyUrl },
        tone: 'info',
      }),
    });
  }

  async sendPasswordReset(input: {
    to: string;
    fullName: string;
    resetUrl: string;
  }) {
    return this.send({
      to: input.to,
      subject: 'Reset your Electi HR password',
      raw: true,
      text: `Dear ${input.fullName}, reset your password: ${input.resetUrl}`,
      html: renderEmail({
        eyebrow: 'Security',
        headline: 'Reset your password',
        greeting: `Dear ${input.fullName},`,
        intro:
          'We received a request to reset your Electi HR password. This link expires in 1 hour.',
        note: 'If you did not request this, you can safely ignore this email — your password will remain unchanged.',
        cta: { label: 'Reset password', href: input.resetUrl },
        tone: 'danger',
      }),
    });
  }

  async sendLeavePendingToApprover(input: {
    to: string;
    approverName: string;
    employeeName: string;
    days: number;
    dateSummary: string;
    leaveTypeName?: string;
    href?: string;
  }) {
    const link = absoluteUrl(
      this.appUrl(),
      input.href || '/leave?status=PENDING',
    );
    return this.send({
      to: input.to,
      subject: `Leave approval needed — ${input.employeeName}`,
      raw: true,
      text: `${input.employeeName} submitted leave for ${input.days} day(s): ${input.dateSummary}. Review: ${link}`,
      html: renderEmail({
        eyebrow: 'Approval required',
        headline: 'Leave request awaiting your decision',
        greeting: `Dear ${input.approverName},`,
        intro: `${input.employeeName} submitted a leave request that needs your approval.`,
        details: [
          { label: 'Employee', value: input.employeeName },
          ...(input.leaveTypeName
            ? [{ label: 'Leave type', value: input.leaveTypeName }]
            : []),
          { label: 'Duration', value: `${input.days} day(s)` },
          { label: 'Dates', value: input.dateSummary },
        ],
        cta: { label: 'Review leave request', href: link },
        tone: 'warning',
      }),
    });
  }

  async sendLeaveDecision(input: {
    to: string;
    fullName: string;
    approved: boolean;
    days: number;
    dateSummary: string;
    leaveTypeName?: string;
    note?: string;
    href?: string;
  }) {
    const link = absoluteUrl(
      this.appUrl(),
      input.href || '/employee/leaves',
    );
    const status = input.approved ? 'approved' : 'rejected';
    return this.send({
      to: input.to,
      subject: `Leave ${status} — ${input.dateSummary}`,
      raw: true,
      text: `Dear ${input.fullName}, your leave request was ${status}. ${input.dateSummary}. ${link}`,
      html: renderEmail({
        eyebrow: 'Leave decision',
        headline: input.approved
          ? 'Your leave request was approved'
          : 'Your leave request was rejected',
        greeting: `Dear ${input.fullName},`,
        intro: input.approved
          ? 'Good news — your leave request has been approved.'
          : 'Your leave request has been reviewed and was not approved.',
        details: [
          ...(input.leaveTypeName
            ? [{ label: 'Leave type', value: input.leaveTypeName }]
            : []),
          { label: 'Duration', value: `${input.days} day(s)` },
          { label: 'Dates', value: input.dateSummary },
          { label: 'Decision', value: status.toUpperCase() },
          ...(input.note
            ? [{ label: 'Reviewer note', value: input.note }]
            : []),
        ],
        cta: { label: 'View leave requests', href: link },
        tone: input.approved ? 'success' : 'danger',
      }),
    });
  }
}

function polishSubject(subject: string) {
  const s = String(subject || 'Electi HR notification').trim();
  if (/^audit$/i.test(s)) return 'Electi HR system notice';
  return s;
}

function buildSummaryDetails(summary?: string) {
  if (!summary?.trim()) return undefined;
  const text = summary.trim();
  // Common leave summary: "2026-11-12 — 2026-11-12 (1 day(s))"
  const m = text.match(
    /^(.+?)\s*[—\-]\s*(.+?)\s*\((\d+)\s*day/i,
  );
  if (m) {
    return [
      { label: 'From', value: m[1].trim() },
      { label: 'To', value: m[2].trim() },
      { label: 'Duration', value: `${m[3]} day(s)` },
    ];
  }
  return [{ label: 'Details', value: text }];
}

function absoluteUrl(base: string, href?: string | null): string {
  if (!href) return base;
  if (/^https?:\/\//i.test(href)) return href;
  return `${base}${href.startsWith('/') ? '' : '/'}${href}`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(html: string) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toneColor(tone: Tone = 'neutral') {
  switch (tone) {
    case 'success':
      return { bar: '#0B6E4F', badgeBg: '#E8F6F0', badgeFg: '#0B6E4F' };
    case 'warning':
      return { bar: '#C47A00', badgeBg: '#FFF6E5', badgeFg: '#8A5A00' };
    case 'danger':
      return { bar: '#C62828', badgeBg: '#FDECEC', badgeFg: '#9B1C1C' };
    case 'info':
      return { bar: '#0F6E8C', badgeBg: '#E8F4F8', badgeFg: '#0F6E8C' };
    default:
      return { bar: '#071D27', badgeBg: '#EEF1F3', badgeFg: '#071D27' };
  }
}

function renderEmail(block: EmailBlock) {
  const tone = toneColor(block.tone);
  const detailsHtml =
    block.details && block.details.length
      ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 8px;border-collapse:separate;border-spacing:0;background:#F7F8F9;border:1px solid #E6E9EC;border-radius:12px;overflow:hidden">
          ${block.details
            .map(
              (row, i) => `
            <tr>
              <td style="padding:12px 16px;width:34%;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;color:#6B7A80;border-top:${i === 0 ? '0' : '1px solid #E6E9EC'};vertical-align:top">${escapeHtml(row.label)}</td>
              <td style="padding:12px 16px;font-size:14px;color:#071D27;font-weight:600;border-top:${i === 0 ? '0' : '1px solid #E6E9EC'};vertical-align:top">${escapeHtml(row.value)}</td>
            </tr>`,
            )
            .join('')}
        </table>`
      : '';

  const ctaHtml = block.cta
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px">
        <tr>
          <td style="border-radius:10px;background:${tone.bar}">
            <a href="${escapeHtml(block.cta.href)}" style="display:inline-block;padding:12px 22px;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#ffffff;text-decoration:none">${escapeHtml(block.cta.label)}</a>
          </td>
        </tr>
      </table>`
    : '';

  const greeting = block.greeting
    ? `<p style="margin:0 0 12px;font-size:15px;color:#071D27">${escapeHtml(block.greeting)}</p>`
    : '';
  const intro = block.introHtml
    ? `<div style="margin:0;font-size:15px;line-height:1.6;color:#334047">${block.introHtml}</div>`
    : block.intro
      ? `<p style="margin:0;font-size:15px;line-height:1.6;color:#334047">${escapeHtml(block.intro).replace(/\n/g, '<br/>')}</p>`
      : '';
  const note = block.note
    ? `<p style="margin:18px 0 0;padding:12px 14px;background:#F7F8F9;border-radius:10px;font-size:13px;line-height:1.5;color:#5A6A70">${escapeHtml(block.note)}</p>`
    : '';
  const eyebrow = block.eyebrow
    ? `<span style="display:inline-block;margin-bottom:12px;padding:5px 10px;border-radius:999px;background:${tone.badgeBg};color:${tone.badgeFg};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase">${escapeHtml(block.eyebrow)}</span>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(block.headline)}</title>
</head>
<body style="margin:0;padding:0;background:#ECEFF2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#071D27">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ECEFF2;padding:28px 12px">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E0E4E8;box-shadow:0 8px 28px rgba(7,29,39,0.06)">
          <tr>
            <td style="background:#071D27;padding:18px 24px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="font-size:16px;font-weight:700;letter-spacing:0.02em;color:#ffffff">Electi HR</td>
                  <td align="right" style="font-size:12px;color:rgba(255,255,255,0.65);letter-spacing:0.08em;text-transform:uppercase">X-360</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="height:4px;background:${tone.bar};font-size:0;line-height:0">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding:28px 24px 8px">
              ${eyebrow}
              <h1 style="margin:0 0 18px;font-size:22px;line-height:1.3;font-weight:700;color:#071D27">${escapeHtml(block.headline)}</h1>
              ${greeting}
              ${intro}
              ${detailsHtml}
              ${note}
              ${ctaHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 24px 24px">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#8A969C">This message was sent by Electi HR for X-360. Please do not reply to this email.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:14px 24px;background:#F7F8F9;border-top:1px solid #E6E9EC;font-size:12px;color:#6B7A80">
              Electi HR · Workforce platform for Saudi Arabia
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/** Legacy wrapper for callers still passing fragment HTML into `send()`. */
function wrapLayout(title: string, body: string) {
  return renderEmail({
    eyebrow: 'Notification',
    headline: polishSubject(title),
    introHtml: body,
    tone: 'neutral',
  });
}

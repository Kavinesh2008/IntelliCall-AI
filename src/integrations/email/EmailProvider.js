import { env } from '../../config/env.js';

/**
 * Optional email notification adapter.
 * Remains safely disabled when EMAIL_HOST / SMTP_HOST are not configured.
 */
export class EmailProvider {
  isConfigured() {
    return Boolean(env.email.smtpHost && env.email.smtpUser && env.email.smtpPassword);
  }

  async sendEmail({ to, subject, text, html }) {
    if (!this.isConfigured()) {
      return {
        sent: false,
        provider: 'DISABLED',
        reason: 'Email provider is not configured',
      };
    }

    try {
      const nodemailerMod = await import('nodemailer').catch(() => null);
      const nodemailer = nodemailerMod?.default || nodemailerMod;
      if (!nodemailer?.createTransport) {
        return {
          sent: false,
          provider: 'SMTP',
          to,
          subject,
          reason: 'SMTP transport package (nodemailer) is not installed; install nodemailer to enable outbound mail',
        };
      }

      const transporter = nodemailer.createTransport({
        host: env.email.smtpHost,
        port: env.email.smtpPort,
        secure: env.email.smtpPort === 465,
        auth: {
          user: env.email.smtpUser,
          pass: env.email.smtpPassword,
        },
      });

      const info = await transporter.sendMail({
        from: env.email.from,
        to,
        subject,
        text,
        ...(html ? { html } : {}),
      });

      return {
        sent: true,
        provider: 'SMTP',
        messageId: info?.messageId || null,
      };
    } catch (error) {
      return {
        sent: false,
        provider: 'SMTP',
        reason: error?.message || 'SMTP delivery failed',
      };
    }
  }

  async sendInvitationEmail({ to, fullName, organizationName, role, inviteUrl, expiresAt }) {
    const expiryStr = expiresAt ? new Date(expiresAt).toUTCString() : '48 hours';
    const subject = `Invitation to join ${organizationName} on IntelliCall AI`;
    const text = [
      `Hello ${fullName},`,
      '',
      `You have been invited to join ${organizationName} on IntelliCall AI as ${role}.`,
      `Please accept your invitation and set your password using the link below:`,
      inviteUrl,
      '',
      `This invitation expires on ${expiryStr}.`,
    ].join('\n');

    const html = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
        <h2 style="margin:0 0 12px;color:#0f172a;">Welcome to IntelliCall AI</h2>
        <p style="color:#334155;">Hello <strong>${fullName}</strong>,</p>
        <p style="color:#334155;">You have been invited to join <strong>${organizationName}</strong> as <strong>${role}</strong>.</p>
        <p style="margin:24px 0;">
          <a href="${inviteUrl}" style="background:#3B6FF5;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">
            Accept Invitation &amp; Set Password
          </a>
        </p>
        <p style="font-size:12px;color:#64748b;">This single-use invitation expires on ${expiryStr}.</p>
      </div>
    `;

    return this.sendEmail({ to, subject, text, html });
  }
}

export const emailProvider = new EmailProvider();

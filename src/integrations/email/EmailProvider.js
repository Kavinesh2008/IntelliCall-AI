import { env } from '../../config/env.js';

/**
 * Optional email notification adapter.
 * Remains safely disabled when EMAIL_PROVIDER / SMTP_HOST are not configured.
 */
export class EmailProvider {
  isConfigured() {
    return Boolean(env.email.provider && env.email.smtpHost && env.email.smtpUser);
  }

  async sendEmail({ to, subject }) {
    if (!this.isConfigured()) {
      return {
        sent: false,
        provider: 'DISABLED',
        reason: 'Email provider is not configured',
      };
    }

    // Adapter hook for production SMTP / transactional provider SDK
    return {
      sent: false,
      provider: env.email.provider.toUpperCase(),
      to,
      subject,
      reason: 'SMTP transport package not attached; configure adapter before enabling outbound mail',
    };
  }
}

export const emailProvider = new EmailProvider();

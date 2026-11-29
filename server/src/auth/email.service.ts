import {
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  constructor(private readonly configService: ConfigService) {}

  async sendPasswordResetEmail(
    recipient: string,
    name: string,
    resetUrl: string,
  ): Promise<void> {
    const gmailUser = this.configService.get<string>('GMAIL_USER');
    const gmailAppPassword = this.configService
      .get<string>('GMAIL_APP_PASSWORD')
      ?.replace(/\s/g, '');

    if (!gmailUser || !gmailAppPassword) {
      throw new InternalServerErrorException(
        'Email delivery is not configured.',
      );
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: gmailUser,
        pass: gmailAppPassword,
      },
    });

    const safeName = name.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      };

      return entities[character];
    });

    try {
      await transporter.sendMail({
        from: `BizManager <${gmailUser}>`,
        to: recipient,
        subject: 'Reset your BizManager password',
        text: [
          `Hello ${name},`,
          '',
          'We received a request to reset your BizManager password.',
          `Use this link to choose a new password: ${resetUrl}`,
          '',
          'This link expires in 15 minutes and can only be used once.',
          'If you did not request this, you can ignore this email.',
        ].join('\n'),
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1e293b;line-height:1.6">
            <h2>Reset your BizManager password</h2>
            <p>Hello ${safeName},</p>
            <p>We received a request to reset your BizManager password.</p>
            <p>
              <a href="${resetUrl}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:8px">
                Reset password
              </a>
            </p>
            <p>This link expires in 15 minutes and can only be used once.</p>
            <p>If you did not request this, you can safely ignore this email.</p>
            <p style="color:#64748b;font-size:12px">BizManager</p>
          </div>
        `,
      });
    } catch {
      throw new InternalServerErrorException(
        'Unable to send the password-reset email.',
      );
    }
  }
}

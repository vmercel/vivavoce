import crypto from 'node:crypto';
import { loadEnv } from '../config/env.js';

export type OtpPurpose = 'signup' | 'login';

export interface PendingOtpRecord {
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  displayName?: string;
  password?: string;
  referralCode?: string;
  attempts: number;
  maxAttempts: number;
  createdAtMs: number;
  expiresAtMs: number;
}

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 25 * 1000; // 25 seconds
const OTP_MAX_ATTEMPTS = 5;

function hashCode(email: string, code: string): string {
  return crypto
    .createHash('sha256')
    .update(`vivavo-otp:${email.toLowerCase().trim()}:${code.trim()}`)
    .digest('hex');
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function buildBrandedOtpHtml(code: string, purpose: OtpPurpose, displayName?: string): string {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  const headline =
    purpose === 'signup'
      ? `Verify your VivaVoce account`
      : `Your VivaVoce sign-in code`;
  const greeting = displayName ? `Hi ${displayName},` : 'Hi there,';

  return `
<!DOCTYPE html>
<html>
  <body style="margin:0;padding:32px 16px;background:#060913;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F8FAFC;">
    <div style="max-width:460px;margin:0 auto;background:#0E1424;border:1px solid rgba(148,163,184,0.2);border-radius:20px;padding:32px;">
      <div style="font-size:12px;font-weight:800;letter-spacing:2.4px;color:#06E5C3;text-transform:uppercase;margin-bottom:8px;">VIVAVOCE · SPEAK IT RIGHT</div>
      <h1 style="margin:0 0 12px;font-size:22px;color:#F8FAFC;">${headline}</h1>
      <p style="margin:0 0 22px;font-size:14px;line-height:21px;color:#A5B4CF;">
        ${greeting} enter this 6-digit verification code in the VivaVoce app to continue. No links required.
      </p>
      <div style="background:#060913;border:1px solid rgba(6,229,195,0.45);border-radius:14px;padding:20px;text-align:center;margin-bottom:20px;">
        <span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:34px;font-weight:800;letter-spacing:8px;color:#06E5C3;">${spaced}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#64748B;">
        This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`.trim();
}

export class EmailOtpService {
  private readonly store = new Map<string, PendingOtpRecord>();

  private key(email: string, purpose: OtpPurpose): string {
    return `${purpose}:${email.toLowerCase().trim()}`;
  }

  public async issueOtp(params: {
    email: string;
    purpose: OtpPurpose;
    displayName?: string;
    password?: string;
    referralCode?: string;
    bypassCooldown?: boolean;
  }): Promise<
    | {
        ok: true;
        email: string;
        expiresInSec: number;
        delivery: 'resend' | 'dev-fallback';
        devOtpCode?: string;
      }
    | { ok: false; statusCode: 429; error: string; retryAfterSec: number }
  > {
    const email = params.email.toLowerCase().trim();
    const k = this.key(email, params.purpose);
    const now = Date.now();
    const existing = this.store.get(k);

    if (
      !params.bypassCooldown &&
      existing &&
      now - existing.createdAtMs < OTP_RESEND_COOLDOWN_MS
    ) {
      const retryAfterSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (now - existing.createdAtMs)) / 1000
      );
      return {
        ok: false,
        statusCode: 429,
        error: `Please wait ${retryAfterSec}s before requesting another verification code.`,
        retryAfterSec,
      };
    }

    const code = generateSixDigitOtp();
    const record: PendingOtpRecord = {
      email,
      purpose: params.purpose,
      codeHash: hashCode(email, code),
      displayName: params.displayName?.trim(),
      password: params.password,
      referralCode: params.referralCode?.trim(),
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      createdAtMs: now,
      expiresAtMs: now + OTP_TTL_MS,
    };
    this.store.set(k, record);

    const env = loadEnv();
    if (env.resendApiKey) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: env.resendFromEmail,
            to: [email],
            subject: `${code} is your VivaVoce verification code`,
            html: buildBrandedOtpHtml(code, params.purpose, params.displayName),
            text: `Your VivaVoce verification code is ${code}. Enter this 6-digit code in the VivaVoce app. It expires in 10 minutes.`,
          }),
          signal: AbortSignal.timeout(12_000),
        });

        if (res.ok) {
          return {
            ok: true,
            email,
            expiresInSec: Math.round(OTP_TTL_MS / 1000),
            delivery: 'resend',
          };
        }
      } catch {
        // Fall through to dev fallback if Resend transiently errors
      }
    }

    return {
      ok: true,
      email,
      expiresInSec: Math.round(OTP_TTL_MS / 1000),
      delivery: 'dev-fallback',
      devOtpCode: code,
    };
  }

  public verifyOtp(params: {
    email: string;
    purpose: OtpPurpose;
    code: string;
  }):
    | { ok: true; record: PendingOtpRecord }
    | { ok: false; statusCode: 400 | 410 | 429; error: string } {
    const email = params.email.toLowerCase().trim();
    const cleanedCode = params.code.replace(/\s+/g, '');
    const k = this.key(email, params.purpose);
    const record = this.store.get(k);

    if (!record) {
      return {
        ok: false,
        statusCode: 400,
        error: 'No active verification code for this email. Please request a new 6-digit code.',
      };
    }

    if (Date.now() > record.expiresAtMs) {
      this.store.delete(k);
      return {
        ok: false,
        statusCode: 410,
        error: 'Verification code expired. Please request a new 6-digit code.',
      };
    }

    if (record.attempts >= record.maxAttempts) {
      this.store.delete(k);
      return {
        ok: false,
        statusCode: 429,
        error: 'Too many invalid attempts. Please request a fresh 6-digit code.',
      };
    }

    record.attempts += 1;

    if (!/^\d{6}$/.test(cleanedCode)) {
      return {
        ok: false,
        statusCode: 400,
        error: 'Enter the 6-digit numeric code sent to your email.',
      };
    }

    const expected = Buffer.from(record.codeHash, 'hex');
    const actual = Buffer.from(hashCode(email, cleanedCode), 'hex');
    if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
      const remaining = Math.max(0, record.maxAttempts - record.attempts);
      return {
        ok: false,
        statusCode: 400,
        error:
          remaining > 0
            ? `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
            : 'Too many invalid attempts. Please request a new code.',
      };
    }

    // Valid! Consume OTP so it cannot be replayed
    this.store.delete(k);
    return { ok: true, record };
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nodemailerAdapter } from '@payloadcms/email-nodemailer';
import { emailAdapter } from './email.ts';

vi.mock('@payloadcms/email-nodemailer', () => ({ nodemailerAdapter: vi.fn(() => Promise.resolve(() => ({}))) }));
beforeEach(() => {
  vi.clearAllMocks();
  for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']) vi.stubEnv(key, '');
});
afterEach(() => vi.unstubAllEnvs());

describe('SMTP adapter', () => {
  it('returns undefined without a host and creates no test account', () => {
    expect(emailAdapter()).toBeUndefined(); expect(nodemailerAdapter).not.toHaveBeenCalled();
  });
  it.each([['', 587, false], ['465', 465, true], ['2525', 2525, false]] as const)('configures port %s from environment', async (port, expectedPort, secure) => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.test'); vi.stubEnv('SMTP_FROM', 'forms@example.test');
    vi.stubEnv('SMTP_USER', 'user'); vi.stubEnv('SMTP_PASS', 'test-password'); vi.stubEnv('SMTP_PORT', port);
    await emailAdapter();
    expect(nodemailerAdapter).toHaveBeenCalledWith({
      defaultFromAddress: 'forms@example.test', defaultFromName: '', skipVerify: true,
      transportOptions: { host: 'smtp.example.test', port: expectedPort, secure, auth: { user: 'user', pass: 'test-password' } },
    });
  });
  it('allows an SMTP relay without authentication', async () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.test'); vi.stubEnv('SMTP_FROM', 'forms@example.test'); await emailAdapter();
    expect(vi.mocked(nodemailerAdapter).mock.calls[0][0]?.transportOptions).not.toHaveProperty('auth');
  });
  it('requires a sender and valid port when SMTP is enabled', () => {
    vi.stubEnv('SMTP_HOST', 'smtp.example.test'); expect(() => emailAdapter()).toThrow('SMTP_FROM');
    vi.stubEnv('SMTP_FROM', 'forms@example.test'); vi.stubEnv('SMTP_PORT', 'invalid'); expect(() => emailAdapter()).toThrow('SMTP_PORT');
  });
});

import type { NextAuthConfig } from 'next-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordActivityBestEffort } from '@/lib/activity';
import { sendMagicLinkEmail } from './magic-link-send';
import { issueLoginCode } from './login-code';
import { NEW_SIGNUP_PATH } from '@/lib/organizer-paths';
import { consentPath } from '@/oauth/config';

// Auth.js is handed a function that builds the config; keep it to call here.
const nextAuth = vi.hoisted(() => ({ build: null as null | (() => NextAuthConfig) }));
vi.mock('next-auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next-auth')>()),
  default: (build: () => NextAuthConfig) => {
    nextAuth.build = build;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
  },
}));
// The provider as given, so its sendVerificationRequest is this file's own.
vi.mock('next-auth/providers/nodemailer', () => ({ default: (config: unknown) => config }));
vi.mock('./adapter', () => ({ SignupAdapter: () => ({}) }));
vi.mock('./oauth-providers', () => ({ buildOAuthProviders: () => [] }));
vi.mock('@/db/client', () => ({ getDb: () => ({}) }));
const env = vi.hoisted(() => ({
  organizerEmails: undefined as string | undefined,
  login: 'email' as 'email' | 'password',
}));
vi.mock('@/lib/env', () => ({
  getEnv: () => ({
    AUTH_URL: 'http://localhost:3000',
    AUTH_MAGIC_LINK_MAX_AGE_MINUTES: 15,
    ORGANIZER_EMAILS: env.organizerEmails,
    ORGANIZER_LOGIN: env.login,
  }),
}));
vi.mock('./magic-link-rate-limit', () => ({ consumeMagicLinkRateLimits: vi.fn(async () => {}) }));
vi.mock('./request-context', () => ({ getCurrentRequestIp: async () => null }));
vi.mock('./sign-in-email-locale', () => ({ signInEmailLocale: async () => 'en' }));
vi.mock('./login-code', () => ({
  issueLoginCode: vi.fn(async () => ({
    code: '000000',
    expiresAt: new Date(Date.now() + 600_000),
  })),
}));
vi.mock('@/email', () => ({ getEmailTransport: () => ({ send: vi.fn() }) }));
vi.mock('@/email/render', () => ({ renderEmail: async () => ({ html: '', text: '' }) }));
vi.mock('./magic-link-send', () => ({ sendMagicLinkEmail: vi.fn(async () => {}) }));
vi.mock('@/lib/activity', () => ({ recordActivityBestEffort: vi.fn(async () => {}) }));

type SendVerificationRequest = (params: {
  identifier: string;
  url: string;
  expires: Date;
}) => Promise<void>;

/** The magic-link provider's own `sendVerificationRequest`, from the real config. */
async function sendVerificationRequest(): Promise<SendVerificationRequest> {
  await import('./config');
  const config = nextAuth.build?.();
  const provider = config?.providers[0] as unknown as {
    sendVerificationRequest: SendVerificationRequest;
  };
  return provider.sendVerificationRequest;
}

/** A link shaped as Auth.js hands it over, its callback made absolute. */
function link(callbackPath: string): string {
  const params = new URLSearchParams({
    callbackUrl: `http://localhost:3000${callbackPath}`,
    token: 'not-a-real-token',
    email: 'pat@example.com',
  });
  return `http://localhost:3000/api/auth/callback/nodemailer?${params}`;
}

beforeEach(() => {
  env.organizerEmails = undefined;
  vi.mocked(recordActivityBestEffort).mockClear();
  vi.mocked(sendMagicLinkEmail).mockClear();
  vi.mocked(issueLoginCode).mockClear();
});

describe('sendVerificationRequest', () => {
  it.each([
    [`${NEW_SIGNUP_PATH}?manual=1`, 'new_signup'],
    [consentPath('abc'), 'connect'],
    ['/app/settings', 'other'],
  ])('records where a link back to %s is headed as next: %s', async (callback, next) => {
    const send = await sendVerificationRequest();
    await send({
      identifier: 'pat@example.com',
      url: link(callback),
      expires: new Date(Date.now() + 15 * 60_000),
    });
    expect(recordActivityBestEffort).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({
        eventType: 'auth.magic_link_sent',
        payload: expect.objectContaining({ emailDomain: 'example.com', next }),
      }),
    );
  });
});

describe('ORGANIZER_EMAILS', () => {
  const expires = () => new Date(Date.now() + 15 * 60_000);

  it('sends the link and a code to a listed address, in any case', async () => {
    env.organizerEmails = 'pat@example.com';
    const send = await sendVerificationRequest();
    await send({ identifier: 'Pat@Example.com', url: link('/app'), expires: expires() });
    expect(sendMagicLinkEmail).toHaveBeenCalledOnce();
    expect(issueLoginCode).toHaveBeenCalledOnce();
  });

  it('sends no email and issues no login code to an address that is not listed', async () => {
    env.organizerEmails = 'pat@example.com';
    const send = await sendVerificationRequest();
    // Resolves as a send does, so the person is shown "check your email".
    await expect(
      send({ identifier: 'sam@example.com', url: link('/app'), expires: expires() }),
    ).resolves.toBeUndefined();
    expect(sendMagicLinkEmail).not.toHaveBeenCalled();
    expect(issueLoginCode).not.toHaveBeenCalled();
    expect(recordActivityBestEffort).not.toHaveBeenCalled();
  });

  describe('signIn callback', () => {
    type SignIn = NonNullable<NonNullable<NextAuthConfig['callbacks']>['signIn']>;
    async function signInCallback(): Promise<SignIn> {
      await import('./config');
      const callback = nextAuth.build?.().callbacks?.signIn;
      if (!callback) throw new Error('no signIn callback');
      return callback;
    }
    const google = { provider: 'google', type: 'oidc', providerAccountId: '1' } as never;

    it('refuses a Google user who is not listed', async () => {
      env.organizerEmails = 'pat@example.com';
      const signIn = await signInCallback();
      await expect(
        signIn({ user: { id: 'u', email: 'sam@example.com' }, account: google }),
      ).resolves.toBe(false);
    });

    it('admits a listed Google user, and anyone while no list is set', async () => {
      const signIn = await signInCallback();
      env.organizerEmails = 'pat@example.com';
      await expect(
        signIn({ user: { id: 'u', email: 'PAT@example.com' }, account: google }),
      ).resolves.toBe(true);
      env.organizerEmails = undefined;
      await expect(
        signIn({ user: { id: 'u', email: 'sam@example.com' }, account: google }),
      ).resolves.toBe(true);
    });

    it('lets the first step of an email sign-in through, since no email goes to an unlisted address', async () => {
      env.organizerEmails = 'pat@example.com';
      const signIn = await signInCallback();
      await expect(
        signIn({
          user: { id: 'u', email: 'sam@example.com' },
          email: { verificationRequest: true },
        }),
      ).resolves.toBe(true);
    });

    it('refuses the link redemption of an address that is not listed', async () => {
      env.organizerEmails = 'pat@example.com';
      const signIn = await signInCallback();
      await expect(
        signIn({
          user: { id: 'u', email: 'sam@example.com' },
          account: { provider: 'nodemailer' } as never,
        }),
      ).resolves.toBe(false);
    });
  });
});

describe('ORGANIZER_LOGIN=password', () => {
  it('sends no sign-in email, issues no code and charges nothing, for any address', async () => {
    env.login = 'password';
    try {
      const send = await sendVerificationRequest();
      await expect(
        send({
          identifier: 'pat@example.com',
          url: link('/app'),
          expires: new Date(Date.now() + 600_000),
        }),
      ).rejects.toThrow('email sign-in is turned off');
      expect(sendMagicLinkEmail).not.toHaveBeenCalled();
      expect(issueLoginCode).not.toHaveBeenCalled();
    } finally {
      env.login = 'email';
    }
  });
});

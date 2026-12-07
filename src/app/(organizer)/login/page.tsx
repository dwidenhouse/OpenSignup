import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { safeCallbackUrl } from '@/auth/callback-url';
import { signIn } from '@/auth/config';
import { passwordLoginEnabled } from '@/auth/login-mode';
import { passwordLogin } from '@/auth/password-login';
import { signInDestination } from '@/auth/sign-in-destination';
import { redeemLoginCodeGuarded } from '@/auth/login-code-guesses';
import { getOrganizerSession } from '@/auth/session';
import { getEnabledOAuthProviders } from '@/auth/oauth-providers';
import { getCurrentRequestIp } from '@/auth/request-context';
import { CenteredPageFrame } from '@/components/centered-page-frame';
import { FormError } from '@/components/ui/form-error';
import { getDb } from '@/db/client';
import { signInLocale } from '@/i18n/locale';
import { getServerTranslator } from '@/i18n/server';
import { RateLimits, chargeRateLimit, ipSubject } from '@/lib/rate-limit';
import { INSTANCE_NAME } from '@/lib/site-config';
import { withSiteName } from '@/lib/tab-title';
import { EmailSchema } from '@/schemas/common';
import { codeRefusal } from './code-refusal';
import { LoginForm, type CodeActionResult, type LoginActionResult } from './login-form';
import { loginFormText, loginPageText, loginTabTitle, passwordFormText } from './login-text';
import { OAuthButtons } from './oauth-buttons';
import { PasswordForm, type PasswordActionResult } from './password-form';
import { requestMagicLink } from './request-magic-link';

// The tab title, with the site name after it. Next applies the root layout's
// title template only to the segments below the layout's own, and this page
// shares its segment with that layout (./layout.tsx), so it writes the site
// name in itself, the way the template does for every other page.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}): Promise<Metadata> {
  const t = getServerTranslator(signInLocale(), 'auth');
  const destination = signInDestination((await searchParams).callbackUrl);
  return {
    title: { absolute: withSiteName(loginTabTitle(t, destination), INSTANCE_NAME) },
    robots: { index: false },
  };
}

// Force dynamic so the layout's and generateMetadata's signInLocale() (→ getEnv())
// run at request time, not during `next build` where server env is absent, as
// the check and confirm pages do.
export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string | string[] }>;
}) {
  const params = await searchParams;
  const session = await getOrganizerSession();
  const callbackUrl = safeCallbackUrl(params.callbackUrl);
  if (session) redirect(callbackUrl);

  const passwordMode = passwordLoginEnabled();
  const oauthProviders = getEnabledOAuthProviders();
  const locale = signInLocale();
  const t = getServerTranslator(locale, 'auth');
  // Worded from the path sign-in goes back to, never from the rest of the query.
  const text = loginPageText(t, {
    destination: signInDestination(callbackUrl),
    instance: INSTANCE_NAME,
    withProviders: oauthProviders.length > 0,
    password: passwordMode,
  });

  async function handle(formData: FormData): Promise<LoginActionResult> {
    'use server';
    // No link and no code in password mode: nothing is sent, nothing is charged.
    if (passwordMode) return { ok: false, reason: 'send_failed' };
    const raw = String(formData.get('email') ?? '').trim();
    const parsed = EmailSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, reason: 'invalid_email' };
    return requestMagicLink(signIn, { email: parsed.data, callbackUrl });
  }

  async function redeem(formData: FormData): Promise<CodeActionResult> {
    'use server';
    if (passwordMode) return { ok: false, reason: 'wrong' };
    const email = EmailSchema.safeParse(String(formData.get('email') ?? ''));
    const code = String(formData.get('code') ?? '');
    if (!email.success) return { ok: false, reason: 'no_email' };
    const db = getDb();
    // IP first so one client cannot burn a victim's per-email allowance.
    if (
      (await chargeRateLimit(
        db,
        RateLimits.loginCodePerIp,
        ipSubject(await getCurrentRequestIp()),
      )) !== null ||
      (await chargeRateLimit(db, RateLimits.loginCodePerEmail, email.data)) !== null
    ) {
      return { ok: false, reason: 'rate_limited' };
    }
    const result = await redeemLoginCodeGuarded(db, { email: email.data, code });
    if (!result.ok) return { ok: false, reason: codeRefusal(result.error) };
    // The browser must make a real top-level navigation to this URL: Auth.js
    // sets the session cookie on its 302, and a redirect() from inside a
    // server action is followed by the framework's own fetch, which drops
    // that cookie on the floor. Handing the URL back is what clicking the
    // emailed link does, to the browser that just proved it holds the code.
    return { ok: true, url: result.value };
  }

  // A server action, so Next checks the request's Origin against the host
  // before it runs: that is this form's CSRF protection. The address and
  // password never go in a URL.
  async function signInWithPassword(formData: FormData): Promise<PasswordActionResult> {
    'use server';
    if (!passwordLoginEnabled()) return { ok: false, reason: 'invalid' };
    const email = EmailSchema.safeParse(String(formData.get('email') ?? '').trim());
    if (!email.success) return { ok: false, reason: 'invalid' };
    const result = await passwordLogin(getDb(), {
      email: email.data,
      password: String(formData.get('password') ?? ''),
      ip: await getCurrentRequestIp(),
      // Already through safeCallbackUrl (src/auth/callback-url.ts).
      callbackPath: callbackUrl,
    });
    // The browser makes the top-level navigation to this URL, as it does for
    // a code (see `redeem`): Auth.js sets the session cookie on its 302.
    return result.ok ? { ok: true, url: result.url } : { ok: false, reason: result.reason };
  }

  return (
    <CenteredPageFrame gap="gap-8" locale={locale}>
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">{text.heading}</h1>
        {text.connect ? <p>{text.connect}</p> : null}
        <p className="text-ink-muted">{text.intro}</p>
      </div>
      {params.error ? (
        <FormError>
          {params.error === 'Verification' ? t('login.linkInvalid') : t('login.failed')}
        </FormError>
      ) : null}
      <OAuthButtons providers={oauthProviders} callbackUrl={callbackUrl} t={t} />
      {passwordMode ? (
        <PasswordForm action={signInWithPassword} text={passwordFormText(t)} />
      ) : (
        <LoginForm
          action={handle}
          redeem={redeem}
          callbackUrl={callbackUrl}
          text={loginFormText(t)}
        />
      )}
    </CenteredPageFrame>
  );
}

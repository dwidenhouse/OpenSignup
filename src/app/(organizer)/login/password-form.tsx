'use client';

import { useState, useTransition } from 'react';
import { Spinner } from '@/components/ui/spinner';
import type { PasswordFormText } from './login-text';

/**
 * Why a password didn't sign in. `invalid` is every way of being wrong (the
 * server does not say which), `rate_limited` too many tries, `failed` a
 * request that didn't come back.
 */
export type PasswordErrorReason = 'invalid' | 'rate_limited' | 'failed';
export type PasswordActionResult =
  | { ok: true; url: string }
  | { ok: false; reason: PasswordErrorReason };

type Props = {
  action: (formData: FormData) => Promise<PasswordActionResult>;
  text: PasswordFormText;
};

/**
 * The organizer sign-in form of an instance with `ORGANIZER_LOGIN=password`.
 * The server action it calls is a Next server action, so Next's own
 * origin check is what protects the POST from cross-site requests.
 */
export function PasswordForm({ action, text }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState<PasswordErrorReason | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (formData: FormData) => {
    if (pending) return;
    setReason(null);
    startTransition(async () => {
      let result: PasswordActionResult;
      try {
        result = await action(formData);
      } catch {
        result = { ok: false, reason: 'failed' };
      }
      if (result.ok) {
        // A full navigation, so the sign-in cookie Auth.js sets on the way lands here.
        window.location.assign(result.url);
        return;
      }
      setPassword('');
      setReason(result.reason);
    });
  };

  const field =
    'w-full rounded-lg border border-surface-sunk bg-white px-4 py-3 text-base shadow-sm transition focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand';
  return (
    <form action={submit} className="space-y-4" noValidate>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">{text.email}</span>
        <input
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="username"
          inputMode="email"
          placeholder={text.emailPlaceholder}
          className={field}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">{text.password}</span>
        <input
          type="password"
          name="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
          aria-invalid={reason ? true : undefined}
          aria-describedby={reason ? 'password-error' : undefined}
          className={field}
        />
      </label>
      <button
        type="submit"
        aria-disabled={pending}
        aria-busy={pending}
        className="relative w-full rounded-lg bg-brand px-5 py-3 font-medium text-white transition-colors duration-180 ease-emphasized hover:bg-brand-hover"
      >
        {pending ? (
          <span className="inline-flex items-center justify-center gap-2">
            <Spinner />
            <span>{text.submitting}</span>
          </span>
        ) : (
          text.submit
        )}
      </button>
      <p
        id="password-error"
        role={reason ? 'alert' : undefined}
        className="min-h-[1.2em] text-xs text-danger"
      >
        {reason ? text.errors[reason] : null}
      </p>
    </form>
  );
}

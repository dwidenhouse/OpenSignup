import { getEnv } from '@/lib/env';

/**
 * Whether organizers sign in with a password (`ORGANIZER_LOGIN=password`)
 * rather than an emailed link or code. In password mode no path sends a
 * sign-in email or accepts a code; each one asks this and refuses.
 */
export function passwordLoginEnabled(): boolean {
  return getEnv().ORGANIZER_LOGIN === 'password';
}

/** Thrown by the email sign-in paths when password mode has turned them off. */
export class EmailSignInDisabled extends Error {
  constructor() {
    super('email sign-in is turned off (ORGANIZER_LOGIN=password)');
  }
}

export function assertEmailSignInEnabled(): void {
  if (passwordLoginEnabled()) throw new EmailSignInDisabled();
}

import { NextResponse, type NextRequest } from 'next/server';
import { handlers } from '@/auth/config';
import { passwordLoginEnabled } from '@/auth/login-mode';
import { isPasswordSignInProof } from '@/auth/password-login';
import { getEnv } from '@/lib/env';

const EMAIL_CALLBACK = '/callback/nodemailer';

/**
 * In password mode the Auth.js email provider stays registered only because
 * a password sign-in ends at its callback. Asking it to email a link is
 * a 404, and its callback serves only a token `createPasswordSignInUrl` made.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  if (passwordLoginEnabled() && url.pathname.endsWith(EMAIL_CALLBACK)) {
    const token = url.searchParams.get('token') ?? '';
    const proof = url.searchParams.get('proof') ?? '';
    if (!token || !isPasswordSignInProof(token, proof)) {
      return NextResponse.redirect(new URL('/login?error=Verification', getEnv().AUTH_URL));
    }
  }
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  if (passwordLoginEnabled() && new URL(request.url).pathname.includes('/signin/nodemailer')) {
    return new NextResponse(null, { status: 404 });
  }
  return handlers.POST(request);
}

import { Cormorant_Garamond, Source_Sans_3 } from 'next/font/google';
import localFont from 'next/font/local';

export const inter = localFont({
  src: [
    { path: './fonts/InterVariable.ttf', style: 'normal', weight: '100 900' },
    { path: './fonts/InterVariable-Italic.ttf', style: 'italic', weight: '100 900' },
  ],
  variable: '--font-inter',
  display: 'swap',
});

// The Christmas and Simple church themes' fonts (globals.css picks them with
// `--font-display` and `--font-body`). Self-hosted at build time, so no
// request goes to Google when a page loads.
export const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['600', '700'],
  style: 'normal',
  variable: '--font-cormorant',
  display: 'swap',
});

export const cormorantItalic = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500'],
  style: 'italic',
  variable: '--font-cormorant-italic',
  display: 'swap',
});

export const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-source-sans',
  display: 'swap',
});

import type { ThemeId } from '@/lib/themes';

const GOLD = '#d4af55';
const NAVY = '#0f1d36';

/** The verse on the Christmas header, King James Version. Kept in English in every language. */
export const CHRISTMAS_VERSE =
  'For unto you is born this day in the city of David a Saviour, which is Christ the Lord.';
const QUOTED_VERSE = `\u201C${CHRISTMAS_VERSE}\u201D`;
export const CHRISTMAS_VERSE_REF = 'Luke 2:11';

/**
 * Decoration at the top of a signup's public page, by theme: a night sky with
 * the star of Bethlehem, hills, a stable and Luke 2:11 for `christmas`; a thin
 * gold rule with a small star for `church`; nothing for `classic`. All art is
 * `aria-hidden`; the verse is real text. Never shown on the embed or on paper.
 */
export function ThemeHeader({ theme }: { theme: ThemeId }) {
  if (theme === 'christmas') return <ChristmasHeader />;
  if (theme === 'church') return <ChurchDivider />;
  return null;
}

function ChurchDivider() {
  return (
    <div
      aria-hidden="true"
      data-theme-header="church"
      className="container-tight flex items-center gap-3 pt-6 print:hidden"
    >
      <span className="h-px flex-1" style={{ background: '#e3d3ae' }} />
      <svg width="14" height="14" viewBox="0 0 74 74">
        <path d="M37 4 L43 31 L70 37 L43 43 L37 70 L31 43 L4 37 L31 31 Z" fill={GOLD} />
      </svg>
      <span className="h-px flex-1" style={{ background: '#e3d3ae' }} />
    </div>
  );
}

function ChristmasHeader() {
  return (
    <header
      data-theme-header="christmas"
      className="relative overflow-hidden px-5 pt-8 print:hidden"
      style={{ background: NAVY, color: '#f5ecd6' }}
    >
      <svg
        aria-hidden="true"
        className="absolute left-0 top-0 h-[250px] w-full"
        viewBox="0 0 390 250"
        preserveAspectRatio="xMidYMin slice"
      >
        <g fill="#f5ecd6" opacity="0.7">
          <circle cx="30" cy="60" r="1.2" />
          <circle cx="70" cy="110" r="1" />
          <circle cx="120" cy="40" r="1.4" />
          <circle cx="160" cy="95" r="0.9" />
          <circle cx="250" cy="30" r="1.1" />
          <circle cx="300" cy="80" r="1.3" />
          <circle cx="350" cy="50" r="1" />
          <circle cx="365" cy="130" r="1.2" />
          <circle cx="210" cy="125" r="0.8" />
          <circle cx="95" cy="160" r="1" />
          <circle cx="20" cy="140" r="0.9" />
          <circle cx="330" cy="160" r="0.8" />
        </g>
      </svg>
      <div className="relative flex justify-center">
        <svg aria-hidden="true" width="74" height="74" viewBox="0 0 74 74">
          <g stroke={GOLD} strokeWidth="1.2" strokeLinecap="round" opacity="0.55">
            <line x1="37" y1="2" x2="37" y2="20" />
            <line x1="37" y1="54" x2="37" y2="72" />
            <line x1="2" y1="37" x2="20" y2="37" />
            <line x1="54" y1="37" x2="72" y2="37" />
            <line x1="14" y1="14" x2="25" y2="25" />
            <line x1="49" y1="49" x2="60" y2="60" />
            <line x1="60" y1="14" x2="49" y2="25" />
            <line x1="25" y1="49" x2="14" y2="60" />
          </g>
          <path d="M37 18 L41 33 L56 37 L41 41 L37 56 L33 41 L18 37 L33 33 Z" fill={GOLD} />
        </svg>
      </div>
      <blockquote className="relative mx-auto mt-3 max-w-xl text-center">
        <p className="font-display text-xl italic leading-snug">{QUOTED_VERSE}</p>
        <footer className="mt-1.5 text-xs uppercase tracking-[0.12em]" style={{ color: '#c9b98f' }}>
          {CHRISTMAS_VERSE_REF}
        </footer>
      </blockquote>
      <div aria-hidden="true" className="relative -mx-5 mt-3.5 h-[92px]">
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 390 92"
          preserveAspectRatio="none"
        >
          <path
            d="M0 70 C60 40 120 52 170 60 C220 68 260 36 320 44 C350 48 372 56 390 62 L390 92 L0 92 Z"
            fill="#1b2d4f"
          />
        </svg>
        <svg
          className="absolute bottom-[10px] h-11 w-12 -translate-x-1/2"
          style={{ left: '67%' }}
          viewBox="238 38 48 44"
        >
          <path
            d="M238 60 L262 38 L286 60 Z"
            fill={NAVY}
            stroke={GOLD}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect x="244" y="60" width="36" height="20" fill={NAVY} stroke={GOLD} strokeWidth="1.2" />
          <rect x="257" y="66" width="10" height="14" fill={GOLD} opacity="0.85" />
        </svg>
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 390 92"
          preserveAspectRatio="none"
        >
          <path
            d="M0 80 C80 66 150 74 230 78 C300 82 350 72 390 76 L390 92 L0 92 Z"
            fill="#fbf6ec"
          />
        </svg>
      </div>
    </header>
  );
}

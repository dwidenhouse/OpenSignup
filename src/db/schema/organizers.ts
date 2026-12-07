import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Organizers are the user table. Column names match Auth.js DefaultSchema
 * conventions (`name`, `emailVerified`, `image`) so the Drizzle adapter
 * can use this table directly. Our extra columns coexist without affecting
 * the adapter.
 */
export const organizers = pgTable(
  'organizers',
  {
    id: text('id').primaryKey(),
    name: text('name'),
    email: text('email').notNull().unique(),
    emailVerified: timestamp('email_verified', { withTimezone: true, mode: 'date' }),
    image: text('image'),
    // signup-specific
    defaultWorkspaceId: text('default_workspace_id'),
    // The organizer's language, or null for none (#626): set when the account
    // is created (#627, `newOrganizerLocale`: the browser's top language if it
    // has shipped and isn't English, on an instance without DEFAULT_LOCALE),
    // and changed in account Settings, never worked out again. Read as stored,
    // never checked on the way out: `resolveLocale` decides which
    // language applies and passes over one that hasn't shipped, so a stored
    // value that stops shipping can't break sign-in.
    locale: text('locale'),
    // The look of the organizer's admin pages: a theme id from
    // `src/lib/themes.ts`, or null for classic. Validated on the way in
    // (`updateOrganizerTheme`), and read through `parseTheme`, so a stale
    // value shows as classic.
    theme: text('theme'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastActiveAt: timestamp('last_active_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    emailIdx: index('organizers_email_idx').on(t.email),
  }),
);

import { describe, expect, it, vi } from 'vitest';

// The list is passed in below; this stands in for the server env.
vi.mock('@/lib/env', () => ({ getEnv: () => ({}) }));

import { isOrganizerEmailAllowed, parseOrganizerAllowlist } from './organizer-allowlist';

describe('parseOrganizerAllowlist', () => {
  it.each([[undefined], [''], ['   '], [' , ,']])('reads %j as no list', (raw) => {
    expect(parseOrganizerAllowlist(raw)).toBeNull();
  });

  it('trims, lower-cases and drops blank entries', () => {
    expect(parseOrganizerAllowlist(' Pat@Example.com ,, lee@example.com,')).toEqual(
      new Set(['pat@example.com', 'lee@example.com']),
    );
  });
});

describe('isOrganizerEmailAllowed', () => {
  it('lets anyone in while no list is set', () => {
    expect(isOrganizerEmailAllowed('anyone@example.com', undefined)).toBe(true);
    expect(isOrganizerEmailAllowed(null, '')).toBe(true);
  });

  it('lets in only listed addresses, whatever their case', () => {
    const list = 'pat@example.com, Lee@Example.com';
    expect(isOrganizerEmailAllowed('PAT@example.com', list)).toBe(true);
    expect(isOrganizerEmailAllowed(' lee@example.com ', list)).toBe(true);
    expect(isOrganizerEmailAllowed('sam@example.com', list)).toBe(false);
    expect(isOrganizerEmailAllowed('pat@example.com.evil.test', list)).toBe(false);
  });

  it('refuses a missing address once a list is set', () => {
    expect(isOrganizerEmailAllowed(null, 'pat@example.com')).toBe(false);
    expect(isOrganizerEmailAllowed(undefined, 'pat@example.com')).toBe(false);
  });
});

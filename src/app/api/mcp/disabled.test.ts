import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// None of these may be reached while MCP_ENABLED=false.
const resolve = vi.fn();
vi.mock('@/auth/bearer', () => ({ resolveBearerActor: (...a: unknown[]) => resolve(...a) }));
const getDb = vi.fn(() => ({}) as unknown);
vi.mock('@/db/client', () => ({ getDb: () => getDb() }));
const handle = vi.fn();
vi.mock('@/oauth/instance', () => ({
  getProvider: async () => ({ callback: () => handle }),
}));
vi.mock('@/lib/env', () => ({ getEnv: () => ({ AUTH_URL: 'https://signup.example.org' }) }));

beforeEach(() => {
  vi.stubEnv('MCP_ENABLED', 'false');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('MCP_ENABLED=false', () => {
  it('answers /api/mcp with 404 before any token or database work', async () => {
    const { GET, POST } = await import('./route');
    expect(GET().status).toBe(404);
    const r = await POST(
      new Request('https://x.test/api/mcp', { method: 'POST', body: '{}' }),
    );
    expect(r.status).toBe(404);
    expect(resolve).not.toHaveBeenCalled();
    expect(getDb).not.toHaveBeenCalled();
  });

  it.each([
    '/api/oauth/token',
    '/api/oauth/authorize',
    '/.well-known/oauth-authorization-server',
    '/.well-known/openid-configuration',
  ])('answers %s with 404 without reaching the provider', async (path) => {
    const { handleOAuthRequest } = await import('@/oauth/handler');
    const r = await handleOAuthRequest(new Request(`https://signup.example.org${path}`), {});
    expect(r.status).toBe(404);
    expect(handle).not.toHaveBeenCalled();
    expect(getDb).not.toHaveBeenCalled();
  });

  it('answers the protected-resource metadata with 404', async () => {
    const { GET, OPTIONS } = await import('@/app/.well-known/oauth-protected-resource/[[...path]]/route');
    const url = 'https://signup.example.org/.well-known/oauth-protected-resource/api/mcp';
    expect(GET(new Request(url)).status).toBe(404);
    expect(OPTIONS().status).toBe(404);
  });

  it('still serves the metadata when it is on', async () => {
    vi.stubEnv('MCP_ENABLED', 'true');
    const { GET } = await import('@/app/.well-known/oauth-protected-resource/[[...path]]/route');
    const url = 'https://signup.example.org/.well-known/oauth-protected-resource/api/mcp';
    expect((await GET(new Request(url))).status).toBe(200);
  });
});

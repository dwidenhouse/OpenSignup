import { afterEach, describe, expect, it, vi } from 'vitest';
import { mcpDisabledResponse, mcpEnabled } from './mcp-enabled';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('mcpEnabled', () => {
  it.each([
    [undefined, true],
    ['', true],
    ['true', true],
    ['false', false],
  ])('reads MCP_ENABLED=%j as %s', (value, expected) => {
    if (value === undefined) vi.stubEnv('MCP_ENABLED', undefined as never);
    else vi.stubEnv('MCP_ENABLED', value);
    expect(mcpEnabled()).toBe(expected);
  });

  it('answers 404', () => {
    expect(mcpDisabledResponse().status).toBe(404);
  });
});

/**
 * Whether the MCP endpoint and the OAuth server behind it are served: on
 * unless `MCP_ENABLED=false`. Read from `process.env` on each call rather than
 * through `getEnv()`, so a route can answer 404 without the rest of the server
 * env being present; `parseEnv` still rejects any value but `true` or `false`.
 */
export function mcpEnabled(): boolean {
  return process.env.MCP_ENABLED?.trim() !== 'false';
}

/** The answer for an MCP or OAuth address while it is switched off. */
export function mcpDisabledResponse(): Response {
  return new Response(null, { status: 404 });
}

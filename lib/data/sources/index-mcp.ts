import { createMCPClient, type MCPClient } from '@ai-sdk/mcp';
import { config } from '../../config';

let clientPromise: Promise<MCPClient> | undefined;

/** Lazily connect to the Index MCP server. Returns undefined when not configured. */
export async function getIndexClient(): Promise<MCPClient | undefined> {
  if (!config.index.url) return undefined;
  clientPromise ??= createMCPClient({
    transport: {
      type: 'http',
      url: config.index.url,
      headers: config.index.token ? { Authorization: `Bearer ${config.index.token}` } : undefined,
      redirect: 'error',
    },
  }).catch((err) => {
    clientPromise = undefined;
    throw err;
  });
  return clientPromise;
}

/** All Index MCP tools, exposed directly to the agent so it can query dashboards ad hoc. */
export async function getIndexTools() {
  try {
    const client = await getIndexClient();
    return client ? await client.tools() : {};
  } catch (err) {
    console.warn('[index-mcp] unavailable, continuing without it:', (err as Error).message);
    return {};
  }
}

/**
 * Call the first Index tool whose name matches `pattern` (e.g. /leading.?indicator/i).
 * Tool names on the Index server aren't fixed yet, so we discover instead of hardcoding.
 * Returns parsed JSON (or text) from the tool result, or undefined.
 */
export async function callIndexTool(pattern: RegExp, args: Record<string, unknown>) {
  const client = await getIndexClient();
  if (!client) return undefined;
  const { tools } = await client.listTools();
  const match = tools.find((t) => pattern.test(t.name) || pattern.test(t.description ?? ''));
  if (!match) return undefined;
  const result = await client.callTool({ name: match.name, arguments: args });
  if ('structuredContent' in result && result.structuredContent) return result.structuredContent;
  const content = 'content' in result ? (result.content as Array<{ type: string; text?: string }>) : [];
  const text = content.find((c) => c.type === 'text')?.text;
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

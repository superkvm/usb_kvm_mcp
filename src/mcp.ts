import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { SERVER_INFO, type JsonRpcRequest } from './protocol.js';
import type { PageRuntime } from './runtime.js';
import { TOOL_NAMES, TOOLS } from './tools.js';

const sessions = new Set<string>();

function sendJson(res: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type, accept, mcp-session-id, mcp-protocol-version',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Expose-Headers': 'mcp-session-id',
    ...extraHeaders,
  });
  res.end(payload);
}

function rpcError(id: JsonRpcRequest['id'], code: number, message: string) {
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}

function rpcResult(id: JsonRpcRequest['id'], result: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function toolError(message: string) {
  return {
    content: [{ type: 'text', text: message }],
    isError: true,
  };
}

function toolOk(data: unknown, extraContent: Array<Record<string, unknown>> = []) {
  const text = JSON.stringify(data);
  return {
    content: extraContent.length > 0 ? extraContent : [{ type: 'text', text }],
    structuredContent: data,
  };
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

function toolTimeoutMs(name: string, args: Record<string, unknown>): number {
  if (name === 'type_text') return 60000;
  if (name === 'screenshot') return 10000;
  if (name === 'capture_video' || name === 'capture_audio' || name === 'capture_av') {
    const duration = Math.max(0.5, Number(args.duration || 1));
    const extra = name === 'capture_av' ? duration * 1000 : 0;
    return Math.min(120000, duration * 1000 + extra + 20000);
  }
  return 15000;
}

async function callTool(
  runtime: PageRuntime,
  name: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  const result = (await runtime.call(name, args, toolTimeoutMs(name, args))) as Record<string, unknown>;

  if (name === 'screenshot') {
    const data = String(result.data || '');
    const mimeType = String(result.mimeType || 'image/jpeg');
    const meta = { ...result };
    delete meta.data;
    return {
      content: [{ type: 'image', data, mimeType }],
      structuredContent: meta,
    };
  }

  return toolOk(result);
}

export async function handleMcp(
  req: IncomingMessage,
  res: ServerResponse,
  runtime: PageRuntime,
): Promise<void> {
  if (req.method === 'OPTIONS') {
    sendJson(res, 204, {});
    return;
  }

  if (req.method === 'GET') {
    res.writeHead(405, { Allow: 'POST, DELETE, OPTIONS' });
    res.end();
    return;
  }

  if (req.method === 'DELETE') {
    const sessionId = String(req.headers['mcp-session-id'] || '');
    if (sessionId) sessions.delete(sessionId);
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*' });
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'method not allowed' });
    return;
  }

  let message: JsonRpcRequest;
  try {
    message = JSON.parse(await readBody(req)) as JsonRpcRequest;
  } catch {
    sendJson(res, 400, { error: 'malformed payload' });
    return;
  }

  if (message.method === 'initialize') {
    const sessionId = randomUUID();
    sessions.add(sessionId);
    sendJson(
      res,
      200,
      rpcResult(message.id, {
        protocolVersion: '2025-06-18',
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
      }),
      { 'Mcp-Session-Id': sessionId },
    );
    return;
  }

  if (message.method === 'notifications/initialized') {
    res.writeHead(202, { 'Access-Control-Allow-Origin': '*' });
    res.end();
    return;
  }

  const sessionId = String(req.headers['mcp-session-id'] || '');
  if (!sessionId || !sessions.has(sessionId)) {
    sendJson(res, 200, rpcError(message.id, 0, `method "${message.method}" is invalid during session initialization`));
    return;
  }

  if (message.method === 'ping') {
    sendJson(res, 200, rpcResult(message.id, {}));
    return;
  }

  if (message.method === 'tools/list') {
    sendJson(res, 200, rpcResult(message.id, { tools: TOOLS }));
    return;
  }

  if (message.method === 'tools/call') {
    const params = (message.params || {}) as { name?: string; arguments?: Record<string, unknown> };
    const name = params.name || '';
    if (!TOOL_NAMES.has(name)) {
      sendJson(res, 200, rpcError(message.id, -32602, `unknown tool "${name}"`));
      return;
    }
    try {
      const result = await callTool(runtime, name, params.arguments || {});
      sendJson(res, 200, rpcResult(message.id, result));
    } catch (error) {
      sendJson(res, 200, rpcResult(message.id, toolError(error instanceof Error ? error.message : String(error))));
    }
    return;
  }

  sendJson(res, 200, rpcError(message.id, -32601, `method not found: ${message.method}`));
}

import type { IncomingMessage, ServerResponse } from 'node:http';

import { handleMcp } from './mcp.js';
import { MediaStore } from './media.js';
import {
  MCP_MEDIA_IN_PATH,
  MCP_MEDIA_PREFIX,
  MCP_PATH,
  MCP_POLL_PATH,
  MCP_REPLY_PATH,
  MCP_STREAM_IN_PATH,
} from './protocol.js';
import { PageRuntime } from './runtime.js';
import { StreamHub } from './streams.js';

export interface McpApp {
  runtime: PageRuntime;
  streams: StreamHub;
  media: MediaStore;
  handleHttp: (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;
}

const DEFAULT_PAGE_PORT = 50080;
const PAGE_PATHS = new Set([MCP_POLL_PATH, MCP_REPLY_PATH, MCP_STREAM_IN_PATH, MCP_MEDIA_IN_PATH]);

function requestBase(req: IncomingMessage): string {
  const host = req.headers.host || '127.0.0.1';
  const encrypted = Boolean((req.socket as { encrypted?: boolean }).encrypted);
  return `${encrypted ? 'https' : 'http'}://${host}`;
}

function headerValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return String(value[0] || '');
  return String(value || '');
}

function allowedPageOrigins(pagePort: number): Set<string> {
  return new Set([
    `http://127.0.0.1:${pagePort}`,
    `http://localhost:${pagePort}`,
  ]);
}

function requestPageOrigin(req: IncomingMessage): string {
  const origin = headerValue(req.headers.origin).trim().replace(/\/$/, '');
  if (origin) return origin;
  const referer = headerValue(req.headers.referer).trim();
  if (!referer) return '';
  try {
    const url = new URL(referer);
    return `${url.protocol}//${url.host}`;
  } catch {
    return '';
  }
}

function corsOrigin(req: IncomingMessage, pagePort: number): string {
  const origin = requestPageOrigin(req);
  return allowedPageOrigins(pagePort).has(origin) ? origin : '*';
}

function rejectPageOrigin(req: IncomingMessage, res: ServerResponse, pagePort: number): void {
  const payload = JSON.stringify({
    error: `MCP page origin must be http://127.0.0.1:${pagePort} or http://localhost:${pagePort}`,
  });
  res.writeHead(403, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': corsOrigin(req, pagePort),
  });
  res.end(payload);
}

function isAllowedPage(req: IncomingMessage, pagePort: number): boolean {
  return allowedPageOrigins(pagePort).has(requestPageOrigin(req));
}

export function createMcpApp(pagePort = DEFAULT_PAGE_PORT): McpApp {
  const runtime = new PageRuntime();
  const streams = new StreamHub(runtime);
  const media = new MediaStore();

  return {
    runtime,
    streams,
    media,
    async handleHttp(req, res) {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (req.method === 'OPTIONS' && url.pathname.startsWith('/mcp')) {
        if (PAGE_PATHS.has(url.pathname) && !isAllowedPage(req, pagePort)) {
          rejectPageOrigin(req, res, pagePort);
          return true;
        }
        res.writeHead(204, {
          'Access-Control-Allow-Origin': corsOrigin(req, pagePort),
          'Access-Control-Allow-Headers': 'content-type, accept, mcp-session-id, mcp-protocol-version, x-stream-kind',
          'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        });
        res.end();
        return true;
      }
      if (PAGE_PATHS.has(url.pathname) && !isAllowedPage(req, pagePort)) {
        rejectPageOrigin(req, res, pagePort);
        return true;
      }
      if (url.pathname === MCP_PATH) {
        await handleMcp(req, res, runtime);
        return true;
      }
      if (await runtime.handleHttp(req, res, url.pathname)) {
        return true;
      }
      if (url.pathname === MCP_MEDIA_IN_PATH) {
        await media.handleIn(req, res, requestBase(req));
        return true;
      }
      if (url.pathname.startsWith(MCP_MEDIA_PREFIX)) {
        media.handleGet(req, res, url.pathname.slice(MCP_MEDIA_PREFIX.length));
        return true;
      }
      if (url.pathname === '/mcp/stream/video') {
        streams.handle(req, res, 'video');
        return true;
      }
      if (url.pathname === '/mcp/stream/audio') {
        streams.handle(req, res, 'audio');
        return true;
      }
      if (url.pathname === '/mcp/stream/av') {
        streams.handle(req, res, 'av');
        return true;
      }
      if (url.pathname === '/mcp/health') {
        const body = JSON.stringify({
          ok: true,
          pageReady: runtime.isConnected(),
          mcp: `${requestBase(req)}${MCP_PATH}`,
          page: `http://127.0.0.1:${pagePort}/`,
        });
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*',
        });
        res.end(body);
        return true;
      }
      return false;
    },
  };
}

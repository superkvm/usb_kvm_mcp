import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import {
  MCP_POLL_PATH,
  MCP_REPLY_PATH,
  MCP_STREAM_IN_PATH,
  type RuntimeEvent,
  type RuntimeReply,
  type StreamControl,
} from './protocol.js';

type Pending = {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
};

type PollWaiter = {
  res: ServerResponse;
  timer: NodeJS.Timeout;
};

const PAGE_ALIVE_MS = 120000;
const POLL_WAIT_MS = 25000;

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type, accept, mcp-session-id, mcp-protocol-version, x-stream-kind',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  });
  res.end(payload);
}

const MAX_REPLY_BYTES = 16 * 1024 * 1024;
const MAX_STREAM_BYTES = 2 * 1024 * 1024;

async function readBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > maxBytes) {
      throw new Error('payload too large');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export class PageRuntime {
  private pending = new Map<string, Pending>();
  private events: RuntimeEvent[] = [];
  private waiters: PollWaiter[] = [];
  private streamListeners = new Set<(kind: string, mimeType: string, chunk: Buffer) => void>();
  private lastSeen = 0;

  isConnected(): boolean {
    return Date.now() - this.lastSeen < PAGE_ALIVE_MS;
  }

  onStream(listener: (kind: string, mimeType: string, chunk: Buffer) => void): () => void {
    this.streamListeners.add(listener);
    return () => this.streamListeners.delete(listener);
  }

  setStreamControl(control: Omit<StreamControl, 'type'>): void {
    this.enqueue({ type: 'stream_control', ...control });
  }

  async call(method: string, params: Record<string, unknown> = {}, timeoutMs = 15000): Promise<unknown> {
    if (!this.isConnected()) {
      throw new Error('Control page is not available. Open the SuperKVM page.');
    }

    const id = randomUUID();
    const command: RuntimeEvent = { type: 'command', id, method, params };

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`API timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.enqueue(command);
    });
  }

  async handleHttp(req: IncomingMessage, res: ServerResponse, pathname: string): Promise<boolean> {
    if (pathname === MCP_POLL_PATH && req.method === 'GET') {
      this.handlePoll(req, res);
      return true;
    }
    if (pathname === MCP_REPLY_PATH && req.method === 'POST') {
      await this.handleReply(req, res);
      return true;
    }
    if (pathname === MCP_STREAM_IN_PATH && req.method === 'POST') {
      await this.handleStreamIn(req, res);
      return true;
    }
    return false;
  }

  private enqueue(event: RuntimeEvent): void {
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      sendJson(waiter.res, 200, event);
      return;
    }
    if (event.type === 'stream_control') {
      this.events = this.events.filter((item) => item.type !== 'stream_control');
    }
    this.events.push(event);
  }

  private handlePoll(req: IncomingMessage, res: ServerResponse): void {
    this.lastSeen = Date.now();
    const next = this.events.shift();
    if (next) {
      sendJson(res, 200, next);
      return;
    }

    const waiter: PollWaiter = {
      res,
      timer: setTimeout(() => {
        this.waiters = this.waiters.filter((item) => item !== waiter);
        if (!res.headersSent) {
          res.writeHead(204, {
            'Cache-Control': 'no-store',
            'Access-Control-Allow-Origin': '*',
          });
          res.end();
        }
      }, POLL_WAIT_MS),
    };
    this.waiters.push(waiter);
    req.on('close', () => {
      clearTimeout(waiter.timer);
      this.waiters = this.waiters.filter((item) => item !== waiter);
    });
  }

  private async handleReply(req: IncomingMessage, res: ServerResponse): Promise<void> {
    this.lastSeen = Date.now();
    let message: RuntimeReply;
    try {
      message = JSON.parse((await readBody(req, MAX_REPLY_BYTES)).toString('utf8')) as RuntimeReply;
    } catch (error) {
      const tooLarge = error instanceof Error && error.message === 'payload too large';
      sendJson(res, tooLarge ? 413 : 400, { error: tooLarge ? 'payload too large' : 'malformed payload' });
      return;
    }

    const pending = this.pending.get(message.id);
    if (pending) {
      clearTimeout(pending.timer);
      this.pending.delete(message.id);
      if (message.ok) pending.resolve(message.result);
      else pending.reject(new Error(message.error || 'API call failed'));
    }
    sendJson(res, 200, { ok: true });
  }

  private async handleStreamIn(req: IncomingMessage, res: ServerResponse): Promise<void> {
    this.lastSeen = Date.now();
    const kindHeader = req.headers['x-stream-kind'];
    const kind = Array.isArray(kindHeader) ? kindHeader[0] : kindHeader;
    const mimeHeader = req.headers['content-type'];
    const mimeType = (Array.isArray(mimeHeader) ? mimeHeader[0] : mimeHeader) || 'application/octet-stream';
    if (kind !== 'video' && kind !== 'audio' && kind !== 'av') {
      sendJson(res, 400, { error: 'invalid stream kind' });
      return;
    }
    let chunk: Buffer;
    try {
      chunk = await readBody(req, MAX_STREAM_BYTES);
    } catch (error) {
      const tooLarge = error instanceof Error && error.message === 'payload too large';
      sendJson(res, tooLarge ? 413 : 400, { error: tooLarge ? 'payload too large' : 'malformed payload' });
      return;
    }
    for (const listener of this.streamListeners) listener(kind, mimeType, chunk);
    sendJson(res, 200, { ok: true });
  }
}

import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

const TTL_MS = 2 * 60 * 1000;
const MAX_BYTES = 32 * 1024 * 1024;
const MAX_STORE_BYTES = 64 * 1024 * 1024;

interface MediaFile {
  mimeType: string;
  buf: Buffer;
  expires: number;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readBody(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BYTES) {
      throw new Error('media too large');
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

export class MediaStore {
  private files = new Map<string, MediaFile>();

  put(mimeType: string, buf: Buffer): string {
    this.gc();
    const id = randomUUID();
    this.files.set(id, { mimeType, buf, expires: Date.now() + TTL_MS });
    this.evictOverflow();
    return id;
  }

  async handleIn(req: IncomingMessage, res: ServerResponse, publicBase: string): Promise<void> {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'content-type',
      });
      res.end();
      return;
    }
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'method not allowed' });
      return;
    }
    try {
      const mimeHeader = req.headers['content-type'];
      const mimeType = (Array.isArray(mimeHeader) ? mimeHeader[0] : mimeHeader) || 'application/octet-stream';
      const buf = await readBody(req);
      if (buf.length === 0) {
        sendJson(res, 400, { error: 'empty media' });
        return;
      }
      const id = this.put(mimeType, buf);
      sendJson(res, 200, {
        ok: true,
        id,
        url: `${publicBase}/mcp/media/${id}`,
        mimeType,
        size: buf.length,
      });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : String(error) });
    }
  }

  handleGet(req: IncomingMessage, res: ServerResponse, id: string): void {
    this.gc();
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
      });
      res.end();
      return;
    }
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'method not allowed' });
      return;
    }
    const file = this.files.get(id);
    if (!file) {
      sendJson(res, 404, { error: 'media not found' });
      return;
    }
    res.writeHead(200, {
      'Content-Type': file.mimeType,
      'Content-Length': file.buf.length,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    res.end(file.buf);
  }

  private gc(): void {
    const now = Date.now();
    for (const [id, file] of this.files) {
      if (file.expires <= now) this.files.delete(id);
    }
  }

  private evictOverflow(): void {
    let total = 0;
    for (const file of this.files.values()) total += file.buf.length;
    if (total <= MAX_STORE_BYTES) return;
    const oldest = [...this.files.entries()].sort((a, b) => a[1].expires - b[1].expires);
    for (const [id, file] of oldest) {
      if (total <= MAX_STORE_BYTES) break;
      this.files.delete(id);
      total -= file.buf.length;
    }
  }
}

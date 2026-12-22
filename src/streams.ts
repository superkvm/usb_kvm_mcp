import type { IncomingMessage, ServerResponse } from 'node:http';

import type { PageRuntime } from './runtime.js';
import type { StreamControl } from './protocol.js';

type StreamKind = 'video' | 'audio' | 'av';

interface Client {
  kind: StreamKind;
  res: ServerResponse;
}

export class StreamHub {
  private clients = new Set<Client>();

  constructor(private readonly runtime: PageRuntime) {
    this.runtime.onStream((kind, mimeType, chunk) => this.broadcast(kind as StreamKind, mimeType, chunk));
  }

  handle(req: IncomingMessage, res: ServerResponse, kind: StreamKind): void {
    const client: Client = { kind, res };
    this.clients.add(client);
    this.syncControl();

    req.on('close', () => {
      this.clients.delete(client);
      this.syncControl();
    });

    if (kind === 'video') {
      res.writeHead(200, {
        'Content-Type': 'multipart/x-mixed-replace; boundary=frame',
        Connection: 'keep-alive',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
        'Access-Control-Allow-Origin': '*',
      });
      return;
    }

    res.writeHead(200, {
      'Content-Type': kind === 'audio' ? 'audio/webm' : 'video/webm',
      Connection: 'keep-alive',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
      'Access-Control-Allow-Origin': '*',
    });
  }

  currentControl(): Omit<StreamControl, 'type'> {
    const control = { video: false, audio: false, av: false };
    for (const client of this.clients) control[client.kind] = true;
    return control;
  }

  syncControl(): void {
    this.runtime.setStreamControl(this.currentControl());
  }

  private broadcast(kind: StreamKind, mimeType: string, chunk: Buffer): void {
    for (const client of this.clients) {
      if (client.kind !== kind) continue;
      if (kind === 'video') {
        client.res.write(`--frame\r\nContent-Type: ${mimeType || 'image/jpeg'}\r\nContent-Length: ${chunk.length}\r\n\r\n`);
        client.res.write(chunk);
        client.res.write('\r\n');
      } else {
        client.res.write(chunk);
      }
    }
  }
}

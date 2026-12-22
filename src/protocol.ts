export const MCP_PATH = '/mcp';
export const MCP_POLL_PATH = '/mcp/poll';
export const MCP_REPLY_PATH = '/mcp/reply';
export const MCP_STREAM_IN_PATH = '/mcp/stream-in';
export const MCP_MEDIA_IN_PATH = '/mcp/media-in';
export const MCP_MEDIA_PREFIX = '/mcp/media/';

export const SERVER_INFO = {
  name: 'superkvm-remote-control',
  version: '1.0.0',
};

export type JsonRpcId = string | number | null;

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: JsonRpcId;
  method: string;
  params?: unknown;
}

export interface RuntimeCommand {
  type: 'command';
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

export interface RuntimeReply {
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

export interface StreamControl {
  type: 'stream_control';
  video: boolean;
  audio: boolean;
  av: boolean;
}

export type RuntimeEvent = RuntimeCommand | StreamControl;

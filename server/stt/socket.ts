import type { IncomingMessage, Server } from 'node:http';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { LIMITS, type SttServerMessage } from '../../shared/api';
import type { SttEngine, SttSession } from './index';

const MAX_SESSIONS = 8;

function send(ws: WebSocket, message: SttServerMessage) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(message));
}

function fail(ws: WebSocket, message: string) {
  send(ws, { type: 'error', message });
  ws.close(1011);
}

/**
 * Protocol: the client connects to /api/stt?rate=<hz>, waits for `ready`,
 * sends 16-bit little-endian mono PCM frames, then sends "stop" for the final text.
 */
export function attachStt(server: Server, engine: SttEngine, authenticate: (req: IncomingMessage) => string | null) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  const active = new Set<string>();

  server.on('upgrade', (req, socket, head) => {
    const reject = (status: string) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname !== '/api/stt') return reject('404 Not Found');

    const origin = req.headers.origin;
    if (origin) {
      let host = '';
      try {
        host = new URL(origin).host;
      } catch {}
      if (host !== req.headers.host) return reject('403 Forbidden');
    }
    const userId = authenticate(req);
    if (!userId) return reject('401 Unauthorized');
    const rate = Number(url.searchParams.get('rate') ?? 16000);
    if (!Number.isInteger(rate) || rate < 8000 || rate > 96000) return reject('400 Bad Request');

    wss.handleUpgrade(req, socket, head, (ws) => void handle(ws, userId, rate));
  });

  async function handle(ws: WebSocket, userId: string, rate: number) {
    ws.on('error', () => ws.terminate());
    if (!engine.available()) return fail(ws, 'Voice input is not set up on this server.');
    if (active.has(userId)) return fail(ws, 'Voice input is already running in another tab.');
    if (active.size >= MAX_SESSIONS) return fail(ws, 'Voice input is busy right now. Please try again shortly.');

    active.add(userId);
    let session: SttSession | undefined;
    let received = 0;
    let finishing = false;
    const finish = () => {
      if (finishing || !session) return;
      finishing = true;
      session.finish();
    };
    const timer = setTimeout(finish, (LIMITS.recordingMaxSeconds + 5) * 1000);
    const release = () => {
      clearTimeout(timer);
      active.delete(userId);
      session?.close();
    };
    let released = false;
    const done = () => {
      if (!released) release();
      released = true;
    };
    ws.on('close', done);

    ws.on('message', (data: RawData, isBinary: boolean) => {
      if (!session || finishing) return;
      if (!isBinary) {
        if (data.toString() === 'stop') finish();
        return;
      }
      const buf = data as Buffer;
      const count = Math.floor(buf.length / 2);
      if (!count) return;
      const samples = new Float32Array(count);
      for (let i = 0; i < count; i++) samples[i] = buf.readInt16LE(i * 2) / 32768;
      received += count;
      session.write(samples, rate);
      if (received >= rate * LIMITS.recordingMaxSeconds) finish();
    });

    try {
      session = await engine.open({
        onPartial: (text) => send(ws, { type: 'partial', text }),
        onFinal: (text) => {
          done();
          send(ws, { type: 'final', text });
          ws.close(1000);
        },
        onError: () => {
          done();
          fail(ws, 'Voice input stopped unexpectedly. Please try again.');
        },
      });
    } catch (error) {
      console.error('[stt]', error);
      done();
      return fail(ws, 'Voice input could not start. You can still type your answer.');
    }
    if (released) return session.close();
    send(ws, { type: 'ready' });
  }

  return () => {
    for (const client of wss.clients) client.terminate();
    wss.close();
  };
}

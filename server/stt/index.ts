import { fork, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface SttHandlers {
  onPartial(text: string): void;
  onFinal(text: string): void;
  onError(): void;
}

export interface SttSession {
  write(samples: Float32Array, sampleRate: number): void;
  finish(): void;
  close(): void;
}

export interface SttEngine {
  available(): boolean;
  open(handlers: SttHandlers): Promise<SttSession>;
  shutdown(): void;
}

/** Gipformer emits uppercase text; convert it to sentence case. */
export function toSentenceCase(raw: string) {
  const lower = raw.trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
  return lower.charAt(0).toLocaleUpperCase('vi') + lower.slice(1);
}

export function createSttEngine(dir: string, threads: number): SttEngine {
  const paths = {
    encoder: join(dir, 'encoder.int8.onnx'),
    decoder: join(dir, 'decoder.int8.onnx'),
    joiner: join(dir, 'joiner.int8.onnx'),
    tokens: join(dir, 'tokens.txt'),
  };
  const available = () => Object.values(paths).every((p) => existsSync(p));
  const sessions = new Map<number, SttHandlers>();
  let worker: ChildProcess | null = null;
  let loading: Promise<ChildProcess> | null = null;
  let nextId = 1;

  function load() {
    loading ??= new Promise<ChildProcess>((resolve, reject) => {
      const w = fork(fileURLToPath(new URL('./decoder.mjs', import.meta.url)), [JSON.stringify({ paths, threads })], {
        execArgv: [],
        serialization: 'advanced',
      });
      w.on('error', () => w.kill());
      worker = w;
      w.on('message', (raw) => {
        const msg = raw as { type: string; id: number; text: string; message?: string };
        if (msg.type === 'loaded') return resolve(w);
        const handlers = sessions.get(msg.id);
        if (!handlers) return;
        if (msg.type === 'partial') return handlers.onPartial(toSentenceCase(msg.text));
        sessions.delete(msg.id);
        if (msg.type === 'final') handlers.onFinal(toSentenceCase(msg.text));
        else {
          console.error('[stt]', msg.message);
          handlers.onError();
        }
      });
      w.on('error', (error) => {
        console.error('[stt] decoder failed:', error);
        reject(error);
      });
      w.on('exit', (code, signal) => {
        reject(new Error(`Speech decoder exited (${signal ?? code})`));
        if (worker !== w) return;
        worker = null;
        loading = null;
        const pending = [...sessions.values()];
        sessions.clear();
        pending.forEach((h) => h.onError());
      });
    });
    return loading;
  }

  return {
    available,
    async open(handlers) {
      if (!available()) throw new Error('Speech model is not installed');
      const w = await load();
      const id = nextId++;
      const send = (msg: object) => {
        if (w.connected) w.send({ ...msg, id }, () => {});
      };
      sessions.set(id, handlers);
      send({ type: 'open' });
      return {
        write: (samples, sampleRate) => send({ type: 'audio', samples, sampleRate }),
        finish: () => send({ type: 'finish' }),
        close: () => {
          if (sessions.delete(id)) send({ type: 'close' });
        },
      };
    },
    shutdown() {
      sessions.clear();
      const w = worker;
      worker = null;
      loading = null;
      w?.kill();
    },
  };
}

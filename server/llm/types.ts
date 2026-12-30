import { setTimeout as sleep } from 'node:timers/promises';
import type { ProviderInfo } from '../../shared/api';

export interface GenerateRequest {
  model: string;
  system: string;
  prompt: string;
  signal: AbortSignal;
}

export interface LlmProvider extends ProviderInfo {
  generate(request: GenerateRequest): Promise<string>;
}

/** `detail` is logged on the server; `message` is safe to show users. */
export class LlmError extends Error {
  constructor(
    message: string,
    public detail = message,
  ) {
    super(message);
  }
}

export async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal): Promise<any> {
  const send = () =>
    fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal,
    });
  const overloaded = (status: number) => status === 503 || status === 529;
  let response = await send();
  for (const delay of [1500, 4000]) {
    if (!overloaded(response.status)) break;
    await response.body?.cancel();
    await sleep(delay, undefined, { signal });
    response = await send();
  }
  const raw = await response.text();
  if (!response.ok) {
    const message = overloaded(response.status)
      ? 'The AI service is overloaded right now. Please try again in a moment.'
      : response.status === 429
        ? 'The AI service is busy or out of quota. Please try again later.'
        : response.status === 401 || response.status === 403
          ? 'The AI service rejected the server credentials. Please contact the administrator.'
          : 'The AI service could not generate your book. Please try again.';
    throw new LlmError(message, `HTTP ${response.status}: ${raw.slice(0, 500)}`);
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new LlmError('The AI service returned an unreadable response.', raw.slice(0, 300));
  }
}

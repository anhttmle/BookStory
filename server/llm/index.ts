import type { Config } from '../config';
import { anthropicProvider } from './anthropic';
import { geminiProvider } from './gemini';
import { compatibleProvider, openaiProvider } from './openai';
import type { LlmProvider } from './types';

export { LlmError, type LlmProvider } from './types';

export function createProviders({ providers }: Config): LlmProvider[] {
  return [
    geminiProvider(providers.gemini),
    openaiProvider(providers.openai),
    anthropicProvider(providers.anthropic),
    compatibleProvider(providers.compatible),
  ];
}

export function buildUserPrompt(items: { question: string; answer: string }[]) {
  const body = items.map((item, i) => `Question ${i + 1}: ${item.question}\nAnswer: ${item.answer}`).join('\n\n');
  return `Write a book in Markdown based on these interview answers.\n\n<answers>\n${body}\n</answers>`;
}

/** Removes a code fence wrapped around the whole response. */
export function cleanMarkdown(output: string) {
  const trimmed = output.trim();
  const fenced = /^```(?:markdown|md)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(trimmed);
  const body = fenced && !fenced[1].includes('```') ? fenced[1].trim() : trimmed;
  return body ? `${body}\n` : '';
}

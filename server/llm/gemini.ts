import type { ProviderCredentials } from '../config';
import { LlmError, postJson, type LlmProvider } from './types';

export function geminiProvider({ apiKey, model }: ProviderCredentials): LlmProvider {
  return {
    id: 'gemini',
    name: 'Google Gemini',
    configured: !!apiKey,
    defaultModel: model,
    envVars: ['GEMINI_API_KEY', 'GEMINI_MODEL'],
    async generate(req) {
      const id = encodeURIComponent(req.model.replace(/^models\//, ''));
      const data = await postJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${id}:generateContent`,
        { 'x-goog-api-key': apiKey },
        {
          systemInstruction: { parts: [{ text: req.system }] },
          contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
        },
        req.signal,
      );
      const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
      const output = parts.filter((p) => !p.thought).map((p) => p.text ?? '').join('');
      if (!output && (data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason === 'SAFETY')) {
        throw new LlmError('The AI service declined to write a book from these answers.');
      }
      return output;
    },
  };
}

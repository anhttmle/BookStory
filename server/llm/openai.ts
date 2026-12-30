import type { ProviderInfo } from '../../shared/api';
import type { ProviderCredentials } from '../config';
import { postJson, type LlmProvider } from './types';

function chatCompletions(info: ProviderInfo, baseUrl: string, apiKey: string): LlmProvider {
  return {
    ...info,
    async generate(req) {
      const data = await postJson(
        `${baseUrl}/chat/completions`,
        apiKey ? { authorization: `Bearer ${apiKey}` } : {},
        {
          model: req.model,
          messages: [
            { role: 'system', content: req.system },
            { role: 'user', content: req.prompt },
          ],
        },
        req.signal,
      );
      const content = data.choices?.[0]?.message?.content;
      return typeof content === 'string' ? content : '';
    },
  };
}

export function openaiProvider({ apiKey, model }: ProviderCredentials): LlmProvider {
  return chatCompletions(
    { id: 'openai', name: 'OpenAI', configured: !!apiKey, defaultModel: model, envVars: ['OPENAI_API_KEY', 'OPENAI_MODEL'] },
    'https://api.openai.com/v1',
    apiKey,
  );
}

export function compatibleProvider({ apiKey, model, baseUrl = '' }: ProviderCredentials): LlmProvider {
  return chatCompletions(
    {
      id: 'compatible',
      name: 'OpenAI-compatible',
      // Local servers such as Ollama often need no key.
      configured: !!baseUrl,
      defaultModel: model,
      envVars: ['OPENAI_COMPATIBLE_BASE_URL', 'OPENAI_COMPATIBLE_API_KEY', 'OPENAI_COMPATIBLE_MODEL'],
    },
    baseUrl,
    apiKey,
  );
}

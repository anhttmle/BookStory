import type { ProviderCredentials } from '../config';
import { postJson, type LlmProvider } from './types';

export function anthropicProvider({ apiKey, model }: ProviderCredentials): LlmProvider {
  return {
    id: 'anthropic',
    name: 'Anthropic Claude',
    configured: !!apiKey,
    defaultModel: model,
    envVars: ['ANTHROPIC_API_KEY', 'ANTHROPIC_MODEL'],
    async generate(req) {
      const data = await postJson(
        'https://api.anthropic.com/v1/messages',
        { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        { model: req.model, max_tokens: 8192, system: req.system, messages: [{ role: 'user', content: req.prompt }] },
        req.signal,
      );
      const blocks: { type: string; text?: string }[] = data.content ?? [];
      return blocks.filter((b) => b.type === 'text').map((b) => b.text ?? '').join('');
    },
  };
}

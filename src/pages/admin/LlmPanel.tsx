import { useState, type FormEvent } from 'react';
import { LIMITS, type LlmSettings, type ProviderInfo } from '../../../shared/api';
import { api } from '../../lib/api';
import { Notice } from '../shared';
import type { PanelProps } from './AdminPage';

export function LlmPanel({ config, update, run, busy }: PanelProps) {
  const { llm, providers } = config;
  const [draft, setDraft] = useState<LlmSettings>(llm);
  const selected = providers.find((p) => p.id === draft.provider);
  const current = providers.find((p) => p.id === llm.provider);
  const changed = draft.provider !== llm.provider || draft.model.trim() !== llm.model;

  const choose = (p: ProviderInfo) => setDraft({ provider: p.id, model: p.id === llm.provider ? llm.model : p.defaultModel });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const saved = await api<LlmSettings>('/admin/llm', { method: 'PUT', body: draft });
      update({ llm: saved });
      setDraft(saved);
    }, 'AI provider saved');
  };

  return (
    <form className="stack" onSubmit={submit}>
      <p className="muted">API keys are kept in the server's .env file. Restart the server after changing them.</p>
      {current && !current.configured && <Notice>Book generation is off because {current.name} is not configured.</Notice>}
      <fieldset className="provider-grid">
        <legend className="visually-hidden">Provider</legend>
        {providers.map((p) => (
          <label key={p.id} className={`card provider${draft.provider === p.id ? ' is-active' : ''}${p.configured ? '' : ' is-disabled'}`}>
            <input type="radio" name="provider" checked={draft.provider === p.id} disabled={!p.configured} onChange={() => choose(p)} />
            <span className="grow">
              <span className="row row--between">
                <strong className="item__title">{p.name}</strong>
                <span className={`badge${p.configured ? ' badge--ok' : ' badge--muted'}`}>{p.configured ? 'Configured' : 'Not configured'}</span>
              </span>
              <span className="provider__env">
                {p.envVars.map((v) => (
                  <code key={v}>{v}</code>
                ))}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="card stack">
        <label className="form-field">
          <span>Model</span>
          <input
            value={draft.model}
            maxLength={LIMITS.modelMax}
            required
            spellCheck={false}
            placeholder="Enter the provider's model ID"
            onChange={(e) => setDraft({ ...draft, model: e.target.value })}
          />
          {selected?.defaultModel && <small>Default from .env: {selected.defaultModel}</small>}
        </label>
        <div className="row row--end">
          <button type="submit" className="btn btn--primary" disabled={busy || !changed || !selected?.configured || !draft.model.trim()}>
            Save settings
          </button>
        </div>
      </div>
    </form>
  );
}

import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { LIMITS, type SystemPrompt, type SystemPromptInput } from '../../../shared/api';
import { api } from '../../lib/api';
import type { PanelProps } from './AdminPage';

function PromptForm({
  initial,
  busy,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: SystemPromptInput;
  busy: boolean;
  submitLabel: string;
  onSubmit: (p: SystemPromptInput) => void;
  onCancel: () => void;
}) {
  const [p, setP] = useState({ name: initial.name, content: initial.content });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(p);
  };
  return (
    <form className="stack grow" onSubmit={submit}>
      <label className="form-field">
        <span>Name</span>
        <input value={p.name} maxLength={LIMITS.promptNameMax} required autoFocus onChange={(e) => setP({ ...p, name: e.target.value })} />
      </label>
      <label className="form-field">
        <span>System prompt</span>
        <textarea className="mono" rows={12} value={p.content} maxLength={LIMITS.promptMax} required onChange={(e) => setP({ ...p, content: e.target.value })} />
        <small>The user's answers are sent separately. Ask for Markdown that starts with a "# Title" heading.</small>
      </label>
      <div className="row row--end">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={busy || !p.name.trim() || !p.content.trim()}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export function PromptsPanel({ config, update, run, confirm, busy }: PanelProps) {
  const { prompts } = config;
  const [editing, setEditing] = useState<number | 'new' | null>(null);

  const remove = (p: SystemPrompt) =>
    confirm({
      eyebrow: 'Delete prompt',
      title: 'Delete this prompt?',
      description: `“${p.name}” will be permanently removed.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      onConfirm: () =>
        void run(async () => {
          await api(`/admin/prompts/${p.id}`, { method: 'DELETE' });
          update({ prompts: prompts.filter((x) => x.id !== p.id) });
        }, 'Prompt deleted'),
    });

  return (
    <section className="stack">
      <div className="row row--between">
        <p className="muted">The active prompt tells the AI how to turn answers into a Markdown book.</p>
        <button type="button" className="btn btn--primary" disabled={editing === 'new'} onClick={() => setEditing('new')}>
          <Plus size={16} /> Add prompt
        </button>
      </div>
      {editing === 'new' && (
        <div className="card">
          <PromptForm
            initial={{ name: '', content: '' }}
            busy={busy}
            submitLabel="Add prompt"
            onCancel={() => setEditing(null)}
            onSubmit={(body) =>
              void run(async () => {
                const created = await api<SystemPrompt>('/admin/prompts', { method: 'POST', body });
                update({ prompts: [...prompts, created] });
                setEditing(null);
              }, 'Prompt added')
            }
          />
        </div>
      )}
      <ul className="item-list">
        {prompts.map((p) => (
          <li key={p.id} className={`card item${p.active ? ' is-active' : ''}`}>
            {editing === p.id ? (
              <PromptForm
                initial={p}
                busy={busy}
                submitLabel="Save"
                onCancel={() => setEditing(null)}
                onSubmit={(body) =>
                  void run(async () => {
                    const saved = await api<SystemPrompt>(`/admin/prompts/${p.id}`, { method: 'PUT', body });
                    update({ prompts: prompts.map((x) => (x.id === p.id ? saved : x)) });
                    setEditing(null);
                  }, 'Prompt saved')
                }
              />
            ) : (
              <div className="grow stack stack--tight">
                <div className="row row--between">
                  <div>
                    <strong className="item__title">{p.name}</strong> {p.active && <span className="badge badge--ok">Active</span>}
                  </div>
                  <div className="item__actions">
                    {!p.active && (
                      <button
                        type="button"
                        className="btn btn--ghost btn--small"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => update({ prompts: await api<SystemPrompt[]>(`/admin/prompts/${p.id}/activate`, { method: 'POST' }) }), 'Active prompt changed')
                        }
                      >
                        Use this prompt
                      </button>
                    )}
                    <button type="button" className="icon-btn" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p.id)}>
                      <Pencil size={16} />
                    </button>
                    {!p.active && (
                      <button type="button" className="icon-btn" aria-label={`Delete ${p.name}`} disabled={busy} onClick={() => remove(p)}>
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </div>
                <pre className="prompt-preview">{p.content}</pre>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

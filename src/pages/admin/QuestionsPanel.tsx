import { useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { LIMITS, type Question, type QuestionInput } from '../../../shared/api';
import { api } from '../../lib/api';
import type { PanelProps } from './AdminPage';

const EMPTY: QuestionInput = { text: '', hint: '', required: false };

function QuestionForm({
  initial,
  busy,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: QuestionInput;
  busy: boolean;
  submitLabel: string;
  onSubmit: (q: QuestionInput) => void;
  onCancel: () => void;
}) {
  const [q, setQ] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ text: q.text, hint: q.hint, required: q.required });
  };
  return (
    <form className="stack grow" onSubmit={submit}>
      <label className="form-field">
        <span>Question</span>
        <textarea rows={2} value={q.text} maxLength={LIMITS.questionMax} required autoFocus onChange={(e) => setQ({ ...q, text: e.target.value })} />
      </label>
      <label className="form-field">
        <span>Hint (optional)</span>
        <input value={q.hint} maxLength={LIMITS.hintMax} onChange={(e) => setQ({ ...q, hint: e.target.value })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={q.required} onChange={(e) => setQ({ ...q, required: e.target.checked })} />
        Required answer
      </label>
      <div className="row row--end">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={busy || !q.text.trim()}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export function QuestionsPanel({ config, update, run, confirm, busy }: PanelProps) {
  const { questions } = config;
  const [editing, setEditing] = useState<number | 'new' | null>(null);

  const move = (index: number, delta: number) => {
    const ids = questions.map((q) => q.id);
    [ids[index], ids[index + delta]] = [ids[index + delta], ids[index]];
    void run(async () => update({ questions: await api<Question[]>('/admin/questions/order', { method: 'PUT', body: { ids } }) }));
  };

  const remove = (q: Question) =>
    confirm({
      eyebrow: 'Delete question',
      title: 'Delete this question?',
      description: `“${q.text}” will no longer be shown to users.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
      onConfirm: () =>
        void run(async () => {
          await api(`/admin/questions/${q.id}`, { method: 'DELETE' });
          update({ questions: questions.filter((x) => x.id !== q.id) });
        }, 'Question deleted'),
    });

  return (
    <section className="stack">
      <div className="row row--between">
        <p className="muted">Users answer these questions in this order, by typing or speaking.</p>
        <button type="button" className="btn btn--primary" disabled={editing === 'new'} onClick={() => setEditing('new')}>
          <Plus size={16} /> Add question
        </button>
      </div>
      {editing === 'new' && (
        <div className="card">
          <QuestionForm
            initial={EMPTY}
            busy={busy}
            submitLabel="Add question"
            onCancel={() => setEditing(null)}
            onSubmit={(body) =>
              void run(async () => {
                const created = await api<Question>('/admin/questions', { method: 'POST', body });
                update({ questions: [...questions, created] });
                setEditing(null);
              }, 'Question added')
            }
          />
        </div>
      )}
      {!questions.length && editing !== 'new' && <div className="card muted">No questions yet. Add one to let users create books.</div>}
      <ol className="item-list">
        {questions.map((q, i) => (
          <li key={q.id} className="card item">
            {editing === q.id ? (
              <QuestionForm
                initial={q}
                busy={busy}
                submitLabel="Save"
                onCancel={() => setEditing(null)}
                onSubmit={(body) =>
                  void run(async () => {
                    const saved = await api<Question>(`/admin/questions/${q.id}`, { method: 'PUT', body });
                    update({ questions: questions.map((x) => (x.id === q.id ? saved : x)) });
                    setEditing(null);
                  }, 'Question saved')
                }
              />
            ) : (
              <>
                <span className="item__index">{i + 1}</span>
                <div className="grow">
                  <strong className="item__title">{q.text}</strong> {q.required && <span className="badge">Required</span>}
                  {q.hint && <p className="muted">{q.hint}</p>}
                </div>
                <div className="item__actions">
                  <button type="button" className="icon-btn" aria-label={`Move question ${i + 1} up`} disabled={busy || i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp size={16} />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Move question ${i + 1} down`} disabled={busy || i === questions.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown size={16} />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Edit question ${i + 1}`} onClick={() => setEditing(q.id)}>
                    <Pencil size={16} />
                  </button>
                  <button type="button" className="icon-btn" aria-label={`Delete question ${i + 1}`} disabled={busy} onClick={() => remove(q)}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

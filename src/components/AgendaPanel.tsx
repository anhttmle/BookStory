import { useMemo, useState } from 'react';
import { ChevronDown, LoaderCircle, MessageSquarePlus, RefreshCw, Trash2 } from 'lucide-react';
import { LIMITS } from '../../shared/api';
import { splitSections } from '../../shared/sections';
import type { AgendaComment, PassageComment } from '../types';

export function AgendaPanel({
  markdown,
  agendaComments,
  passageComments,
  regenerating,
  commentCount,
  onAgendaComments,
  onPassageComments,
  onRegenerate,
  onJump,
}: {
  markdown: string;
  agendaComments: AgendaComment[];
  passageComments: PassageComment[];
  regenerating: boolean;
  commentCount: number;
  onAgendaComments: (comments: AgendaComment[]) => void;
  onPassageComments: (comments: PassageComment[]) => void;
  onRegenerate: (section: number | null) => Promise<boolean>;
  onJump: (title: string) => void;
}) {
  const sections = useMemo(() => splitSections(markdown), [markdown]);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [target, setTarget] = useState<string>('all');
  const [open, setOpen] = useState(true);
  const total = agendaComments.length + passageComments.length;

  const addComment = (index: number) => {
    const text = drafts[index]?.trim();
    if (!text) return;
    onAgendaComments([...agendaComments, { id: crypto.randomUUID(), title: sections[index].title, text: text.slice(0, LIMITS.commentMax) }]);
    setDrafts((d) => ({ ...d, [index]: '' }));
  };

  return (
    <section className={`panel agenda${open ? '' : ' is-collapsed'}`} aria-label="Book agenda">
      <header className="agenda__head">
        <button type="button" className="agenda__toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <ChevronDown size={15} />
          <span className="panel-heading__label">Agenda</span>
          {commentCount > 0 && <span className="badge">{commentCount}</span>}
        </button>
        {open && <p>Comment on any part of the book, or select text in the preview to comment on a passage.</p>}
      </header>

      {open && (
      <>
      <div className="agenda__body">
        {!sections.length && <p className="agenda__empty">Add headings to your manuscript to build the agenda.</p>}
        <ol className="agenda__list">
          {sections.map((section, index) => {
            const notes = agendaComments.filter((c) => c.title === section.title);
            return (
              <li key={`${section.start}`} className={`agenda__item agenda__item--h${Math.min(section.level, 3)}`}>
                <button type="button" className="agenda__title" onClick={() => onJump(section.title)}>
                  {section.title}
                </button>
                {notes.map((note) => (
                  <div key={note.id} className="comment">
                    <span>{note.text}</span>
                    <button type="button" className="icon-btn" aria-label="Delete comment" onClick={() => onAgendaComments(agendaComments.filter((c) => c.id !== note.id))}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <form
                  className="comment-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    addComment(index);
                  }}
                >
                  <input
                    value={drafts[index] ?? ''}
                    maxLength={LIMITS.commentMax}
                    placeholder="Add a comment…"
                    aria-label={`Comment on ${section.title}`}
                    onChange={(e) => setDrafts((d) => ({ ...d, [index]: e.target.value }))}
                  />
                  <button type="submit" className="icon-btn" aria-label={`Add comment on ${section.title}`} disabled={!drafts[index]?.trim()}>
                    <MessageSquarePlus size={16} />
                  </button>
                </form>
              </li>
            );
          })}
        </ol>

        <h3 className="agenda__subhead">Passage comments</h3>
        {!passageComments.length && <p className="agenda__empty">No passage comments yet.</p>}
        {passageComments.map((c) => (
          <div key={c.id} className="comment comment--passage">
            <span>
              <q>{c.quote}</q>
              {c.text}
            </span>
            <button type="button" className="icon-btn" aria-label="Delete passage comment" onClick={() => onPassageComments(passageComments.filter((x) => x.id !== c.id))}>
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <footer className="agenda__foot">
        <label>
          <span className="visually-hidden">What to regenerate</span>
          <select value={target} onChange={(e) => setTarget(e.target.value)} disabled={regenerating}>
            <option value="all">Whole book</option>
            {sections.map((s, i) => (
              <option key={s.start} value={i}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn--primary"
          disabled={!total || regenerating}
          title={total ? 'Rewrite using your comments' : 'Add a comment first'}
          onClick={() => void onRegenerate(target === 'all' ? null : Number(target))}
        >
          {regenerating ? <LoaderCircle size={16} className="spin" /> : <RefreshCw size={16} />}
          {regenerating ? 'Regenerating…' : 'Regenerate'}
        </button>
      </footer>
      </>
      )}
    </section>
  );
}

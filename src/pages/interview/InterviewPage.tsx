import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, LoaderCircle, Mic, Square, WandSparkles } from 'lucide-react';
import { LIMITS, type AnswerInput, type InterviewConfig, type SessionUser } from '../../../shared/api';
import { api, ApiError, errorMessage } from '../../lib/api';
import { speechUnsupportedReason, useSpeech } from '../../lib/speech';
import { AuthForm, LoadError, Loading, Notice, PageShell, useSession } from '../shared';

interface Draft {
  answers: Record<number, string>;
  step: number;
  generated?: string;
}

function readDraft(key: string): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (d && typeof d.answers === 'object' && d.answers) {
      return { answers: d.answers, step: Number(d.step) || 0, generated: typeof d.generated === 'string' ? d.generated : undefined };
    }
  } catch {}
  return { answers: {}, step: 0 };
}

export default function InterviewPage({ onGenerated }: { onGenerated: (markdown: string) => void }) {
  const session = useSession('/auth');
  return (
    <PageShell label="Create with AI" user={session.user} onLogout={session.logout}>
      {session.status === 'loading' ? (
        <Loading />
      ) : session.status === 'error' ? (
        <LoadError message={session.error} onRetry={session.reload} />
      ) : session.user ? (
        <Interview key={session.user.id} user={session.user} onExpired={session.setUser} onGenerated={onGenerated} />
      ) : (
        <AuthForm role="user" onSuccess={session.setUser} />
      )}
    </PageShell>
  );
}

function Interview({
  user,
  onExpired,
  onGenerated,
}: {
  user: SessionUser;
  onExpired: (u: SessionUser | null) => void;
  onGenerated: (markdown: string) => void;
}) {
  const [config, setConfig] = useState<InterviewConfig | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    try {
      setConfig(await api<InterviewConfig>('/interview'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExpired(null);
      else setError(errorMessage(e));
    }
  }, [onExpired]);
  useEffect(() => void load(), [load]);

  if (error) return <LoadError message={error} onRetry={load} />;
  if (!config) return <Loading />;
  if (!config.questions.length) {
    return (
      <div className="card card--narrow">
        <h1 className="shell__title">No questions yet</h1>
        <p className="muted">An administrator needs to add questions before you can create a book with AI.</p>
      </div>
    );
  }
  return <Wizard storageKey={`bookstory.interview.${user.id}.${user.name}`} config={config} onExpired={onExpired} onGenerated={onGenerated} />;
}

function Wizard({
  storageKey,
  config,
  onExpired,
  onGenerated,
}: {
  storageKey: string;
  config: InterviewConfig;
  onExpired: (u: SessionUser | null) => void;
  onGenerated: (markdown: string) => void;
}) {
  const { questions } = config;
  const [draft, setDraft] = useState(() => readDraft(storageKey));
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const request = useRef<AbortController | null>(null);
  const spoken = useRef({ id: 0, base: '' });

  const step = Math.min(Math.max(draft.step, 0), questions.length - 1);
  const question = questions[step];
  const answer = draft.answers[question.id] ?? '';
  const isLast = step === questions.length - 1;
  const answered = (id: number) => !!draft.answers[id]?.trim();

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {}
  }, [draft, storageKey]);
  useEffect(() => () => request.current?.abort(), []);

  const setAnswer = (id: number, value: string) =>
    setDraft((d) => ({ ...d, answers: { ...d.answers, [id]: value.slice(0, LIMITS.answerMax) } }));

  const speech = useSpeech((text) => {
    const { id, base } = spoken.current;
    const trimmed = base.trimEnd();
    if (!trimmed) return setAnswer(id, text);
    const continues = !/[.!?…:\n]$/.test(trimmed);
    const addition = continues ? text.charAt(0).toLocaleLowerCase('vi') + text.slice(1) : text;
    setAnswer(id, `${trimmed} ${addition}`);
  });
  const recording = speech.state !== 'idle';
  const voiceBlocked = !config.sttAvailable ? 'Voice input is not set up on this server. You can type your answer.' : speechUnsupportedReason();

  const go = (next: number) => {
    speech.cancel();
    setError('');
    setDraft((d) => ({ ...d, step: next }));
  };

  const next = () => {
    if (question.required && !answered(question.id)) return setError('Please answer this question to continue.');
    go(step + 1);
  };

  async function generate() {
    const missing = questions.findIndex((q) => q.required && !answered(q.id));
    if (missing >= 0) {
      go(missing);
      return setError('Please answer this required question before generating your book.');
    }
    const answers: AnswerInput[] = questions.filter((q) => answered(q.id)).map((q) => ({ questionId: q.id, answer: draft.answers[q.id] }));
    if (!answers.length) return setError('Answer at least one question first.');

    speech.cancel();
    setError('');
    setGenerating(true);
    const controller = new AbortController();
    request.current = controller;
    try {
      const { markdown } = await api<{ markdown: string }>('/generate', { method: 'POST', body: { answers }, signal: controller.signal });
      const saved = { ...draft, generated: markdown };
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch {}
      setDraft(saved);
      onGenerated(markdown);
    } catch (e) {
      if (controller.signal.aborted) return;
      if (e instanceof ApiError && e.status === 401) onExpired(null);
      else setError(errorMessage(e));
    } finally {
      if (request.current === controller) {
        request.current = null;
        setGenerating(false);
      }
    }
  }

  if (generating) {
    return (
      <div className="card card--narrow stack center generating" role="status">
        <LoaderCircle size={32} className="spin" />
        <h1 className="shell__title">Writing your book…</h1>
        <p className="muted">This can take a minute or two. Keep this page open.</p>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            request.current?.abort();
            setGenerating(false);
          }}
        >
          Cancel
        </button>
      </div>
    );
  }

  const micLabel = { idle: 'Speak answer', starting: 'Starting…', recording: 'Stop recording', stopping: 'Finishing…' }[speech.state];

  return (
    <div className="wizard stack stack--loose">
      <div>
        <span className="eyebrow eyebrow--accent">Create with AI</span>
        <h1 className="shell__title">Tell us your story</h1>
        <p className="muted">Answer in your own words. Your answers are sent to an AI service to write the book.</p>
      </div>

      <nav className="steps" aria-label="Questions">
        {questions.map((q, i) => (
          <button
            key={q.id}
            type="button"
            className={`steps__dot${i === step ? ' is-current' : ''}${answered(q.id) ? ' is-done' : ''}`}
            aria-label={`Question ${i + 1}${answered(q.id) ? ', answered' : ''}`}
            aria-current={i === step ? 'step' : undefined}
            disabled={recording}
            onClick={() => go(i)}
          />
        ))}
      </nav>

      {!config.generationAvailable && <Notice tone="info">Book generation is not configured yet. You can still draft your answers.</Notice>}

      <section className="card stack">
        <div className="row row--between">
          <span className="eyebrow">
            Question {step + 1} of {questions.length}
          </span>
          <span className={`badge${question.required ? '' : ' badge--muted'}`}>{question.required ? 'Required' : 'Optional'}</span>
        </div>
        <div>
          <label className="wizard__question" htmlFor="answer">
            {question.text}
          </label>
          {question.hint && <p className="muted">{question.hint}</p>}
        </div>
        <div className="form-field">
          <textarea
            id="answer"
            rows={7}
            value={answer}
            maxLength={LIMITS.answerMax}
            readOnly={recording}
            placeholder={voiceBlocked ? 'Type your answer…' : 'Type your answer, or use the microphone…'}
            onChange={(e) => {
              setError('');
              setAnswer(question.id, e.target.value);
            }}
          />
        </div>
        <div className="row row--between">
          <div className="row">
            <button
              type="button"
              className={`btn btn--ghost mic${speech.state === 'recording' ? ' is-recording' : ''}`}
              disabled={!!voiceBlocked || speech.state === 'stopping' || speech.state === 'starting'}
              onClick={() => {
                if (speech.state === 'recording') return speech.stop();
                spoken.current = { id: question.id, base: answer };
                setError('');
                void speech.start();
              }}
            >
              {speech.state === 'recording' ? (
                <Square size={14} fill="currentColor" />
              ) : recording ? (
                <LoaderCircle size={16} className="spin" />
              ) : (
                <Mic size={16} />
              )}
              {micLabel}
            </button>
            {!voiceBlocked && (
              <span className="muted" aria-live="polite">
                {speech.state === 'recording' ? 'Listening…' : 'Vietnamese voice input'}
              </span>
            )}
          </div>
          <span className="muted counter">
            {answer.length}/{LIMITS.answerMax}
          </span>
        </div>
        {voiceBlocked && <Notice tone="info">{voiceBlocked}</Notice>}
        <Notice>{speech.error}</Notice>
        <Notice>{error}</Notice>
        <div className="row row--between wizard__nav">
          <button type="button" className="btn btn--ghost" disabled={step === 0 || recording} onClick={() => go(step - 1)}>
            <ArrowLeft size={16} /> Back
          </button>
          {isLast ? (
            <button type="button" className="btn btn--primary" disabled={recording || !config.generationAvailable} onClick={() => void generate()}>
              <WandSparkles size={16} /> Generate book
            </button>
          ) : (
            <button type="button" className="btn btn--primary" disabled={recording} onClick={next}>
              Next <ArrowRight size={16} />
            </button>
          )}
        </div>
      </section>

      {draft.generated && (
        <div className="row row--between card card--flat">
          <span className="muted">You have a previously generated book.</span>
          <button type="button" className="btn btn--ghost btn--small" disabled={recording} onClick={() => onGenerated(draft.generated!)}>
            Open in editor
          </button>
        </div>
      )}
    </div>
  );
}

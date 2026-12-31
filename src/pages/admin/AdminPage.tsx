import { useCallback, useEffect, useState } from 'react';
import type { AdminConfig, SessionUser } from '../../../shared/api';
import { ConfirmDialog, type ConfirmConfig } from '../../components/ConfirmDialog';
import { api, ApiError, errorMessage } from '../../lib/api';
import { AuthForm, LoadError, Loading, Notice, PageShell, useSession, useToast } from '../shared';
import { LlmPanel } from './LlmPanel';
import { PromptsPanel } from './PromptsPanel';
import { QuestionsPanel } from './QuestionsPanel';

export interface PanelProps {
  config: AdminConfig;
  update: (patch: Partial<AdminConfig>) => void;
  /** Runs a mutation and reports errors. Resolves to true on success. */
  run: (action: () => Promise<void>, success?: string) => Promise<boolean>;
  confirm: (config: ConfirmConfig) => void;
  busy: boolean;
}

const TABS = [
  ['questions', 'Questions'],
  ['prompts', 'System prompts'],
  ['llm', 'AI provider'],
] as const;

export default function AdminPage() {
  const session = useSession('/admin');
  return (
    <PageShell label="Admin" user={session.user} onLogout={session.logout} admin>
      {session.status === 'loading' ? (
        <Loading />
      ) : session.status === 'error' ? (
        <LoadError message={session.error} onRetry={session.reload} />
      ) : session.user ? (
        <Dashboard onExpired={session.setUser} />
      ) : (
        <AuthForm role="admin" onSuccess={session.setUser} />
      )}
    </PageShell>
  );
}

function Dashboard({ onExpired }: { onExpired: (user: SessionUser | null) => void }) {
  const [config, setConfig] = useState<AdminConfig | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('questions');
  const [confirm, setConfirm] = useState<ConfirmConfig | null>(null);
  const { notify, toastNode } = useToast();

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setConfig(await api<AdminConfig>('/admin/config'));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onExpired(null);
      else setLoadError(errorMessage(e));
    }
  }, [onExpired]);
  useEffect(() => void load(), [load]);

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (!config) return <Loading />;

  const props: PanelProps = {
    config,
    busy,
    confirm: setConfirm,
    update: (patch) => setConfig((c) => c && { ...c, ...patch }),
    run: async (action, success) => {
      setBusy(true);
      setError('');
      try {
        await action();
        if (success) notify(success);
        return true;
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) onExpired(null);
        else setError(errorMessage(e));
        return false;
      } finally {
        setBusy(false);
      }
    },
  };

  return (
    <div className="stack stack--loose">
      <div>
        <span className="eyebrow eyebrow--accent">Administration</span>
        <h1 className="shell__title">Book generation</h1>
      </div>
      <div className="tabs" role="tablist" aria-label="Admin sections">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`tabs__tab${tab === id ? ' is-active' : ''}`}
            onClick={() => {
              setTab(id);
              setError('');
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <Notice>{error}</Notice>
      <div role="tabpanel">
        {tab === 'questions' && <QuestionsPanel {...props} />}
        {tab === 'prompts' && <PromptsPanel {...props} />}
        {tab === 'llm' && <LlmPanel {...props} />}
      </div>
      {confirm && <ConfirmDialog config={confirm} onClose={() => setConfirm(null)} />}
      {toastNode}
    </div>
  );
}

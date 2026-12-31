import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, CircleAlert, LoaderCircle, LogOut, ShoppingBag } from 'lucide-react';
import { LIMITS, type SessionUser } from '../../shared/api';
import { BrandMark } from '../components/TopBar';
import { Toast } from '../components/Toast';
import { api, errorMessage } from '../lib/api';
import { href } from '../lib/router';

export function PageShell({
  label,
  user,
  onLogout,
  admin = false,
  children,
}: {
  label: string;
  user?: SessionUser | null;
  onLogout?: () => void;
  admin?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="shell">
      <header className="shell__header">
        <a className="brand shell__brand" href={href('editor')} aria-label="BookStory editor">
          <BrandMark />
          <span className="brand-word">
            Book<em>Story</em>
          </span>
          <span className="brand-pill">{label}</span>
        </a>
        <div className="shell__actions">
          {user && <span className="shell__user">{user.name}</span>}
          {user && (
            <a className="btn btn--ghost" href={href('store')} aria-label="Store">
              <ShoppingBag size={16} />
              <span>Store</span>
            </a>
          )}
          {(user || admin) && (
            <a className="btn btn--ghost" href={href('editor')} aria-label="Back to editor">
              <ArrowLeft size={16} />
              <span>Editor</span>
            </a>
          )}
          {user && onLogout && (
            <button type="button" className="btn btn--ghost" onClick={onLogout} aria-label="Log out">
              <LogOut size={16} />
              <span>Log out</span>
            </button>
          )}
        </div>
      </header>
      <main className="shell__main">{children}</main>
    </div>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="shell__loading" role="status">
      <LoaderCircle size={20} className="spin" /> {label}
    </div>
  );
}

export function Notice({ children, tone = 'error' }: { children: ReactNode; tone?: 'error' | 'info' }) {
  if (!children) return null;
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <CircleAlert size={16} />
      <span>{children}</span>
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="card card--narrow stack">
      <Notice>{message}</Notice>
      <button type="button" className="btn btn--ghost" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}

export function useToast() {
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  const notify = useCallback((message: string) => setToast({ message, key: Date.now() }), []);
  return { notify, toastNode: toast && <Toast message={toast.message} toastKey={toast.key} /> };
}

export function useSession(prefix: '/auth' | '/admin') {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const result = await api<{ user: SessionUser | null }>(`${prefix}/me`);
      setUser(result.user);
      setStatus('ready');
    } catch (e) {
      setError(errorMessage(e));
      setStatus('error');
    }
  }, [prefix]);

  useEffect(() => void load(), [load]);

  const logout = useCallback(async () => {
    try {
      await api(`${prefix}/logout`, { method: 'POST' });
    } catch {
      // The session may already have expired.
    }
    setUser(null);
  }, [prefix]);

  return { user, setUser, status, error, reload: load, logout };
}

export function AuthForm({ role, onSuccess }: { role: 'user' | 'admin'; onSuccess: (user: SessionUser) => void }) {
  const admin = role === 'admin';
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const path = admin ? '/admin/login' : signup ? '/auth/signup' : '/auth/login';
      const body = admin ? { username: name, password } : { email: name, password };
      onSuccess((await api<{ user: SessionUser }>(path, { method: 'POST', body })).user);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const title = admin ? 'Admin login' : signup ? 'Create your account' : 'Welcome back';
  const action = signup ? 'Sign up' : 'Log in';

  return (
    <form className="card card--narrow stack" onSubmit={submit}>
      <div>
        <span className="eyebrow eyebrow--accent">{admin ? 'Administration' : 'Your account'}</span>
        <h1 className="shell__title">{title}</h1>
        <p className="muted">
          {admin ? 'Manage interview questions and book generation settings.' : 'Log in to write, design covers, and create books with AI.'}
        </p>
      </div>
      <Notice>{error}</Notice>
      <label className="form-field">
        <span>{admin ? 'Username' : 'Email'}</span>
        <input
          type={admin ? 'text' : 'email'}
          autoComplete={admin ? 'username' : 'email'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIMITS.emailMax}
          required
          autoFocus
        />
      </label>
      <label className="form-field">
        <span>Password</span>
        <input
          type="password"
          autoComplete={signup ? 'new-password' : 'current-password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={signup ? LIMITS.passwordMin : undefined}
          maxLength={LIMITS.passwordMax}
          required
        />
        {signup && <small>At least {LIMITS.passwordMin} characters.</small>}
      </label>
      <button type="submit" className="btn btn--primary" disabled={busy}>
        {busy && <LoaderCircle size={16} className="spin" />}
        {action}
      </button>
      {!admin && (
        <p className="muted center">
          {signup ? 'Already have an account?' : 'New to BookStory?'}{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setSignup(!signup);
              setError('');
            }}
          >
            {signup ? 'Log in' : 'Create an account'}
          </button>
        </p>
      )}
    </form>
  );
}

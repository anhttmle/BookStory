import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import type { SessionUser } from '../shared/api';
import type { Wallet } from '../shared/store';
import App from './App';
import { api } from './lib/api';
import { navigate, useRoute } from './lib/router';
import { AuthForm, LoadError, Loading, PageShell, useSession } from './pages/shared';

const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const InterviewPage = lazy(() => import('./pages/interview/InterviewPage'));
const StorePage = lazy(() => import('./pages/store/StorePage'));

export default function Root() {
  const route = useRoute();
  // The admin area has its own login.
  if (route === 'admin') {
    return (
      <Suspense fallback={null}>
        <AdminPage />
      </Suspense>
    );
  }
  return <UserArea />;
}

/** Every user-facing page requires a signed-in account. */
function UserArea() {
  const route = useRoute();
  const session = useSession('/auth');
  const [generated, setGenerated] = useState<string | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [walletError, setWalletError] = useState('');
  const userId = session.user?.id;

  const loadWallet = useCallback(async () => {
    setWalletError('');
    try {
      const data = await api<Wallet & object>('/store');
      setWallet({ credits: data.credits, owned: data.owned });
    } catch (e) {
      setWalletError(e instanceof Error ? e.message : 'Could not load your account.');
    }
  }, []);

  useEffect(() => {
    setWallet(null);
    if (userId) void loadWallet();
  }, [userId, loadWallet]);

  if (session.status === 'loading') return <Loading />;
  if (session.status === 'error') {
    return (
      <PageShell label="Sign in">
        <LoadError message={session.error} onRetry={session.reload} />
      </PageShell>
    );
  }
  if (!session.user) {
    return (
      <PageShell label="Sign in">
        <AuthForm role="user" onSuccess={session.setUser} />
      </PageShell>
    );
  }
  if (walletError) {
    return (
      <PageShell label="Sign in" user={session.user} onLogout={session.logout}>
        <LoadError message={walletError} onRetry={loadWallet} />
      </PageShell>
    );
  }
  if (!wallet) return <Loading />;

  const user: SessionUser = session.user;
  if (route === 'editor') {
    return <App key={user.id} user={user} wallet={wallet} onLogout={session.logout} generated={generated} onGeneratedHandled={() => setGenerated(null)} />;
  }
  return (
    <Suspense fallback={<Loading />}>
      {route === 'store' ? (
        <StorePage user={user} onLogout={session.logout} onWalletChange={setWallet} />
      ) : (
        <InterviewPage
          onGenerated={(markdown) => {
            setGenerated(markdown);
            navigate('editor');
          }}
        />
      )}
    </Suspense>
  );
}

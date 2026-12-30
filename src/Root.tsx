import { lazy, Suspense, useState } from 'react';
import App from './App';
import { navigate, useRoute } from './lib/router';

const AdminPage = lazy(() => import('./pages/admin/AdminPage'));
const InterviewPage = lazy(() => import('./pages/interview/InterviewPage'));

export default function Root() {
  const route = useRoute();
  const [generated, setGenerated] = useState<string | null>(null);

  if (route === 'editor') return <App generated={generated} onGeneratedHandled={() => setGenerated(null)} />;
  return (
    <Suspense fallback={null}>
      {route === 'admin' ? (
        <AdminPage />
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

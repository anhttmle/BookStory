import { useEffect, useState } from 'react';

export type Route = 'editor' | 'interview' | 'admin' | 'store';

const read = (): Route => {
  const path = window.location.hash.replace(/^#\/?/, '');
  return path === 'interview' || path === 'admin' || path === 'store' ? path : 'editor';
};

export const href = (route: Route) => (route === 'editor' ? '#/' : `#/${route}`);

export function navigate(route: Route) {
  window.location.hash = href(route);
}

export function useRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const update = () => setRoute(read());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}

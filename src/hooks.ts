import { useEffect, useState } from 'react';

/** Resolves true once the app's display, cover, and reading webfonts are ready. */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    const fontSet = document.fonts;
    if (!fontSet) {
      setReady(true);
      return;
    }
    const specs = [
      '600 90px "Archivo Variable"',
      '420 29px "Archivo Variable"',
      '700 21px "Archivo Variable"',
      '480 30px "Archivo Variable"',
      '400 86px "DM Serif Display"',
      '400 29px "DM Serif Display"',
      '600 86px "Fraunces Variable"',
      '560 34px "Fraunces Variable"',
      '480 29px "Fraunces Variable"',
      '400 16px "Newsreader Variable"',
      'italic 400 16px "Newsreader Variable"',
      '600 16px "Newsreader Variable"',
      '600 22px "Fraunces Variable"',
      '500 16px "Manrope Variable"',
      '700 16px "Manrope Variable"',
      '500 14px "JetBrains Mono Variable"',
      '700 14px "JetBrains Mono Variable"',
    ];
    Promise.allSettled(specs.map((spec) => fontSet.load(spec)))
      .then(() => fontSet.ready)
      .then(() => {
        if (alive) setReady(true);
      })
      .catch(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  return ready;
}

export function useLockBodyScroll(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);
}

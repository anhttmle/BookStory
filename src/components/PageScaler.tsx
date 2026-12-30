import { ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { PAGE_H, PAGE_W } from './Pages';

export function PageScaler({
  children,
  className = '',
  bookEdges = false,
}: {
  children: ReactNode;
  className?: string;
  bookEdges?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      setScale(Math.min(rect.width / PAGE_W, rect.height / PAGE_H));
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`scaler ${className}`}>
      {scale > 0 && (
        <div
          className={`scaler__page${bookEdges ? ' scaler__page--book' : ''}`}
          style={{
            width: PAGE_W,
            height: PAGE_H,
            transform: `scale(${scale})`,
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

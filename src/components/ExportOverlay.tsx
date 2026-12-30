import { useEffect } from 'react';
import { BookOpen, Check, CircleAlert, Download, Eye, X } from 'lucide-react';
import type { ExportProgress } from '../types';
import { useLockBodyScroll } from '../hooks';

export function ExportOverlay({
  progress,
  onClose,
  onRetry,
}: {
  progress: ExportProgress;
  onClose: () => void;
  onRetry: () => void;
}) {
  const busy = progress.status === 'rendering';
  useLockBodyScroll(true);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [busy, onClose]);

  const percent = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div
      className="overlay export-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div className={`export-card export-card--${progress.status}`}>
        {!busy && (
          <button type="button" className="icon-btn export-card__close" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        )}

        {progress.status === 'rendering' && (
          <>
            <div className="export-orb" aria-hidden="true">
              <span className="export-orb__ring" />
              <BookOpen size={25} />
              <span className="export-orb__dot" />
            </div>
            <span className="eyebrow">Binding your book</span>
            <h2 id="export-title">{progress.label}</h2>
            <p className="export-card__lede">
              Typesetting the cover, title page, and {progress.total} pages into one print-ready PDF.
            </p>
            <div className="export-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
              <div className="export-progress__bar" style={{ width: `${Math.max(4, percent)}%` }} />
            </div>
            <div className="export-progress__meta">
              <span>
                Page {Math.min(progress.current + 1, progress.total)} of {progress.total}
              </span>
              <span>{percent}%</span>
            </div>
            <p className="export-card__hint">Keep this tab open — a 300 dpi PDF is being painted page by page.</p>
          </>
        )}

        {progress.status === 'done' && (
          <>
            <div className="export-success" aria-hidden="true">
              <Check size={30} strokeWidth={2.6} />
            </div>
            <span className="eyebrow eyebrow--accent">Ready to read</span>
            <h2 id="export-title">Your book is bound.</h2>
            <p className="export-card__lede">
              <strong>{progress.filename}</strong> has been exported — {progress.total} pages with your cover, at 7 × 9 inches.
            </p>
            <div className="export-actions">
              {progress.url && (
                <a className="btn btn--primary" href={progress.url} download={progress.filename}>
                  <Download size={16} />
                  <span>Download again</span>
                </a>
              )}
              {progress.url && (
                <a className="btn btn--ghost" href={progress.url} target="_blank" rel="noreferrer">
                  <Eye size={16} />
                  <span>Open PDF</span>
                </a>
              )}
            </div>
            <button type="button" className="export-text-btn" onClick={onClose}>
              Back to writing
            </button>
          </>
        )}

        {progress.status === 'error' && (
          <>
            <div className="export-error" aria-hidden="true">
              <CircleAlert size={28} />
            </div>
            <span className="eyebrow eyebrow--accent">Export failed</span>
            <h2 id="export-title">The press jammed.</h2>
            <p className="export-card__lede">
              {progress.error || 'Something went wrong while painting your PDF. Please try again.'}
            </p>
            <div className="export-actions">
              <button type="button" className="btn btn--primary" onClick={onRetry}>
                Try again
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

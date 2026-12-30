import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useLockBodyScroll } from '../hooks';

export interface ConfirmConfig {
  eyebrow?: string;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
}

export function ConfirmDialog({ config, onClose }: { config: ConfirmConfig; onClose: () => void }) {
  useLockBodyScroll(true);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="overlay confirm-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="confirm-card">
        <button type="button" className="icon-btn confirm-card__close" aria-label="Close" onClick={onClose}>
          <X size={18} />
        </button>
        <span className="eyebrow">{config.eyebrow ?? 'Just checking'}</span>
        <h2 id="confirm-title">{config.title}</h2>
        <p>{config.description}</p>
        <div className="confirm-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            {config.cancelLabel ?? 'Keep writing'}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              config.onConfirm();
              onClose();
            }}
          >
            {config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

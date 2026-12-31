import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  CloudCheck,
  Download,
  FileDown,
  FilePlus2,
  LoaderCircle,
  LogOut,
  ShoppingBag,
  Sparkles,
  WandSparkles,
} from 'lucide-react';
import { href } from '../lib/router';

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg viewBox="0 0 36 36" role="presentation">
        <rect width="36" height="36" rx="10" fill="#1d1915" />
        <path d="M10 10.5h5.9c1.7 0 2.6.9 2.6 2.4V26c-.9-1-2.1-1.5-3.7-1.5H10V10.5Z" fill="#f8f3e9" />
        <path d="M26 10.5h-5c-1.7 0-2.6.9-2.6 2.4V26c.9-1 2.1-1.5 3.7-1.5H26V10.5Z" fill="#f8f3e9" fillOpacity=".78" />
        <path d="M17.8 13v11" stroke="#1d1915" strokeWidth="1.2" strokeLinecap="round" opacity=".45" />
        <circle cx="26.7" cy="10" r="4" fill="#d15a3a" />
      </svg>
    </span>
  );
}

export function TopBar({
  projectTitle,
  saveState,
  exporting,
  onNewBook,
  onLoadSample,
  onDownloadMarkdown,
  onPreviewBook,
  onExport,
  userName,
  credits,
  onLogout,
}: {
  projectTitle: string;
  saveState: 'saved' | 'saving';
  exporting: boolean;
  onNewBook: () => void;
  onLoadSample: () => void;
  onDownloadMarkdown: () => void;
  onPreviewBook: () => void;
  onExport: () => void;
  userName: string;
  credits: number;
  onLogout: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointer = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointer);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePointer);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuOpen]);

  const choose = (action: () => void) => {
    setMenuOpen(false);
    action();
  };

  return (
    <header className="topbar">
      <div className="topbar__left">
        <div className="brand" aria-label="BookStory">
          <BrandMark />
          <span className="brand-word">
            NT<em>Story</em>
          </span>
          <span className="brand-pill">Studio</span>
        </div>

        <span className="topbar__divider" aria-hidden="true" />

        <div className="project-switch" ref={menuRef}>
          <button
            type="button"
            className={`project-btn${menuOpen ? ' is-open' : ''}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="project-btn__name">{projectTitle.trim() || 'Untitled Story'}</span>
            <ChevronDown size={15} />
          </button>

          {menuOpen && (
            <div className="project-menu" role="menu" aria-label="Project options">
              <span className="project-menu__label">Project</span>
              <button type="button" role="menuitem" className="project-menu__item" onClick={() => choose(onNewBook)}>
                <span className="project-menu__icon">
                  <FilePlus2 size={16} />
                </span>
                <span>
                  <strong>New blank book</strong>
                  <small>Start fresh with a starter page</small>
                </span>
              </button>
              <button type="button" role="menuitem" className="project-menu__item" onClick={() => choose(onLoadSample)}>
                <span className="project-menu__icon">
                  <Sparkles size={16} />
                </span>
                <span>
                  <strong>Load sample book</strong>
                  <small>Cinderella by Hoàng Sói</small>
                </span>
              </button>
              <span className="project-menu__rule" />
              <button type="button" role="menuitem" className="project-menu__item" onClick={() => choose(onDownloadMarkdown)}>
                <span className="project-menu__icon">
                  <FileDown size={16} />
                </span>
                <span>
                  <strong>Download Markdown</strong>
                  <small>Keep a copy of your manuscript</small>
                </span>
              </button>
            </div>
          )}
        </div>

        <span className={`save-state save-state--${saveState}`} aria-live="polite">
          {saveState === 'saving' ? <LoaderCircle size={13} className="spin" /> : <CloudCheck size={14} />}
          <span>{saveState === 'saving' ? 'Saving…' : 'Saved locally'}</span>
        </span>
      </div>

      <div className="topbar__actions">
        <a className="btn btn--ghost" href={href('interview')} aria-label="Create with AI" title="Create with AI">
          <WandSparkles size={16} />
          <span>Create with AI</span>
        </a>
        <a className="btn btn--ghost credits-btn" href={href('store')} aria-label={`Store, ${credits} credits`} title={`Signed in as ${userName}`}>
          <ShoppingBag size={16} />
          <span>{credits}</span>
        </a>
        <button type="button" className="btn btn--ghost" onClick={onPreviewBook} aria-label="Read book">
          <BookOpen size={16} />
          <span>Read book</span>
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={onExport}
          disabled={exporting}
          aria-label={exporting ? 'Binding PDF…' : 'Export PDF'}
        >
          {exporting ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}
          <span>{exporting ? 'Binding…' : 'Export PDF'}</span>
        </button>
        <button type="button" className="btn btn--ghost" onClick={onLogout} aria-label="Log out" title="Log out">
          <LogOut size={16} />
        </button>
      </div>
    </header>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { PALETTES } from '../data/book';
import type { Book, PageDescriptor, StoryPageData } from '../types';
import { PageScaler } from './PageScaler';
import { buildPageDescriptors, CoverPage, renderPage, StoryPage, TitlePage } from './Pages';
import { useLockBodyScroll } from '../hooks';

function Thumbnail({
  descriptor,
  book,
  fontsReady,
}: {
  descriptor: PageDescriptor;
  book: Book;
  fontsReady: boolean;
}) {
  if (descriptor.kind === 'cover') {
    return (
      <div className="thumb-canvas">
        <CoverPage book={book} fontsReady={fontsReady} />
      </div>
    );
  }
  if (descriptor.kind === 'title') {
    return (
      <div className="thumb-canvas">
        <TitlePage book={book} fontsReady={fontsReady} />
      </div>
    );
  }
  const palette = PALETTES[book.palette];
  return (
    <div className="thumb-canvas">
      <div className="thumb-story" style={{ ['--thumb-accent' as string]: palette.accent }}>
        <span className="thumb-story__rule" />
        <span className="thumb-story__title" />
        <span className="thumb-story__line" />
        <span className="thumb-story__line thumb-story__line--short" />
        <span className="thumb-story__line" />
        <span className="thumb-story__line thumb-story__line--mid" />
        <span className="thumb-story__line" />
        <span className="thumb-story__line thumb-story__line--short" />
        <span className="thumb-story__num">{String(descriptor.index + 3).padStart(2, '0')}</span>
      </div>
    </div>
  );
}

export function ReaderOverlay({
  book,
  pages,
  fontsReady,
  onClose,
  onExport,
}: {
  book: Book;
  pages: StoryPageData;
  fontsReady: boolean;
  onClose: () => void;
  onExport: () => void;
}) {
  const descriptors = useMemo(() => buildPageDescriptors(pages), [pages]);
  const [index, setIndex] = useState(0);
  const [sheet, setSheet] = useState(false);
  const count = descriptors.length;
  const safeIndex = Math.min(index, count - 1);
  const descriptor = descriptors[safeIndex];

  useLockBodyScroll(true);

  const go = useCallback(
    (next: number) => {
      setIndex(Math.min(Math.max(next, 0), count - 1));
    },
    [count],
  );

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') go(safeIndex + 1);
      else if (event.key === 'ArrowLeft') go(safeIndex - 1);
      else if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [go, safeIndex, onClose]);

  return (
    <div className="overlay reader-overlay" role="dialog" aria-modal="true" aria-label={`Reading preview of ${book.title}`}>
      <header className="reader-bar">
        <div className="reader-bar__book">
          <span className="reader-bar__eyebrow">Reading preview</span>
          <strong>{book.title.trim() || 'Untitled Story'}</strong>
        </div>

        <div className="reader-bar__pager">
          <button type="button" className="reader-pager-btn" aria-label="Previous page" disabled={safeIndex === 0} onClick={() => go(safeIndex - 1)}>
            <ChevronLeft size={18} />
          </button>
          <span>
            {safeIndex + 1} <i>/</i> {count}
          </span>
          <button type="button" className="reader-pager-btn" aria-label="Next page" disabled={safeIndex === count - 1} onClick={() => go(safeIndex + 1)}>
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="reader-bar__actions">
          <button type="button" className="btn btn--primary btn--small" onClick={onExport} aria-label="Export PDF">
            <Download size={15} />
            <span>Export PDF</span>
          </button>
          <button type="button" className="icon-btn icon-btn--dark" aria-label="Close preview" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
      </header>

      <div className="reader-stage">
        <button
          type="button"
          className="reader-arrow reader-arrow--prev"
          aria-label="Previous page"
          disabled={safeIndex === 0}
          onClick={() => go(safeIndex - 1)}
        >
          <ChevronLeft size={24} />
        </button>

        <div className="reader-viewport" onClick={() => safeIndex < count - 1 && go(safeIndex + 1)}>
          <PageScaler bookEdges>
            <div className="page-swap" key={safeIndex}>
              {renderPage(descriptor, book, fontsReady, 'This page is waiting for your story.')}
            </div>
          </PageScaler>
        </div>

        <button
          type="button"
          className="reader-arrow reader-arrow--next"
          aria-label="Next page"
          disabled={safeIndex === count - 1}
          onClick={() => go(safeIndex + 1)}
        >
          <ChevronRight size={24} />
        </button>
      </div>

      <footer className={`reader-strip${sheet ? ' is-open' : ''}`}>
        <button type="button" className="reader-strip__handle" onClick={() => setSheet((v) => !v)} aria-expanded={sheet}>
          {sheet ? 'Hide pages' : 'All pages'}
        </button>
        <div className="reader-thumbs" role="tablist" aria-label="Book pages">
          {descriptors.map((item, itemIndex) => (
            <button
              key={itemIndex}
              type="button"
              role="tab"
              aria-selected={itemIndex === safeIndex}
              aria-label={`Go to ${item.kind === 'cover' ? 'cover' : item.kind === 'title' ? 'title page' : `page ${itemIndex + 1}`}`}
              className={`reader-thumb${itemIndex === safeIndex ? ' is-active' : ''}`}
              onClick={() => go(itemIndex)}
            >
              <span className="reader-thumb__frame">
                <Thumbnail descriptor={item} book={book} fontsReady={fontsReady} />
              </span>
              <span className="reader-thumb__num">
                {item.kind === 'cover' ? 'Cover' : item.kind === 'title' ? 'Title' : itemIndex + 1}
              </span>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}

// Keep StoryPage referenced so tree-shaking does not drop page styles used by exports.
void StoryPage;

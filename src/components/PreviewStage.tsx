import { useEffect, useRef, useState } from 'react';
import { BookMarked, ChevronLeft, ChevronRight, FileText, MessageSquarePlus, X } from 'lucide-react';
import { LIMITS } from '../../shared/api';
import type { Book, StoryPageData } from '../types';
import { PageScaler } from './PageScaler';
import { buildPageDescriptors, renderPage, totalPages } from './Pages';

export function PreviewStage({
  book,
  pages,
  fontsReady,
  tab,
  onTabChange,
  pageIndex,
  onPageChange,
  onComment,
}: {
  book: Book;
  pages: StoryPageData;
  fontsReady: boolean;
  tab: 'cover' | 'inside';
  onTabChange: (tab: 'cover' | 'inside') => void;
  pageIndex: number;
  onPageChange: (index: number) => void;
  onComment: (quote: string, text: string) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [quote, setQuote] = useState('');
  const [note, setNote] = useState('');

  const form = useRef<HTMLFormElement>(null);
  const close = () => {
    setQuote('');
    setNote('');
  };

  // Offer a comment once the reader finishes selecting text on a story page.
  // The box stays open until the comment is added, cancelled, or a new selection starts,
  // so clicking into it does not dismiss it.
  useEffect(() => {
    let dragging = false;
    const readSelection = () => {
      const selection = window.getSelection();
      const text = selection?.toString().replace(/\s+/g, ' ').trim() ?? '';
      const node = selection?.anchorNode;
      const element = node instanceof Element ? node : node?.parentElement;
      const inside = !!node && !!viewport.current?.contains(node) && !!element?.closest('.story-body');
      if (inside && text.length >= 3) {
        setQuote(text.slice(0, LIMITS.quoteMax));
        setNote('');
      }
    };
    const down = (e: PointerEvent) => {
      const target = e.target as Node;
      if (form.current?.contains(target)) return;
      dragging = !!viewport.current?.contains(target);
      // A click anywhere else dismisses the box.
      setQuote('');
      setNote('');
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      // Let the browser finish updating the selection first.
      window.setTimeout(readSelection, 0);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setQuote('');
        setNote('');
      } else if (e.shiftKey) window.setTimeout(readSelection, 0);
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.addEventListener('keyup', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('keyup', key);
    };
  }, []);
  const descriptors = buildPageDescriptors(pages);
  const count = totalPages(pages);
  const safeIndex = Math.min(Math.max(pageIndex, 0), count - 1);
  const activeIndex = tab === 'cover' ? 0 : Math.max(1, safeIndex);
  const descriptor = descriptors[activeIndex] ?? descriptors[0];

  const goInside = () => {
    onTabChange('inside');
    if (pageIndex < 1) onPageChange(1);
  };

  const caption =
    activeIndex === 0
      ? 'Cover'
      : activeIndex === 1
        ? 'Title page'
        : `Page ${activeIndex + 1} of ${count}`;

  return (
    <section className="panel preview-panel" aria-label="Live book preview">
      <div className="preview-top">
        <div className="segmented segmented--dark" role="tablist" aria-label="Preview mode">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cover'}
            className={`segmented__btn${tab === 'cover' ? ' is-active' : ''}`}
            onClick={() => {
              onTabChange('cover');
              onPageChange(0);
            }}
          >
            <BookMarked size={14} />
            Cover
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inside'}
            className={`segmented__btn${tab === 'inside' ? ' is-active' : ''}`}
            onClick={goInside}
          >
            <FileText size={14} />
            Inside
          </button>
        </div>
        <span className="preview-top__meta">
          {count} pages · 7 × 9 in
        </span>
      </div>

      <div className="preview-viewport" ref={viewport}>
        <PageScaler bookEdges>
          <div className="page-swap" key={activeIndex}>
            {renderPage(descriptor, book, fontsReady)}
          </div>
        </PageScaler>
        {quote && tab === 'inside' && (
          <form
            ref={form}
            className="selection-comment"
            onSubmit={(e) => {
              e.preventDefault();
              if (!note.trim()) return;
              onComment(quote, note.trim());
              window.getSelection()?.removeAllRanges();
              close();
            }}
          >
            <div className="selection-comment__quote">
              <q>{quote.length > 90 ? `${quote.slice(0, 90)}…` : quote}</q>
              <button type="button" className="icon-btn" aria-label="Cancel comment" onClick={close}>
                <X size={14} />
              </button>
            </div>
            <div>
              <input value={note} maxLength={LIMITS.commentMax} placeholder="Comment on this passage…" aria-label="Comment on the selected passage" autoFocus onChange={(e) => setNote(e.target.value)} />
              <button type="submit" className="btn btn--primary btn--small" disabled={!note.trim()}>
                <MessageSquarePlus size={14} /> Add
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="preview-foot">
        {tab === 'cover' ? (
          <>
            <span className="preview-caption">
              <span className="preview-caption__dot" aria-hidden="true" />
              {caption}
            </span>
            <span className="preview-foot__hint">Updates live as you write</span>
          </>
        ) : (
          <>
            <div className="preview-pager">
              <button
                type="button"
                className="pager-btn"
                aria-label="Previous page"
                disabled={activeIndex <= 1}
                onClick={() => onPageChange(activeIndex - 1)}
              >
                <ChevronLeft size={17} />
              </button>
              <span className="preview-caption">{caption}</span>
              <button
                type="button"
                className="pager-btn"
                aria-label="Next page"
                disabled={activeIndex >= count - 1}
                onClick={() => onPageChange(activeIndex + 1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <span className="preview-foot__hint">Typeset at 7 × 9 in</span>
          </>
        )}
      </div>
    </section>
  );
}

import { BookMarked, ChevronLeft, ChevronRight, FileText } from 'lucide-react';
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
}: {
  book: Book;
  pages: StoryPageData;
  fontsReady: boolean;
  tab: 'cover' | 'inside';
  onTabChange: (tab: 'cover' | 'inside') => void;
  pageIndex: number;
  onPageChange: (index: number) => void;
}) {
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

      <div className="preview-viewport">
        <PageScaler bookEdges>
          <div className="page-swap" key={activeIndex}>
            {renderPage(descriptor, book, fontsReady)}
          </div>
        </PageScaler>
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

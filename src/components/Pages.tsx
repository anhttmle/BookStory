import { CSSProperties, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PALETTES, TYPEFACES, resolveArtwork } from '../data/book';
import {
  authorFontSize,
  blurbStyle,
  layoutCoverTitle,
  publisherFontSize,
} from '../lib/cover';
import type { Book, Palette, PageDescriptor, StoryBlock, StoryPageData } from '../types';

export const PAGE_W = 700;
export const PAGE_H = 900;

export function pageCssVars(palette: Palette): CSSProperties {
  return {
    '--accent': palette.accent,
    '--deep': palette.deep,
    '--ink': palette.ink,
    '--muted': palette.muted,
    '--rule': palette.rule,
    '--tint': palette.tint,
  } as CSSProperties;
}

function PublisherMark({
  publisher,
  palette,
  size,
  centered = false,
}: {
  publisher: string;
  palette: Palette;
  size: number;
  centered?: boolean;
}) {
  const name = publisher.replace(/®/g, '').trim();
  if (!name) return null;
  return (
    <div
      className={`publisher-mark${centered ? ' publisher-mark--centered' : ''}`}
      style={{ color: palette.accent, fontSize: size }}
    >
      <span>{name.toUpperCase()}</span>
      <sup>®</sup>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Cover                                                               */
/* ------------------------------------------------------------------ */

export function CoverPage({ book, fontsReady }: { book: Book; fontsReady?: boolean }) {
  const palette = PALETTES[book.palette];
  const typeface = TYPEFACES[book.typeface];
  const headingRef = useRef<HTMLDivElement>(null);
  const [headingHeight, setHeadingHeight] = useState(272);

  const titleLayout = useMemo(
    () => layoutCoverTitle(book.title, typeface),
    // fontsReady is a deliberate dependency: metrics change once webfonts land.
    [book.title, typeface, fontsReady],
  );

  const blurb = book.blurb.replace(/\s+/g, ' ').trim();
  const blurbMetrics = blurbStyle(blurb);
  const artSrc = useMemo(
    () => resolveArtwork(book),
    [book.artwork, book.palette], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const isOwl = book.artwork.kind === 'preset' && book.artwork.id === 'owl';

  useLayoutEffect(() => {
    const el = headingRef.current;
    if (!el) return;
    // Measure in unscaled page pixels: pages are rendered inside a CSS-scaled
    // frame in the preview and reader, but at 1:1 while exporting to PDF, so
    // the artwork must land in the same place in both.
    const rect = el.getBoundingClientRect();
    const scale = el.offsetWidth > 0 ? rect.width / el.offsetWidth : 1;
    const height = scale > 0 ? rect.height / scale : rect.height;
    setHeadingHeight(Math.round(height * 10) / 10);
  }, [book.title, book.blurb, book.publisher, book.typeface, fontsReady]);

  // Preset plates carry their own headroom at the top of the viewBox, so they
  // only move once the heading runs past the reference layout. Uploaded
  // artwork has no such padding: it always starts below the heading.
  const isCustom = book.artwork.kind === 'custom';
  const presetTop = 215 + Math.max(0, headingHeight - 272);
  const artTop = isOwl ? presetTop : isCustom ? Math.max(214, headingHeight + 20) : Math.max(214, presetTop);

  const artStyle: CSSProperties = isOwl
    ? { top: artTop, left: 0, right: 0, bottom: 72 }
    : { top: artTop, left: 48, right: 42, bottom: 126 };

  const author = book.author.replace(/\s+/g, ' ').trim();
  const authorSize = authorFontSize(author);

  return (
    <div
      className={`page cover-page typeface-${book.typeface}`}
      style={{ background: palette.bg, color: palette.ink }}
    >
      <div className="cover__heading" ref={headingRef}>
        <PublisherMark publisher={book.publisher} palette={palette} size={publisherFontSize(book.publisher)} />
        <h1
          className="cover__title"
          style={{
            fontFamily: typeface.family,
            fontWeight: typeface.weight,
            fontSize: titleLayout.fontSize,
            lineHeight: typeface.lineHeight,
            letterSpacing: `${typeface.letterSpacing}em`,
            color: palette.ink,
          }}
        >
          {titleLayout.lines.map((line, index) => (
            <span className="cover__title-line" key={`${line}-${index}`}>
              {line}
            </span>
          ))}
        </h1>
        {blurb && (
          <p
            className="cover__blurb"
            style={{
              fontFamily: typeface.family,
              fontWeight: typeface.blurbWeight,
              fontSize: blurbMetrics.fontSize,
              // Serif display faces run slightly wider, so give them room to hold two lines.
              maxWidth: blurbMetrics.maxWidth + (typeface.id === 'modern' ? 0 : 48),
              letterSpacing: `${typeface.blurbLetterSpacing}em`,
              color: palette.deep,
            }}
          >
            {blurb}
          </p>
        )}
      </div>

      <div className={`cover__art${isOwl ? ' cover__art--owl' : ''}`} style={artStyle}>
        <img src={artSrc} alt="" draggable={false} />
      </div>

      {author && (
        <div
          className="cover__author"
          style={{
            fontFamily: typeface.family,
            fontWeight: book.typeface === 'classic' ? 400 : 480,
            fontSize: authorSize,
            color: palette.ink,
          }}
        >
          {author}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Title page                                                          */
/* ------------------------------------------------------------------ */

export function TitlePage({ book, fontsReady }: { book: Book; fontsReady?: boolean }) {
  const palette = PALETTES[book.palette];
  const typeface = TYPEFACES[book.typeface];
  const layout = useMemo(
    () => layoutCoverTitle(book.title, typeface),
    [book.title, typeface, fontsReady],
  );
  const blurb = book.blurb.replace(/\s+/g, ' ').trim();
  const author = book.author.replace(/\s+/g, ' ').trim();
  const titleSize = Math.max(34, Math.round(layout.fontSize * 0.7));

  return (
    <div
      className="page title-page"
      style={{ ...pageCssVars(palette), background: '#fffdf9', color: palette.ink }}
    >
      <div className="title-page__top">
        <PublisherMark publisher={book.publisher} palette={palette} size={17} centered />
      </div>

      <div className="title-page__center">
        <div className="title-page__ornament" aria-hidden="true">
          <span />
          <i style={{ background: palette.accent }} />
          <span />
        </div>
        <h1
          className="title-page__title"
          style={{
            fontFamily: typeface.family,
            fontWeight: typeface.weight,
            fontSize: titleSize,
            lineHeight: Math.max(1, typeface.lineHeight + 0.02),
            letterSpacing: `${typeface.letterSpacing}em`,
          }}
        >
          {layout.lines.map((line, index) => (
            <span key={`${line}-${index}`}>{line}</span>
          ))}
        </h1>
        {blurb && (
          <p className="title-page__blurb" style={{ color: palette.deep }}>
            {blurb}
          </p>
        )}
      </div>

      <div className="title-page__bottom">
        {author && (
          <div
            className="title-page__author"
            style={{
              fontFamily: typeface.family === '"DM Serif Display", Georgia, "Times New Roman", serif' ? 'Georgia, serif' : 'var(--ui-sans)',
              fontWeight: book.typeface === 'classic' ? 400 : 600,
              fontSize: book.typeface === 'classic' ? 25 : 16,
              letterSpacing: book.typeface === 'classic' ? '0.01em' : '0.18em',
              textTransform: book.typeface === 'classic' ? 'none' : 'uppercase',
            }}
          >
            {author}
          </div>
        )}
        <div className="title-page__foot-rule" style={{ background: palette.accent }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Story page                                                          */
/* ------------------------------------------------------------------ */

export function StoryPage({
  book,
  blocks,
  pageNumber,
  isFirst,
  blankLabel = 'Your story begins here.',
}: {
  book: Book;
  blocks: StoryBlock[];
  pageNumber: number;
  isFirst: boolean;
  blankLabel?: string;
}) {
  const palette = PALETTES[book.palette];
  const title = book.title.replace(/\s+/g, ' ').trim() || 'Untitled Story';
  const author = book.author.replace(/\s+/g, ' ').trim();
  const html = useMemo(() => blocks.map((block) => block.html).join(''), [blocks]);

  return (
    <div
      className={`page story-page${isFirst ? ' story-page--first' : ''}`}
      style={{ ...pageCssVars(palette), background: '#fffdf9', color: palette.ink }}
    >
      <div className="story-page__header">
        <span className="story-page__running">{title}</span>
        {author && <span className="story-page__running story-page__running--right">{author}</span>}
      </div>

      <div className="story-page__content">
        {blocks.length > 0 ? (
          <div className="story-body" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <div className="story-page__blank">
            <span className="story-page__blank-ornament" style={{ background: palette.accent }} />
            <p>{blankLabel}</p>
          </div>
        )}
      </div>

      <div className="story-page__footer">
        <span className="story-page__rule" style={{ background: palette.accent }} />
        <span className="story-page__num">{String(pageNumber).padStart(2, '0')}</span>
        <span className="story-page__rule" style={{ background: palette.accent }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Export composition                                                  */
/* ------------------------------------------------------------------ */

export function ExportBook({
  book,
  pages,
  fontsReady,
}: {
  book: Book;
  pages: StoryPageData;
  fontsReady?: boolean;
}) {
  return (
    <div className="export-book">
      <div className="pdf-page" data-pdf-page="cover">
        <CoverPage book={book} fontsReady={fontsReady} />
      </div>
      <div className="pdf-page" data-pdf-page="title">
        <TitlePage book={book} fontsReady={fontsReady} />
      </div>
      {pages.map((blocks, index) => (
        <div className="pdf-page" data-pdf-page={`story-${index}`} key={index}>
          <StoryPage
            book={book}
            blocks={blocks}
            pageNumber={index + 3}
            isFirst={index === 0}
            blankLabel="This page intentionally left blank."
          />
        </div>
      ))}
    </div>
  );
}

export function buildPageDescriptors(pages: StoryPageData): PageDescriptor[] {
  return [
    { kind: 'cover' },
    { kind: 'title' },
    ...pages.map((blocks, index) => ({ kind: 'story' as const, index, blocks })),
  ];
}

export function renderPage(
  descriptor: PageDescriptor,
  book: Book,
  fontsReady: boolean,
  blankLabel?: string,
) {
  if (descriptor.kind === 'cover') return <CoverPage book={book} fontsReady={fontsReady} />;
  if (descriptor.kind === 'title') return <TitlePage book={book} fontsReady={fontsReady} />;
  return (
    <StoryPage
      book={book}
      blocks={descriptor.blocks}
      pageNumber={descriptor.index + 3}
      isFirst={descriptor.index === 0}
      blankLabel={blankLabel}
    />
  );
}

export function totalPages(pages: StoryPageData): number {
  return pages.length + 2;
}

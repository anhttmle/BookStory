import { useMemo, useRef } from 'react';
import { Check, ImagePlus, Lock, Shuffle, Upload } from 'lucide-react';
import { href } from '../lib/router';
import {
  ART_PRESETS,
  PALETTES,
  PALETTE_ORDER,
  TYPEFACES,
  TYPEFACE_ORDER,
} from '../data/book';
import type { Book, PaletteId, PresetArtId, TypefaceId } from '../types';

export function CoverStudio({
  book,
  owns,
  onUpdate,
  onUploadArtwork,
  onShuffle,
  pageCount,
}: {
  book: Book;
  owns: (kind: 'artwork' | 'palette' | 'typeface', id: string) => boolean;
  onUpdate: (patch: Partial<Book>) => void;
  onUploadArtwork: (file: File) => void;
  onShuffle: () => void;
  pageCount: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const palette = PALETTES[book.palette];

  const artUrls = useMemo(() => {
    const map = {} as Record<PresetArtId, string>;
    for (const preset of ART_PRESETS) map[preset.id] = preset.image(palette);
    return map;
  }, [palette]);

  const customArt = book.artwork.kind === 'custom' ? book.artwork : null;

  return (
    <aside className="panel inspector" aria-label="Cover studio">
      <header className="inspector-head">
        <div className="panel-heading">
          <span className="panel-heading__dot panel-heading__dot--ink" aria-hidden="true" />
          <span className="panel-heading__label">Cover studio</span>
        </div>
        <button className="btn btn--quiet btn--small" type="button" onClick={onShuffle} title="Shuffle palette, typeface, and artwork">
          <Shuffle size={14} />
          Shuffle
        </button>
      </header>

      <div className="inspector-body">
        <section className="studio-section" aria-labelledby="studio-copy">
          <div className="studio-section__head">
            <h2 id="studio-copy">Cover copy</h2>
            <span>Front, spine &amp; title page</span>
          </div>

          <div className="field">
            <label htmlFor="cover-title">Book title</label>
            <input
              id="cover-title"
              type="text"
              value={book.title}
              maxLength={90}
              placeholder="e.g. AI Engineering"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => onUpdate({ title: event.target.value })}
            />
          </div>

          <div className="field">
            <div className="field__label-row">
              <label htmlFor="cover-blurb">Blurb</label>
              <span className="field__count">{book.blurb.length}/200</span>
            </div>
            <textarea
              id="cover-blurb"
              rows={2}
              value={book.blurb}
              maxLength={200}
              placeholder="A short line that promises the story"
              onChange={(event) => onUpdate({ blurb: event.target.value })}
            />
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="cover-author">Author</label>
              <input
                id="cover-author"
                type="text"
                value={book.author}
                maxLength={60}
                placeholder="Your name"
                autoComplete="off"
                onChange={(event) => onUpdate({ author: event.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="cover-publisher">Publisher</label>
              <input
                id="cover-publisher"
                type="text"
                value={book.publisher}
                maxLength={40}
                placeholder="e.g. O'Reilly"
                autoComplete="off"
                onChange={(event) => onUpdate({ publisher: event.target.value })}
              />
            </div>
          </div>
        </section>

        <section className="studio-section" aria-labelledby="studio-art">
          <div className="studio-section__head">
            <h2 id="studio-art">Artwork</h2>
            <a href={href('store')}>Store</a>
          </div>

          <div className="art-grid">
            {ART_PRESETS.map((preset) => {
              const selected = book.artwork.kind === 'preset' && book.artwork.id === preset.id;
              const locked = !owns('artwork', preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`art-tile${selected ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`}
                  aria-pressed={selected}
                  title={locked ? 'Buy this artwork in the store' : undefined}
                  onClick={() => (locked ? (window.location.hash = href('store')) : onUpdate({ artwork: { kind: 'preset', id: preset.id } }))}
                >
                  {locked && (
                    <span className="tile-lock" aria-label="Locked">
                      <Lock size={11} />
                    </span>
                  )}
                  <span className="art-tile__thumb" style={{ background: preset.swatchBg }}>
                    <img src={artUrls[preset.id]} alt="" draggable={false} />
                  </span>
                  <span className="art-tile__name">{preset.name}</span>
                  {selected && (
                    <span className="art-tile__check" aria-hidden="true">
                      <Check size={11} strokeWidth={3.2} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={`art-upload${customArt ? ' is-selected' : ''}`}
            onClick={() => fileRef.current?.click()}
          >
            {customArt ? (
              <>
                <span className="art-upload__preview">
                  <img src={customArt.dataUrl} alt="" />
                </span>
                <span className="art-upload__copy">
                  <strong>{customArt.name}</strong>
                  <small>Custom artwork · click to replace</small>
                </span>
                <span className="art-upload__badge">
                  <Check size={11} strokeWidth={3.2} />
                </span>
              </>
            ) : (
              <>
                <span className="art-upload__icon">
                  <ImagePlus size={17} />
                </span>
                <span className="art-upload__copy">
                  <strong>Upload artwork</strong>
                  <small>PNG, JPG, SVG or WebP · up to 6 MB</small>
                </span>
                <Upload size={15} className="art-upload__arrow" />
              </>
            )}
          </button>
          <input
            ref={fileRef}
            className="visually-hidden"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUploadArtwork(file);
              event.target.value = '';
            }}
          />
        </section>

        <section className="studio-section" aria-labelledby="studio-palette">
          <div className="studio-section__head">
            <h2 id="studio-palette">Palette</h2>
            <span>{palette.name}</span>
          </div>
          <div className="palette-row" role="radiogroup" aria-label="Cover palette">
            {PALETTE_ORDER.map((id) => {
              const item = PALETTES[id];
              const selected = book.palette === id;
              const locked = !owns('palette', id);
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={locked ? `${item.name} (locked)` : item.name}
                  title={locked ? 'Buy this palette in the store' : item.name}
                  className={`palette-swatch${selected ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`}
                  onClick={() => (locked ? (window.location.hash = href('store')) : onUpdate({ palette: id as PaletteId }))}
                >
                  {locked && (
                    <span className="tile-lock" aria-label="Locked">
                      <Lock size={11} />
                    </span>
                  )}
                  <span
                    className="palette-swatch__chip"
                    style={{ background: `linear-gradient(135deg, ${item.accent} 0 52%, ${item.deep} 52% 100%)` }}
                  />
                  <span className="palette-swatch__name">{item.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="studio-section" aria-labelledby="studio-type">
          <div className="studio-section__head">
            <h2 id="studio-type">Typeface</h2>
            <span>{TYPEFACES[book.typeface].hint}</span>
          </div>
          <div className="typeface-row" role="radiogroup" aria-label="Cover typeface">
            {TYPEFACE_ORDER.map((id) => {
              const face = TYPEFACES[id];
              const selected = book.typeface === id;
              const locked = !owns('typeface', id);
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={locked ? `${face.name} (locked)` : face.name}
                  title={locked ? 'Buy this typeface in the store' : undefined}
                  className={`typeface-tile${selected ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`}
                  onClick={() => (locked ? (window.location.hash = href('store')) : onUpdate({ typeface: id as TypefaceId }))}
                >
                  {locked && (
                    <span className="tile-lock" aria-label="Locked">
                      <Lock size={11} />
                    </span>
                  )}
                  <span
                    className="typeface-tile__specimen"
                    style={{ fontFamily: face.family, fontWeight: face.weight }}
                  >
                    Aa
                  </span>
                  <span className="typeface-tile__name">{face.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="studio-summary">
          <div>
            <strong>{pageCount} pages</strong>
            <span>Cover, title page &amp; story · 7 × 9 in</span>
          </div>
          <span className="studio-summary__badge">PDF</span>
        </div>
      </div>
    </aside>
  );
}

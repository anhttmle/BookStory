import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Palette, PenLine } from 'lucide-react';
import { CoverStudio } from './components/CoverStudio';
import { EditorPanel } from './components/EditorPanel';
import { PreviewStage } from './components/PreviewStage';
import { TopBar } from './components/TopBar';
import { ReaderOverlay } from './components/ReaderOverlay';
import { ExportOverlay } from './components/ExportOverlay';
import { ConfirmDialog, type ConfirmConfig } from './components/ConfirmDialog';
import { Toast } from './components/Toast';
import {
  ART_PRESETS,
  BLANK_BOOK,
  PALETTES,
  PALETTE_ORDER,
  SAMPLE_BOOK,
  TYPEFACE_ORDER,
  bookStorageKey,
  loadStoredBook,
  slugifyFilename,
} from './data/book';
import { AgendaPanel } from './components/AgendaPanel';
import { api, ApiError, errorMessage } from './lib/api';
import { titleFromMarkdown } from './lib/generated';
import type { RegenerateRequest, SessionUser } from '../shared/api';
import { isFreeMaterial, materialId, type MaterialKind, type Wallet } from '../shared/store';
import { useFontsReady } from './hooks';
import { applyGenerated, isUntouchedBook } from './lib/generated';
import { paginateMarkdown } from './lib/markdown';
import type { Book, ExportProgress, StoryPageData } from './types';

type MobileTab = 'write' | 'preview' | 'cover';

function downloadTextFile(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function App({
  user,
  wallet,
  onLogout,
  generated = null,
  onGeneratedHandled,
}: {
  user: SessionUser;
  wallet: Wallet;
  onLogout: () => void;
  generated?: string | null;
  onGeneratedHandled?: () => void;
}) {
  const storageKey = bookStorageKey(user.id);
  const [book, setBook] = useState<Book>(() => loadStoredBook(user.id));
  const [pages, setPages] = useState<StoryPageData>([[]]);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [previewTab, setPreviewTab] = useState<'cover' | 'inside'>('cover');
  const [previewPage, setPreviewPage] = useState(0);
  const [mobileTab, setMobileTab] = useState<MobileTab>('write');
  const commentCount = (book.agendaComments?.length ?? 0) + (book.passageComments?.length ?? 0);
  const [readerOpen, setReaderOpen] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<ConfirmConfig | null>(null);
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);
  const fontsReady = useFontsReady();

  const firstSave = useRef(true);
  const toastCounter = useRef(0);
  const exportUrlRef = useRef<string | null>(null);

  const notify = useCallback((message: string) => {
    toastCounter.current += 1;
    setToast({ message, key: Date.now() + toastCounter.current });
  }, []);

  /* Flush a pending save if the user leaves the editor. */
  const pendingSave = useRef<Book | null>(null);
  useEffect(
    () => () => {
      if (!pendingSave.current) return;
      try {
        localStorage.setItem(storageKey, JSON.stringify(pendingSave.current));
      } catch {
        // Storage is full; nothing more can be done while leaving.
      }
    },
    [],
  );

  /* Auto-save the draft locally. */
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    pendingSave.current = book;
    setSaveState('saving');
    const timer = window.setTimeout(() => {
      pendingSave.current = null;
      try {
        localStorage.setItem(storageKey, JSON.stringify(book));
        setSaveState('saved');
      } catch {
        setSaveState('saved');
        notify('Browser storage is full — this draft could not be saved locally.');
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [book, notify, storageKey]);

  /* Open a book generated from interview answers. */
  useEffect(() => {
    if (!generated) return;
    onGeneratedHandled?.();
    const apply = () => {
      setBook((previous) => applyGenerated(previous, generated));
      setPreviewTab('inside');
      setPreviewPage(2);
      setMobileTab('write');
      notify('Your generated book is ready to edit.');
    };
    if (book.markdown === generated) return;
    if (isUntouchedBook(book)) return apply();
    setConfirmConfig({
      eyebrow: 'Generated book',
      title: 'Replace your current story?',
      description: 'This replaces the manuscript and title in the editor. If you keep your story, you can reopen the generated book from Create with AI.',
      confirmLabel: 'Open generated book',
      cancelLabel: 'Keep my story',
      onConfirm: apply,
    });
    // Runs once per generated book.
  }, [generated]);

  /* Re-flow the manuscript into pages. Runs once immediately (fallback
     metrics) and again as soon as webfonts are ready for exact line breaks. */
  useEffect(() => {
    let cancelled = false;
    const run = () => {
      const result = paginateMarkdown(book.markdown, PALETTES[book.palette]);
      if (!cancelled) setPages(result);
    };
    const timer = window.setTimeout(run, fontsReady ? 90 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [book.markdown, book.palette, fontsReady]);

  /* Keep the preview pager in range as pages are added or removed. */
  const totalPageCount = pages.length + 2;
  useEffect(() => {
    if (previewPage > totalPageCount - 1) setPreviewPage(Math.max(0, totalPageCount - 1));
  }, [previewPage, totalPageCount]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
    };
  }, []);

  const updateBook = useCallback((patch: Partial<Book>) => {
    setBook((previous) => ({ ...previous, ...patch }));
  }, []);

  const importMarkdownFile = useCallback(
    (file: File) => {
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === 'string' ? reader.result : '';
        if (!text.trim()) {
          notify('That file is empty — nothing was imported.');
          return;
        }
        setBook((previous) => ({ ...previous, markdown: text }));
        setPreviewTab('inside');
        setPreviewPage(1);
        notify(`Imported ${file.name} — your story is on the page.`);
      };
      reader.onerror = () => notify('That file could not be read. Please try again.');
      reader.readAsText(file);
    },
    [notify],
  );

  const uploadArtwork = useCallback(
    (file: File) => {
      if (!file.type.startsWith('image/')) {
        notify('Please choose a PNG, JPG, SVG, or WebP image.');
        return;
      }
      if (file.size > 6 * 1024 * 1024) {
        notify('That artwork is over 6 MB — try a smaller image.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        if (!dataUrl.startsWith('data:image/')) {
          notify('That image could not be loaded.');
          return;
        }
        const name = file.name.replace(/\.[^.]+$/, '') || 'Custom artwork';
        setBook((previous) => ({ ...previous, artwork: { kind: 'custom', dataUrl, name } }));
        notify('Artwork updated on your cover.');
      };
      reader.onerror = () => notify('That image could not be read.');
      reader.readAsDataURL(file);
    },
    [notify],
  );

  const owns = useCallback((kind: MaterialKind, id: string) => isFreeMaterial(materialId(kind, id)) || wallet.owned.includes(materialId(kind, id)), [wallet]);

  const shuffleStyle = useCallback(() => {
    setBook((previous) => {
      const palettes = PALETTE_ORDER.filter((id) => id !== previous.palette && owns('palette', id));
      const typefaces = TYPEFACE_ORDER.filter((id) => id !== previous.typeface && owns('typeface', id));
      const currentArtId = previous.artwork.kind === 'preset' ? previous.artwork.id : null;
      const arts = ART_PRESETS.filter((art) => art.id !== currentArtId && owns('artwork', art.id));
      if (!palettes.length || !typefaces.length || !arts.length) return previous;
      const palette = palettes[Math.floor(Math.random() * palettes.length)];
      const typeface = typefaces[Math.floor(Math.random() * typefaces.length)];
      const artwork = arts[Math.floor(Math.random() * arts.length)];
      return {
        ...previous,
        palette,
        typeface,
        artwork: { kind: 'preset', id: artwork.id },
      };
    });
    notify('Fresh look — palette, typeface, and artwork shuffled.');
  }, [notify, owns]);

  const requestNewBook = useCallback(() => {
    setConfirmConfig({
      eyebrow: 'Fresh page',
      title: 'Start a new book?',
      description:
        'This clears the manuscript and cover currently saved in this browser. Download a Markdown copy first if you’d like to keep it.',
      confirmLabel: 'Start fresh',
      cancelLabel: 'Keep writing',
      onConfirm: () => {
        setBook({ ...BLANK_BOOK, markdown: BLANK_BOOK.markdown });
        setPreviewTab('cover');
        setPreviewPage(0);
        setMobileTab('write');
        notify('New book started — the page is yours.');
      },
    });
  }, [notify]);

  const requestSampleBook = useCallback(() => {
    if (JSON.stringify(book) === JSON.stringify(SAMPLE_BOOK)) {
      notify('The sample book is already open.');
      return;
    }
    setConfirmConfig({
      eyebrow: 'Sample edition',
      title: 'Load the sample book?',
      description:
        'This replaces your current manuscript and cover with “Cinderella” by Hoàng Sói, including the Atlas cover.',
      confirmLabel: 'Load sample',
      cancelLabel: 'Keep my book',
      onConfirm: () => {
        setBook({ ...SAMPLE_BOOK });
        setPreviewTab('cover');
        setPreviewPage(0);
        setMobileTab('cover');
        notify('Sample book loaded — explore the cover studio.');
      },
    });
  }, [book, notify]);

  const downloadMarkdown = useCallback(() => {
    const filename = slugifyFilename(book.title).replace(/\.pdf$/, '.md');
    downloadTextFile(filename, book.markdown);
    notify('Markdown copy downloaded.');
  }, [book.markdown, book.title, notify]);

  const revokeExportUrl = useCallback(() => {
    if (exportUrlRef.current) {
      URL.revokeObjectURL(exportUrlRef.current);
      exportUrlRef.current = null;
    }
  }, []);

  const closeExport = useCallback(() => {
    if (exportProgress?.status === 'rendering') return;
    revokeExportUrl();
    setExportProgress(null);
  }, [exportProgress?.status, revokeExportUrl]);

  const startExport = useCallback(async () => {
    if (exportProgress?.status === 'rendering') return;
    revokeExportUrl();
    setReaderOpen(false);
    setMobileTab('preview');

    const initialTotal = pages.length + 2;
    setExportProgress({
      status: 'rendering',
      current: 0,
      total: initialTotal,
      label: 'Setting the type…',
      filename: slugifyFilename(book.title),
    });

    // Let the dialog paint before the main thread gets busy painting pages.
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

    try {
      // The PDF press (jsPDF + html-to-image) is heavy and only needed on demand,
      // so it ships as its own chunk instead of weighing down first load.
      const { generateBookPdf } = await import('./lib/exportPdf');
      const result = await generateBookPdf(book, (progress) => {
        setExportProgress((previous) =>
          previous
            ? {
                ...previous,
                status: 'rendering',
                current: progress.current,
                total: progress.total,
                label: progress.label,
              }
            : previous,
        );
      });
      exportUrlRef.current = result.url;
      setExportProgress({
        status: 'done',
        current: result.total,
        total: result.total,
        label: 'Done',
        filename: result.filename,
        url: result.url,
      });
      notify(`${result.filename} is ready.`);
    } catch (error) {
      console.error('BookStory export failed', error);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Something went wrong while painting your PDF. Please try again.';
      setExportProgress((previous) => ({
        status: 'error',
        current: previous?.current ?? 0,
        total: previous?.total ?? initialTotal,
        label: 'Export failed',
        filename: slugifyFilename(book.title),
        error: message,
      }));
    }
  }, [book, exportProgress?.status, notify, pages.length, revokeExportUrl]);

  const readBook = useCallback(() => setReaderOpen(true), []);

  const [regenerating, setRegenerating] = useState(false);
  const regenerate = useCallback(
    async (section: number | null) => {
      setRegenerating(true);
      try {
        const body: RegenerateRequest = {
          markdown: book.markdown,
          section,
          agendaComments: (book.agendaComments ?? []).map(({ title, text }) => ({ title, text })),
          passageComments: (book.passageComments ?? []).map(({ quote, text }) => ({ quote, text })),
        };
        const result = await api<{ markdown: string }>('/regenerate', { method: 'POST', body });
        // Comments describe the text that was just revised, so they are cleared with it.
        setBook((previous) => ({
          ...previous,
          markdown: result.markdown,
          title: section === null ? titleFromMarkdown(result.markdown) : previous.title,
          agendaComments: [],
          passageComments: [],
        }));
        setPreviewTab('inside');
        setMobileTab('preview');
        notify(section === null ? 'Your book was regenerated from your comments.' : 'The section was regenerated from your comments.');
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) onLogout();
        notify(errorMessage(error));
        return false;
      } finally {
        setRegenerating(false);
      }
    },
    [book, notify, onLogout],
  );

  return (
    <div className="app" data-mobile-tab={mobileTab}>
      <TopBar
        projectTitle={book.title}
        saveState={saveState}
        exporting={exportProgress?.status === 'rendering'}
        onNewBook={requestNewBook}
        onLoadSample={requestSampleBook}
        onDownloadMarkdown={downloadMarkdown}
        onPreviewBook={readBook}
        onExport={() => void startExport()}
        userName={user.name}
        credits={wallet.credits}
        onLogout={onLogout}
      />

      <main className="workspace">
        <div className="write-column">
          <AgendaPanel
            markdown={book.markdown}
            agendaComments={book.agendaComments ?? []}
            passageComments={book.passageComments ?? []}
            regenerating={regenerating}
            commentCount={commentCount}
            onAgendaComments={(agendaComments) => updateBook({ agendaComments })}
            onPassageComments={(passageComments) => updateBook({ passageComments })}
            onRegenerate={regenerate}
            onJump={(title) => {
              setPreviewTab('inside');
              setMobileTab('preview');
              notify(`Look for “${title}” in the preview.`);
            }}
          />
          <EditorPanel
            markdown={book.markdown}
            onChange={(markdown) => updateBook({ markdown })}
            onImportFile={importMarkdownFile}
            onNotify={notify}
          />
        </div>

        <PreviewStage
          book={book}
          pages={pages}
          fontsReady={fontsReady}
          tab={previewTab}
          onTabChange={setPreviewTab}
          pageIndex={previewPage}
          onPageChange={setPreviewPage}
          onComment={(quote, text) => {
            updateBook({ passageComments: [...(book.passageComments ?? []), { id: crypto.randomUUID(), quote, text }] });
            notify('Comment added to the agenda.');
          }}
        />

        <CoverStudio
          book={book}
          owns={owns}
          onUpdate={updateBook}
          onUploadArtwork={uploadArtwork}
          onShuffle={shuffleStyle}
          pageCount={totalPageCount}
        />
      </main>

      <nav className="mobile-tabs" aria-label="Workspace sections">
        <button
          type="button"
          className={`mobile-tab${mobileTab === 'write' ? ' is-active' : ''}`}
          onClick={() => setMobileTab('write')}
        >
          <PenLine size={19} />
          <span>Write</span>
        </button>
        <button
          type="button"
          className={`mobile-tab${mobileTab === 'preview' ? ' is-active' : ''}`}
          onClick={() => setMobileTab('preview')}
        >
          <BookOpen size={19} />
          <span>Preview</span>
        </button>
        <button
          type="button"
          className={`mobile-tab${mobileTab === 'cover' ? ' is-active' : ''}`}
          onClick={() => setMobileTab('cover')}
        >
          <Palette size={19} />
          <span>Cover</span>
        </button>
      </nav>

      {readerOpen && (
        <ReaderOverlay
          book={book}
          pages={pages}
          fontsReady={fontsReady}
          onClose={() => setReaderOpen(false)}
          onExport={() => void startExport()}
        />
      )}

      {confirmConfig && <ConfirmDialog config={confirmConfig} onClose={() => setConfirmConfig(null)} />}

      {exportProgress && (
        <ExportOverlay
          progress={exportProgress}
          onClose={closeExport}
          onRetry={() => {
            void startExport();
          }}
        />
      )}

      {toast && <Toast message={toast.message} toastKey={toast.key} />}
    </div>
  );
}

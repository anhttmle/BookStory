import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import { toCanvas } from 'html-to-image';
import { ExportBook, PAGE_H, PAGE_W } from '../components/Pages';
import { PALETTES, slugifyFilename } from '../data/book';
import type { Book } from '../types';
import { paginateMarkdown } from './markdown';

export const PDF_PAGE_W_PT = 504; // 7 inches
export const PDF_PAGE_H_PT = 648; // 9 inches
const EXPORT_PIXEL_RATIO = 3; // ~300 dpi for a 700 × 900 css-pixel page

export interface PdfProgress {
  current: number;
  total: number;
  label: string;
}

export interface PdfResult {
  filename: string;
  url: string;
  blob: Blob;
  total: number;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

async function settleLayout(): Promise<void> {
  await nextFrame();
  await nextFrame();
}

async function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(
    images.map(async (img) => {
      try {
        if (img.complete && img.naturalWidth > 0) {
          await img.decode?.();
          return;
        }
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          window.setTimeout(done, 8000);
        });
        await img.decode?.().catch(() => undefined);
      } catch {
        // A broken image should not prevent the rest of the book from exporting.
      }
    }),
  );
}

function triggerDownload(url: string, filename: string) {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/**
 * Paint each 700 × 900 page in a hidden, unscaled stage, rasterise it at
 * ~300 dpi, and bind the pages into a 7 × 9 inch PDF with jsPDF.
 */
export async function generateBookPdf(
  book: Book,
  onProgress: (progress: PdfProgress) => void,
): Promise<PdfResult> {
  const filename = slugifyFilename(book.title);
  const storyPages = paginateMarkdown(book.markdown, PALETTES[book.palette]);
  const total = storyPages.length + 2;

  onProgress({ current: 0, total, label: 'Setting the type…' });

  const stage = document.createElement('div');
  stage.className = 'export-stage';
  stage.setAttribute('aria-hidden', 'true');
  document.body.appendChild(stage);
  const root = createRoot(stage);

  try {
    flushSync(() => {
      root.render(<ExportBook book={book} pages={storyPages} fontsReady />);
    });

    await settleLayout();
    await waitForImages(stage);
    await document.fonts?.ready;
    await settleLayout();

    const pageEls = Array.from(stage.querySelectorAll<HTMLElement>('.pdf-page'));
    if (pageEls.length !== total) {
      throw new Error('The pages did not lay out correctly. Please try exporting again.');
    }

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: [PDF_PAGE_W_PT, PDF_PAGE_H_PT],
      compress: true,
    });
    pdf.setProperties({
      title: book.title.trim() || 'Untitled Story',
      author: book.author.trim() || undefined,
      subject: book.blurb.trim() || undefined,
      creator: 'BookStory',
      keywords: 'BookStory, markdown, book, PDF',
    });

    for (let index = 0; index < pageEls.length; index++) {
      const label =
        index === 0
          ? 'Painting the cover…'
          : index === pageEls.length - 1
            ? 'Stitching the spine…'
            : `Printing page ${index + 1} of ${total}…`;

      onProgress({ current: index, total, label });
      await nextFrame();

      const canvas = await toCanvas(pageEls[index], {
        width: PAGE_W,
        height: PAGE_H,
        pixelRatio: EXPORT_PIXEL_RATIO,
        backgroundColor: '#fffdf9',
        cacheBust: false,
        skipAutoScale: false,
        timeout: 45000,
      });

      const imageData = canvas.toDataURL('image/jpeg', 0.94);
      if (index > 0) pdf.addPage([PDF_PAGE_W_PT, PDF_PAGE_H_PT], 'portrait');
      pdf.addImage(imageData, 'JPEG', 0, 0, PDF_PAGE_W_PT, PDF_PAGE_H_PT, undefined, 'FAST');

      onProgress({
        current: index + 1,
        total,
        label: index === pageEls.length - 1 ? 'Binding the pages…' : label,
      });
    }

    await nextFrame();
    const blob = pdf.output('blob');
    const url = URL.createObjectURL(blob);
    triggerDownload(url, filename);
    return { filename, url, blob, total };
  } finally {
    root.unmount();
    stage.remove();
  }
}

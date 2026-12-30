import type { Typeface } from '../types';

export const COVER_MAX_WIDTH = 608; // 700px page − 46px margins on each side

export interface TitleLayout {
  fontSize: number;
  lines: string[];
}

let measureCanvas: CanvasRenderingContext2D | null = null;

function getContext(): CanvasRenderingContext2D | null {
  if (measureCanvas) return measureCanvas;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  measureCanvas = canvas.getContext('2d');
  return measureCanvas;
}

/** Width of a string at font-size 1px, including tracking. */
function unitWidth(text: string, tf: Typeface): number {
  const ctx = getContext();
  if (!ctx) {
    const rough = text.length * 0.55 + tf.letterSpacing * Math.max(0, text.length - 1);
    return Math.max(0.2, rough);
  }
  ctx.font = tf.canvasFont;
  const base = ctx.measureText(text).width / 100;
  return Math.max(0.2, base + tf.letterSpacing * Math.max(0, text.length - 1));
}

function balancedSplit(words: string[], lineCount: number, tf: Typeface): string[][] {
  const n = words.length;
  const k = Math.min(lineCount, n);
  const prefix = new Array<number>(n + 1).fill(0);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + words[i].length + 1;

  const rangeWidth = (i: number, j: number) => unitWidth(words.slice(i, j).join(' '), tf);
  const dp: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity));
  const cut: number[][] = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0));
  dp[0][0] = 0;

  for (let lines = 1; lines <= k; lines++) {
    for (let end = lines; end <= n; end++) {
      for (let start = lines - 1; start < end; start++) {
        if (!isFinite(dp[lines - 1][start])) continue;
        const worst = Math.max(dp[lines - 1][start], rangeWidth(start, end));
        // Prefer even splits when two partitions have nearly identical widths.
        const balance = Math.abs((prefix[end] - prefix[start]) - (prefix[n] / k));
        const score = worst + balance * 0.0004;
        if (score < dp[lines][end]) {
          dp[lines][end] = score;
          cut[lines][end] = start;
        }
      }
    }
  }

  const result: string[][] = [];
  let end = n;
  for (let lines = k; lines >= 1; lines--) {
    const start = cut[lines][end];
    result.unshift(words.slice(start, end));
    end = start;
  }
  return result;
}

/**
 * Fit a book title to the cover measure. Short titles sit on one generous line;
 * longer titles balance across two or three lines.
 */
export function layoutCoverTitle(rawTitle: string, tf: Typeface): TitleLayout {
  const title = rawTitle.replace(/\s+/g, ' ').trim() || 'Untitled Story';
  const words = title.split(' ');

  if (words.length === 1) {
    const size = Math.min(tf.maxSize, Math.floor(COVER_MAX_WIDTH / unitWidth(title, tf)));
    return { fontSize: Math.max(24, size), lines: [title] };
  }

  const singleSize = Math.min(tf.maxSize, Math.floor(COVER_MAX_WIDTH / unitWidth(title, tf)));
  const minSingle = tf.id === 'modern' ? 58 : 54;
  if (singleSize >= minSingle) {
    return { fontSize: singleSize, lines: [title] };
  }

  const two = balancedSplit(words, 2, tf);
  const twoWidest = Math.max(...two.map((line) => unitWidth(line.join(' '), tf)));
  const twoSize = Math.floor(Math.min(64, COVER_MAX_WIDTH / twoWidest));

  if (words.length <= 5 || twoSize >= 42) {
    return { fontSize: Math.max(30, twoSize), lines: two.map((line) => line.join(' ')) };
  }

  const three = balancedSplit(words, 3, tf);
  const threeWidest = Math.max(...three.map((line) => unitWidth(line.join(' '), tf)));
  const threeSize = Math.floor(Math.min(56, COVER_MAX_WIDTH / threeWidest));
  return { fontSize: Math.max(23, threeSize), lines: three.map((line) => line.join(' ')) };
}

export function blurbStyle(text: string): { fontSize: number; maxWidth: number } {
  const len = text.trim().length;
  if (len <= 64) return { fontSize: 29, maxWidth: 308 };
  if (len <= 110) return { fontSize: 27, maxWidth: 372 };
  if (len <= 170) return { fontSize: 24, maxWidth: 400 };
  return { fontSize: 21, maxWidth: 430 };
}

export function publisherFontSize(text: string): number {
  const len = text.trim().length;
  if (len <= 10) return 27;
  if (len <= 16) return 24;
  if (len <= 24) return 20;
  return 16;
}

export function authorFontSize(text: string): number {
  const len = text.trim().length;
  if (len <= 20) return 31;
  if (len <= 30) return 25;
  return 20;
}

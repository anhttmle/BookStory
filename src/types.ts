export type PaletteId = 'vermilion' | 'evergreen' | 'cobalt' | 'mulberry' | 'ochre' | 'ink' | 'dusk';

export type TypefaceId = 'modern' | 'classic' | 'soft' | 'literary';

export type PresetArtId = 'owl' | 'solstice' | 'botanica' | 'atlas' | 'harbor' | 'lantern' | 'orchard';

export interface AgendaComment {
  id: string;
  /** Heading text the comment was written for, used to re-attach it after edits. */
  title: string;
  text: string;
}

export interface PassageComment {
  id: string;
  quote: string;
  text: string;
}

export type Artwork =
  | { kind: 'preset'; id: PresetArtId }
  | { kind: 'custom'; dataUrl: string; name: string };

export interface Palette {
  id: PaletteId;
  name: string;
  /** Vivid ink: publisher mark, headings, suns. */
  accent: string;
  /** Softer secondary ink: blurb, leaves, distant ridges. */
  deep: string;
  /** Cover paper. */
  bg: string;
  /** Primary reading ink. */
  ink: string;
  muted: string;
  rule: string;
  tint: string;
}

export interface Typeface {
  id: TypefaceId;
  name: string;
  hint: string;
  family: string;
  weight: number;
  letterSpacing: number;
  lineHeight: number;
  maxSize: number;
  canvasFont: string;
  blurbWeight: number;
  blurbLetterSpacing: number;
}

export interface Book {
  title: string;
  blurb: string;
  author: string;
  publisher: string;
  markdown: string;
  palette: PaletteId;
  typeface: TypefaceId;
  artwork: Artwork;
  /** Reviewer notes on agenda entries. Absent on drafts saved before this feature. */
  agendaComments?: AgendaComment[];
  /** Reviewer notes on quoted passages of the manuscript. */
  passageComments?: PassageComment[];
}

export interface StoryBlock {
  id: string;
  html: string;
  kind: string;
}

export type StoryPageData = StoryBlock[][];

export type PageDescriptor =
  | { kind: 'cover' }
  | { kind: 'title' }
  | { kind: 'story'; index: number; blocks: StoryBlock[] };

export interface ExportProgress {
  status: 'rendering' | 'done' | 'error';
  current: number;
  total: number;
  label: string;
  filename: string;
  url?: string;
  error?: string;
}

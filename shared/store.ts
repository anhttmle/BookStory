export type MaterialKind = 'artwork' | 'palette' | 'typeface';

export interface Material {
  /** `${kind}:${id}`, matching the ids used by the cover studio. */
  id: string;
  kind: MaterialKind;
  name: string;
  description: string;
  /** Price in credits. 0 means the material is free for everyone. */
  price: number;
}

export const STARTING_CREDITS = 60;

const free = (kind: MaterialKind, id: string, name: string): Material => ({ id: `${kind}:${id}`, kind, name, description: 'Included with every account.', price: 0 });

export const MATERIALS: Material[] = [
  free('artwork', 'owl', 'Night owl'),
  free('artwork', 'solstice', 'Solstice'),
  free('artwork', 'botanica', 'Botanica'),
  free('artwork', 'atlas', 'Atlas'),
  free('palette', 'vermilion', 'Vermilion'),
  free('palette', 'evergreen', 'Evergreen'),
  free('palette', 'cobalt', 'Cobalt'),
  free('palette', 'mulberry', 'Mulberry'),
  free('palette', 'ochre', 'Saffron'),
  free('typeface', 'modern', 'Modern'),
  free('typeface', 'classic', 'Classic'),
  free('typeface', 'soft', 'Soft'),
  { id: 'artwork:harbor', kind: 'artwork', name: 'Harbor', description: 'A lighthouse beam over quiet water.', price: 30 },
  { id: 'artwork:lantern', kind: 'artwork', name: 'Lantern', description: 'Paper lanterns rising into the night.', price: 30 },
  { id: 'artwork:orchard', kind: 'artwork', name: 'Orchard', description: 'Rows of fruit trees under a low sun.', price: 25 },
  { id: 'palette:ink', kind: 'palette', name: 'Ink', description: 'Near-black ink with a single gold accent.', price: 15 },
  { id: 'palette:dusk', kind: 'palette', name: 'Dusk', description: 'Deep violet with a warm rose accent.', price: 15 },
  { id: 'typeface:literary', kind: 'typeface', name: 'Literary', description: 'Newsreader, a text serif made for long reading.', price: 20 },
];

export const materialId = (kind: MaterialKind, id: string) => `${kind}:${id}`;

export const isFreeMaterial = (id: string) => MATERIALS.some((m) => m.id === id && m.price === 0);

export interface CreditPack {
  id: string;
  credits: number;
  /** Display price only. */
  price: string;
}

export const CREDIT_PACKS: CreditPack[] = [
  { id: 'starter', credits: 50, price: '$1.99' },
  { id: 'studio', credits: 120, price: '$3.99' },
  { id: 'press', credits: 300, price: '$7.99' },
];

export interface Wallet {
  credits: number;
  /** Ids of purchased materials. Free materials are always available. */
  owned: string[];
}

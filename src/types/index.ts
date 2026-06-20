export type SymbolType =
  | 'viking'
  | 'vegvisir'
  | 'galdrastafir'
  | 'gallifreyan'
  | 'kanji'
  | 'asian'
  | 'tsevhu'
  | 'lattice'
  | 'alien'
  | 'constellation'
  | 'figures'
  | 'linear'
  | 'tribal'
  | 'mandala'
  | 'random';

export type TextMode = 'character' | 'word' | 'phrase';

export type StrokeStyle = 'default' | 'brush' | 'rune';

/** How Random symbol type picks algorithms — mixed blends styles; shuffle picks one full style per symbol */
export type RandomMode = 'mixed' | 'shuffle';

export interface GenerationSettings {
  symbolType: SymbolType;
  /** Only used when symbolType is random */
  randomMode: RandomMode;
  /** Max random runes kept for back/forward navigation (Preview tab) */
  randomHistorySize: number;
  strokeWeight: number;
  complexity: number;
  symmetry: boolean;
  /** Subdivisions per preview cell when alignment grid is on */
  gridSubdivisions: number;
  /** How strokes are rendered in preview and export */
  strokeStyle: StrokeStyle;
  /** Light direction for rune bevel (degrees, 0 = right, 315 = upper-left) */
  bevelLightAngle: number;
  /** false = carved in, true = raised out */
  bevelRaised: boolean;
}

export interface RuneSeed {
  version: string;
  id: string;
  name: string;
  masterSeed: string;
  algorithmSalt: string;
  createdAt: string;
  settings: GenerationSettings;
}

export interface RunePath {
  d: string;
  strokeWidth?: number;
  fill?: string;
  stroke?: string;
  fillRule?: 'nonzero' | 'evenodd';
}

export interface RuneSymbol {
  paths: RunePath[];
  circles?: { cx: number; cy: number; r: number; stroke?: string; fill?: string; strokeWidth?: number }[];
  width: number;
  height: number;
}

export interface ExportOptions {
  transparent: boolean;
  backgroundColor?: string;
  backgroundImage?: string;
}

export const APP_VERSION = '1.0.0';

/** Hard cap for random history — each step is only a tiny seed pair, not a rendered image */
export const MAX_RANDOM_HISTORY_SIZE = 50;

/** Recommended generation settings per symbol type — applied when switching modes */
export const SYMBOL_TYPE_DEFAULTS: Record<
  SymbolType,
  Pick<GenerationSettings, 'strokeWeight' | 'complexity' | 'symmetry'>
> = {
  random: { strokeWeight: 2.5, complexity: 5, symmetry: false },
  viking: { strokeWeight: 3.5, complexity: 3, symmetry: true },
  vegvisir: { strokeWeight: 3, complexity: 5, symmetry: true },
  galdrastafir: { strokeWeight: 3, complexity: 6, symmetry: true },
  gallifreyan: { strokeWeight: 1.5, complexity: 4, symmetry: true },
  kanji: { strokeWeight: 4.5, complexity: 4, symmetry: true },
  asian: { strokeWeight: 4, complexity: 8, symmetry: false },
  tsevhu: { strokeWeight: 2.5, complexity: 5, symmetry: false },
  lattice: { strokeWeight: 2, complexity: 4, symmetry: false },
  alien: { strokeWeight: 2.5, complexity: 4, symmetry: true },
  constellation: { strokeWeight: 2.5, complexity: 4, symmetry: false },
  figures: { strokeWeight: 5.5, complexity: 5, symmetry: false },
  linear: { strokeWeight: 3, complexity: 4, symmetry: true },
  tribal: { strokeWeight: 4.5, complexity: 5, symmetry: true },
  mandala: { strokeWeight: 2, complexity: 6, symmetry: true },
};

export const DEFAULT_SETTINGS: GenerationSettings = {
  symbolType: 'random',
  randomMode: 'mixed',
  randomHistorySize: 10,
  ...SYMBOL_TYPE_DEFAULTS.random,
  gridSubdivisions: 8,
  strokeStyle: 'default',
  bevelLightAngle: 315,
  bevelRaised: false,
};

/** Ordered list for dropdown — random first */
export const SYMBOL_TYPE_ORDER: SymbolType[] = [
  'random',
  'viking',
  'vegvisir',
  'galdrastafir',
  'gallifreyan',
  'kanji',
  'asian',
  'tsevhu',
  'lattice',
  'alien',
  'constellation',
  'figures',
  'linear',
  'tribal',
  'mandala',
];

export const SYMBOL_TYPE_LABELS: Record<SymbolType, string> = {
  viking: 'Viking (Elder Futhark inspired)',
  vegvisir: 'Vegvisir-like (Compass stave)',
  galdrastafir: 'Galdrastafir (Icelandic staves)',
  gallifreyan: 'Gallifreyan inspired',
  kanji: 'Kanji inspired',
  asian: 'Asian (Chinese inspired)',
  tsevhu: 'Tsevhu (Koiwrit inspired)',
  lattice: 'Lattice (Diamond radial)',
  alien: 'Alien (Crop circle inspired)',
  constellation: 'Constellation inspired',
  figures: 'Figures (Geometric shapes)',
  linear: 'Linear (Bracelet lines)',
  tribal: 'Tribal',
  mandala: 'Mandala',
  random: 'Random',
};

export const RANDOM_MODE_ORDER: RandomMode[] = ['mixed', 'shuffle'];

export const RANDOM_MODE_LABELS: Record<
  RandomMode,
  { title: string; hint: string }
> = {
  mixed: {
    title: 'Mixed Procedural',
    hint: 'One primary style per symbol, sometimes blended with accents from another algorithm.',
  },
  shuffle: {
    title: 'Randomize All',
    hint: 'Each symbol uses a single full algorithm — characters jump between Viking, Alien, Kanji, etc.',
  },
};

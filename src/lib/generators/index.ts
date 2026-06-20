import type { GenerationSettings, RuneSymbol } from '../../types';
import { cyrb128, SeededRNG } from '../rng';
import { segmentCodeMix } from './base';
import { generateAlien } from './alien';
import { generateConstellation } from './constellation';
import { generateAsian } from './asian';
import { generateFigures } from './figures';
import { generateGaldrastafir } from './galdrastafir';
import { generateGallifreyan } from './gallifreyan';
import { generateKanji } from './kanji';
import { generateLattice } from './lattice';
import { generateLinear } from './linear';
import { generateMandala } from './mandala';
import { generateTsevhu } from './tsevhu';
import { generateTribal } from './tribal';
import { generateVegvisir } from './vegvisir';
import { generateViking } from './viking';

type GeneratorFn = (
  seed: string,
  settings: GenerationSettings,
  segment?: string
) => RuneSymbol;

const generators: Record<string, GeneratorFn> = {
  viking: generateViking,
  vegvisir: generateVegvisir,
  galdrastafir: generateGaldrastafir,
  gallifreyan: generateGallifreyan,
  kanji: generateKanji,
  asian: generateAsian,
  tsevhu: generateTsevhu,
  lattice: generateLattice,
  alien: generateAlien,
  constellation: generateConstellation,
  figures: generateFigures,
  linear: generateLinear,
  tribal: generateTribal,
  mandala: generateMandala,
};

function hashPick(seed: string, segment: string, count: number, salt: string): number {
  if (count <= 1) return 0;
  const [h1, h2, h3, h4] = cyrb128(`${seed}::${salt}`);
  const mixed =
    (h1 +
      Math.imul(h2, 0x9e3779b1) +
      Math.imul(h3, 0x6c078965) +
      Math.imul(h4, 0x41c6ce57) +
      segmentCodeMix(segment)) >>>
    0;
  return mixed % count;
}

/** Random mode — one primary style, optional light secondary accent (mixed procedural) */
export function generateRandomMixed(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const types = Object.keys(generators);
  const primary = types[hashPick(seed, segment, types.length, 'random-mode')];
  const symbol = generators[primary](`${seed}::primary`, settings, segment);

  const rng = new SeededRNG(`${seed}::random-overlay::${segmentCodeMix(segment)}`);
  if (rng.bool(0.35)) {
    const remaining = types.filter((t) => t !== primary);
    const secondary =
      remaining[hashPick(seed, segment, remaining.length, 'random-secondary')];
    const secondarySymbol = generators[secondary](`${seed}::secondary`, {
      ...settings,
      strokeWeight: settings.strokeWeight * 0.6,
      complexity: Math.max(1, settings.complexity - 2),
    }, segment);

    const takePaths = secondarySymbol.paths.slice(
      0,
      rng.int(1, Math.max(1, secondarySymbol.paths.length))
    );
    const takeCircles = (secondarySymbol.circles ?? []).slice(0, rng.int(0, 2));
    symbol.paths.push(...takePaths);
    symbol.circles = [...(symbol.circles ?? []), ...takeCircles];
  }

  return symbol;
}

/** Random mode — one full algorithm per symbol, no blending */
export function generateRandomShuffle(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const types = Object.keys(generators);
  const picked = types[hashPick(seed, segment, types.length, 'random-shuffle')];
  return generators[picked](seed, settings, segment);
}

export function generateRune(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const type = settings.symbolType;

  if (type === 'random') {
    if (settings.randomMode === 'shuffle') {
      return generateRandomShuffle(seed, settings, segment);
    }
    return generateRandomMixed(seed, settings, segment);
  }

  const gen = generators[type];
  if (!gen) {
    return generateViking(seed, settings, segment);
  }

  return gen(seed, settings, segment);
}

export function generateRuneSequence(
  seeds: string[],
  settings: GenerationSettings,
  segments: string[] = []
): RuneSymbol[] {
  return seeds.map((s, i) => generateRune(s, settings, segments[i] ?? ''));
}

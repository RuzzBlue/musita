import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import { cyrb128, SeededRNG } from '../rng';

export interface GeneratorContext {
  seed: string;
  segment: string;
  codeMix: number;
  rng: SeededRNG;
  params: SeededRNG;
  settings: GenerationSettings;
  size: number;
}

export function segmentCodeMix(segment: string): number {
  let m = 2166136261;
  for (const c of segment) {
    m = (Math.imul(m ^ (c.codePointAt(0) ?? 0), 16777619)) >>> 0;
  }
  return m;
}

export function createContext(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): GeneratorContext {
  const codeMix = segmentCodeMix(segment);
  const [h1, h2, h3, h4] = cyrb128(`${seed}::layout`);
  const [p1, p2, p3, p4] = cyrb128(`${seed}::params::${codeMix}`);
  return {
    seed,
    segment,
    codeMix,
    rng: new SeededRNG(`${seed}::layout::${h1}-${h2}-${h3}-${h4}`),
    params: new SeededRNG(`${seed}::params::${p1}-${p2}-${p3}-${p4}::${codeMix}`),
    settings,
    size: 120,
  };
}

/** Hash + segment code mix — avoids XOR clustering that made many letters share one template */
export function pickLayoutIndex(
  ctx: GeneratorContext,
  count: number,
  salt = 'layout'
): number {
  if (count <= 1) return 0;
  const [h1, h2, h3, h4] = cyrb128(`${ctx.seed}::pick::${salt}`);
  const mixed =
    (h1 +
      Math.imul(h2, 0x9e3779b1) +
      Math.imul(h3, 0x6c078965) +
      Math.imul(h4, 0x41c6ce57) +
      ctx.codeMix) >>>
    0;
  return mixed % count;
}

/** Deterministic float in [min,max] from segment identity — stable per segment, varies across segments */
export function segmentFloat(
  ctx: GeneratorContext,
  min: number,
  max: number,
  salt = 'f'
): number {
  const [h1, h2] = cyrb128(`${ctx.seed}::${salt}::${ctx.codeMix}`);
  const t = ((h1 + Math.imul(h2, 0x85ebca6b) + ctx.codeMix) >>> 0) / 4294967296;
  return min + t * (max - min);
}

export function makeSymbol(
  paths: RunePath[],
  circles: RuneSymbol['circles'] = [],
  size = 120
): RuneSymbol {
  return { paths, circles, width: size, height: size };
}

export function centerX(size: number): number {
  return size / 2;
}

export function centerY(size: number): number {
  return size / 2;
}

export function strokeW(ctx: GeneratorContext): number {
  return ctx.settings.strokeWeight;
}

/** Element count scaled by complexity slider (1 = sparse, 10 = dense). */
export function complexityInt(
  ctx: GeneratorContext,
  minAtLow: number,
  maxAtLow: number,
  minAtHigh: number,
  maxAtHigh: number
): number {
  const t = (ctx.settings.complexity - 1) / 9;
  const min = Math.round(minAtLow + t * (minAtHigh - minAtLow));
  const max = Math.round(maxAtLow + t * (maxAtHigh - maxAtLow));
  return ctx.params.int(Math.min(min, max), Math.max(min, max));
}

export function path(
  d: string,
  ctx: GeneratorContext,
  opts: Partial<RunePath> = {}
): RunePath {
  return {
    d,
    strokeWidth: opts.strokeWidth ?? strokeW(ctx),
    stroke: opts.stroke ?? '#1a1a2e',
    fill: opts.fill ?? 'none',
    ...(opts.fillRule !== undefined ? { fillRule: opts.fillRule } : {}),
  };
}

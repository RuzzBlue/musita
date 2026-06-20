import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import { centerX, centerY, createContext, complexityInt, makeSymbol, path, pickLayoutIndex, strokeW } from './base';

/** Gallifreyan inspired — concentric circles with curved arcs and dots */
export function generateGallifreyan(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { rng, params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: RunePath[] = [];
  const circles: RuneSymbol['circles'] = [];
  const maxR = size * 0.42;

  const ringCount = pickLayoutIndex(ctx, 3, 'rings') + 2;
  const rings: number[] = [];
  for (let i = 1; i <= ringCount; i++) {
    rings.push((maxR / ringCount) * i);
  }

  for (const r of rings) {
    circles.push({ cx, cy, r, stroke: '#1a1a2e', fill: 'none', strokeWidth: strokeW(ctx) * 0.8 });
  }

  const arcCount = complexityInt(ctx, 2, 4, 5, 12);
  for (let i = 0; i < arcCount; i++) {
    const ringIdx = params.int(0, ringCount - 1);
    const innerR = ringIdx === 0 ? maxR * 0.05 : rings[ringIdx - 1];
    const outerR = rings[ringIdx];
    const midR = (innerR + outerR) / 2;
    const startAngle = params.float(0, Math.PI * 2);
    const sweep = params.float(Math.PI * 0.2, Math.PI * 1.2);
    const endAngle = startAngle + sweep;

    const x1 = cx + midR * Math.cos(startAngle);
    const y1 = cy + midR * Math.sin(startAngle);
    const x2 = cx + midR * Math.cos(endAngle);
    const y2 = cy + midR * Math.sin(endAngle);
    const large = sweep > Math.PI ? 1 : 0;

    paths.push(path(
      `M ${x1} ${y1} A ${midR} ${midR} 0 ${large} 1 ${x2} ${y2}`,
      ctx, { strokeWidth: strokeW(ctx) * 1.2 }
    ));
  }

  const dotCount = complexityInt(ctx, 1, 3, 4, 10);
  for (let i = 0; i < dotCount; i++) {
    const angle = params.float(0, Math.PI * 2);
    const r = params.float(maxR * 0.15, maxR * 0.9);
    const dx = cx + r * Math.cos(angle);
    const dy = cy + r * Math.sin(angle);
    const dotR = params.float(2, 5);
    circles.push({ cx: dx, cy: dy, r: dotR, fill: '#1a1a2e', stroke: 'none' });
  }

  if (rng.bool(0.5)) {
    const spiralR = maxR * 0.12;
    let d = `M ${cx + spiralR} ${cy}`;
    const turns = complexityInt(ctx, 1, 2, 2, 4);
    const steps = 20 * turns;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const r = spiralR * (1 - t * 0.8);
      const a = t * Math.PI * 2 * turns;
      d += ` L ${cx + r * Math.cos(a)} ${cy + r * Math.sin(a)}`;
    }
    paths.push(path(d, ctx, { strokeWidth: strokeW(ctx) * 0.7 }));
  } else {
    circles.push({ cx, cy, r: maxR * 0.08, fill: '#1a1a2e', stroke: 'none' });
  }

  if (params.bool(0.4)) {
    const angle = params.float(0, Math.PI);
    const x1 = cx + maxR * Math.cos(angle);
    const y1 = cy + maxR * Math.sin(angle);
    const x2 = cx - maxR * Math.cos(angle);
    const y2 = cy - maxR * Math.sin(angle);
    paths.push(path(`M ${x1} ${y1} L ${x2} ${y2}`, ctx));
  }

  return makeSymbol(paths, circles, size);
}

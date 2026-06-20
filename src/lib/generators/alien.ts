import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import {
  centerX,
  centerY,
  createContext,
  complexityInt,
  makeSymbol,
  path,
  pickLayoutIndex,
} from './base';

type Paths = RunePath[];
type CircleDefs = NonNullable<RuneSymbol['circles']>;

function rimDotRadius(ctx: import('./base').GeneratorContext, salt: string): number {
  const { params, size } = ctx;
  const roll = pickLayoutIndex(ctx, 100, `rim-dot-${salt}`) / 100;
  if (roll < 0.38) return size * params.float(0.015, 0.045);
  if (roll < 0.78) return size * params.float(0.045, 0.09);
  return size * params.float(0.09, 0.15);
}

/** Alien/Crop circle inspired — circular radial geometric patterns */
export function generateAlien(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: Paths = [];
  const circles: CircleDefs = [];
  const maxR = size * 0.42;
  const sw = ctx.settings.strokeWeight;

  circles.push({ cx, cy, r: maxR, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw });

  const style = pickLayoutIndex(ctx, 5, 'style');

  if (style === 0) {
    const spokes = complexityInt(ctx, 4, 8, 8, 16);
    for (let i = 0; i < spokes; i++) {
      const angle = (i / spokes) * Math.PI * 2;
      const innerR = maxR * params.float(0.1, 0.3);
      const x1 = cx + innerR * Math.cos(angle);
      const y1 = cy + innerR * Math.sin(angle);
      const x2 = cx + maxR * 0.9 * Math.cos(angle);
      const y2 = cy + maxR * 0.9 * Math.sin(angle);
      paths.push(path(`M ${x1} ${y1} L ${x2} ${y2}`, ctx, { strokeWidth: sw * 0.7 }));
    }
    circles.push({ cx, cy, r: maxR * 0.15, fill: '#1a1a2e', stroke: 'none' });
  } else if (style === 1) {
    const rings = complexityInt(ctx, 2, 3, 3, 6);
    for (let r = 1; r <= rings; r++) {
      const ringR = (maxR / rings) * r * 0.85;
      circles.push({ cx, cy, r: ringR, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw * 0.6 });
    }
    const segments = complexityInt(ctx, 6, 10, 12, 20);
    for (let i = 0; i < segments; i += 2) {
      const a1 = (i / segments) * Math.PI * 2;
      const a2 = ((i + 1) / segments) * Math.PI * 2;
      const midR = maxR * 0.55;
      const x1 = cx + midR * Math.cos(a1);
      const y1 = cy + midR * Math.sin(a1);
      const x2 = cx + midR * Math.cos(a2);
      const y2 = cy + midR * Math.sin(a2);
      paths.push(path(`M ${x1} ${y1} A ${midR} ${midR} 0 0 1 ${x2} ${y2}`, ctx, { strokeWidth: sw }));
    }
  } else if (style === 2) {
    const hexR = maxR * 0.7;
    const hexPoints: { x: number; y: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      hexPoints.push({ x: cx + hexR * Math.cos(a), y: cy + hexR * Math.sin(a) });
    }
    const hexD = hexPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
    paths.push(path(hexD, ctx, { strokeWidth: sw }));

    const innerHexR = hexR * 0.5;
    const innerPoints: { x: number; y: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      innerPoints.push({ x: cx + innerHexR * Math.cos(a), y: cy + innerHexR * Math.sin(a) });
    }
    const innerD = innerPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
    paths.push(path(innerD, ctx, { strokeWidth: sw * 0.7 }));

    for (const p of hexPoints) {
      paths.push(path(`M ${cx} ${cy} L ${p.x} ${p.y}`, ctx, { strokeWidth: sw * 0.4 }));
    }
  } else if (style === 3) {
    const arms = complexityInt(ctx, 3, 4, 4, 7);
    for (let a = 0; a < arms; a++) {
      const baseAngle = (a / arms) * Math.PI * 2;
      let d = '';
      const steps = 30;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const r = maxR * 0.1 + t * maxR * 0.8;
        const angle = baseAngle + t * Math.PI * 1.5;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        d += `${s === 0 ? 'M' : ' L'} ${x} ${y}`;
      }
      paths.push(path(d, ctx, { strokeWidth: sw * 0.8 }));
    }
  } else {
    const gridSize = complexityInt(ctx, 2, 2, 2, 4);
    const cellR = maxR * 0.8 / gridSize;
    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const gx = cx + (col - (gridSize - 1) / 2) * cellR * 1.2;
        const gy = cy + (row - (gridSize - 1) / 2) * cellR * 1.2;
        const gr = cellR * params.float(0.3, 0.45);
        circles.push({ cx: gx, cy: gy, r: gr, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw * 0.7 });
        if (params.bool(0.4)) {
          circles.push({ cx: gx, cy: gy, r: gr * 0.3, fill: '#1a1a2e', stroke: 'none' });
        }
      }
    }
  }

  const orbitDots = complexityInt(ctx, 0, 4, 4, 12);
  for (let i = 0; i < orbitDots; i++) {
    const angle = params.float(0, Math.PI * 2);
    const r = maxR * params.float(0.85, 1.05);
    circles.push({
      cx: cx + r * Math.cos(angle),
      cy: cy + r * Math.sin(angle),
      r: rimDotRadius(ctx, `orbit-${i}`),
      fill: '#1a1a2e',
      stroke: 'none',
    });
  }

  return makeSymbol(paths, circles, size);
}

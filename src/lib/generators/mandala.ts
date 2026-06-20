import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import {
  centerX,
  centerY,
  createContext,
  complexityInt,
  makeSymbol,
  path,
  pickLayoutIndex,
  type GeneratorContext,
} from './base';

type Paths = RunePath[];
type Circles = NonNullable<RuneSymbol['circles']>;

const INK = '#1a1a2e';

type PetalStyle = 'round' | 'pointed' | 'teardrop' | 'lotus' | 'diamond';

function pt(cx: number, cy: number, r: number, angle: number): { x: number; y: number } {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function roundPetalPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  angle: number,
  width: number
): string {
  const tip = pt(cx, cy, outerR, angle);
  const baseL = pt(cx, cy, innerR, angle - width);
  const baseR = pt(cx, cy, innerR, angle + width);
  const ctrlL = pt(cx, cy, (innerR + outerR) * 0.55, angle - width * 0.45);
  const ctrlR = pt(cx, cy, (innerR + outerR) * 0.55, angle + width * 0.45);
  return `M ${baseL.x} ${baseL.y} Q ${ctrlL.x} ${ctrlL.y} ${tip.x} ${tip.y} Q ${ctrlR.x} ${ctrlR.y} ${baseR.x} ${baseR.y} Z`;
}

function pointedPetalPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  angle: number,
  width: number
): string {
  const tip = pt(cx, cy, outerR, angle);
  const baseL = pt(cx, cy, innerR, angle - width);
  const baseR = pt(cx, cy, innerR, angle + width);
  const midL = pt(cx, cy, (innerR + outerR) * 0.5, angle - width * 0.35);
  const midR = pt(cx, cy, (innerR + outerR) * 0.5, angle + width * 0.35);
  return `M ${baseL.x} ${baseL.y} L ${midL.x} ${midL.y} L ${tip.x} ${tip.y} L ${midR.x} ${midR.y} L ${baseR.x} ${baseR.y} Z`;
}

function teardropPetalPath(
  cx: number,
  cy: number,
  ringR: number,
  angle: number,
  len: number,
  width: number
): string {
  const base = pt(cx, cy, ringR, angle);
  const tip = pt(cx, cy, ringR + len, angle);
  const perp = angle + Math.PI / 2;
  const w = width / 2;
  const c1 = {
    x: base.x + Math.cos(perp) * w * 0.6,
    y: base.y + Math.sin(perp) * w * 0.6,
  };
  const c2 = {
    x: base.x - Math.cos(perp) * w * 0.6,
    y: base.y - Math.sin(perp) * w * 0.6,
  };
  const mid = pt(cx, cy, ringR + len * 0.55, angle);
  const m1 = { x: mid.x + Math.cos(perp) * w, y: mid.y + Math.sin(perp) * w };
  const m2 = { x: mid.x - Math.cos(perp) * w, y: mid.y - Math.sin(perp) * w };
  return `M ${c1.x} ${c1.y} Q ${m1.x} ${m1.y} ${tip.x} ${tip.y} Q ${m2.x} ${m2.y} ${c2.x} ${c2.y} Z`;
}

function lotusPetalPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  angle: number,
  width: number
): string {
  const tip = pt(cx, cy, outerR, angle);
  const baseL = pt(cx, cy, innerR, angle - width * 1.1);
  const baseR = pt(cx, cy, innerR, angle + width * 1.1);
  const bulgeL = pt(cx, cy, (innerR + outerR) * 0.62, angle - width * 0.75);
  const bulgeR = pt(cx, cy, (innerR + outerR) * 0.62, angle + width * 0.75);
  const notch = pt(cx, cy, innerR * 1.05, angle);
  return `M ${baseL.x} ${baseL.y} Q ${bulgeL.x} ${bulgeL.y} ${tip.x} ${tip.y} Q ${bulgeR.x} ${bulgeR.y} ${baseR.x} ${baseR.y} Q ${notch.x} ${notch.y} ${baseL.x} ${baseL.y} Z`;
}

function diamondPetalPath(
  cx: number,
  cy: number,
  ringR: number,
  angle: number,
  len: number,
  width: number
): string {
  const center = pt(cx, cy, ringR, angle);
  const tip = pt(cx, cy, ringR + len, angle);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = width / 2;
  const p1 = { x: center.x - sin * hw, y: center.y + cos * hw };
  const p2 = { x: center.x + sin * hw, y: center.y - cos * hw };
  return `M ${p1.x} ${p1.y} L ${tip.x} ${tip.y} L ${p2.x} ${p2.y} Z`;
}

function petalPathForStyle(
  style: PetalStyle,
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  angle: number,
  width: number
): string {
  switch (style) {
    case 'pointed':
      return pointedPetalPath(cx, cy, innerR, outerR, angle, width);
    case 'teardrop':
      return teardropPetalPath(cx, cy, innerR, outerR - innerR, angle, (outerR - innerR) * width * 2);
    case 'lotus':
      return lotusPetalPath(cx, cy, innerR, outerR, angle, width);
    case 'diamond':
      return diamondPetalPath(cx, cy, innerR, angle, outerR - innerR, (outerR - innerR) * width * 2.5);
    default:
      return roundPetalPath(cx, cy, innerR, outerR, angle, width);
  }
}

function drawFlowerRing(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  count: number,
  rotation: number,
  petalStyle: PetalStyle,
  mode: 'filled' | 'stroke' | 'evenodd',
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const width = (Math.PI / count) * params.float(0.5, 0.82);
  const parts: string[] = [];

  for (let i = 0; i < count; i++) {
    const a = rotation + (i / count) * Math.PI * 2 + params.float(-0.03, 0.03);
    parts.push(petalPathForStyle(petalStyle, cx, cy, innerR, outerR, a, width));
  }

  if (mode === 'evenodd') {
    paths.push(
      path(parts.join(' '), ctx, {
        fill: INK,
        stroke: 'none',
        strokeWidth: 0,
        fillRule: 'evenodd',
      })
    );
  } else if (mode === 'filled') {
    for (const d of parts) {
      paths.push(path(d, ctx, { fill: INK, stroke: 'none', strokeWidth: 0 }));
    }
  } else {
    for (const d of parts) {
      paths.push(path(d, ctx, { strokeWidth: sw * 0.7, fill: 'none' }));
    }
  }
}

/** Concentric flowers — each ring larger, staggered rotation, alternating fill/stroke */
function drawLayeredFlowers(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const layers = complexityInt(ctx, 3, 4, 5, 7);
  const styles: PetalStyle[] = ['round', 'pointed', 'lotus', 'teardrop', 'diamond'];
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let l = 0; l < layers; l++) {
    const t0 = l / layers;
    const t1 = (l + 1) / layers;
    const inner = maxR * (0.04 + t0 * 0.82);
    const outer = maxR * (0.04 + t1 * 0.88);
    const count = complexityInt(ctx, 5, 6, 8, 14) + l * 2;
    const rotation = l * golden + params.float(0, Math.PI / count);
    const petalStyle = styles[l % styles.length];
    const mode = l % 3 === 0 ? 'filled' : l % 3 === 1 ? 'stroke' : 'evenodd';

    drawFlowerRing(cx, cy, inner, outer, count, rotation, petalStyle, mode, ctx, paths, sw, params);
  }

  circles.push({ cx, cy, r: maxR * 0.05, fill: INK, stroke: 'none' });
  if (params.bool(0.5)) {
    circles.push({ cx, cy, r: maxR * 0.09, fill: 'none', stroke: INK, strokeWidth: sw * 0.5 });
  }
}

/** Sunflower seed rings — teardrop seeds at increasing radii, golden-angle offset */
function drawSunflowerRings(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const rings = complexityInt(ctx, 3, 4, 5, 8);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let r = 0; r < rings; r++) {
    const ringR = maxR * ((r + 1) / (rings + 0.5)) * 0.92;
    const count = complexityInt(ctx, 6, 8, 12, 20) + r * 3;
    const seedLen = maxR * params.float(0.06, 0.12) * (1 + r * 0.08);
    const seedW = seedLen * params.float(0.55, 0.85);
    const rotation = r * golden * 2.4;

    for (let i = 0; i < count; i++) {
      const a = rotation + (i / count) * Math.PI * 2;
      const style = r % 3;
      if (style === 0) {
        paths.push(
          path(teardropPetalPath(cx, cy, ringR, a, seedLen, seedW), ctx, {
            fill: INK,
            stroke: 'none',
            strokeWidth: 0,
          })
        );
      } else if (style === 1) {
        paths.push(
          path(diamondPetalPath(cx, cy, ringR, a, seedLen * 0.9, seedW), ctx, {
            strokeWidth: sw * 0.55,
            fill: 'none',
          })
        );
      } else {
        const p = pt(cx, cy, ringR, a);
        circles.push({
          cx: p.x,
          cy: p.y,
          r: seedW * 0.35,
          fill: INK,
          stroke: 'none',
        });
      }
    }
  }

  drawFlowerRing(
    cx,
    cy,
    maxR * 0.02,
    maxR * 0.14,
    complexityInt(ctx, 5, 6, 8, 10),
    0,
    'round',
    'filled',
    ctx,
    paths,
    sw,
    params
  );
}

/** Nested flowers with even-odd cutouts so rings stay visible where they overlap */
function drawEvenOddFlowerGarden(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const rings = complexityInt(ctx, 3, 4, 5, 6);
  const styles: PetalStyle[] = ['lotus', 'round', 'pointed', 'teardrop'];

  for (let r = 0; r < rings; r++) {
    const inner = maxR * (0.06 + (r / rings) * 0.55);
    const outer = maxR * (0.06 + ((r + 1) / rings) * 0.58);
    const count = complexityInt(ctx, 6, 8, 10, 16) + r;
    const rotation = (r * Math.PI) / count + params.float(0, 0.2);
    drawFlowerRing(
      cx,
      cy,
      inner,
      outer,
      count,
      rotation,
      styles[r % styles.length],
      'evenodd',
      ctx,
      paths,
      sw,
      params
    );
  }

  drawFlowerRing(
    cx,
    cy,
    maxR * 0.01,
    maxR * 0.12,
    complexityInt(ctx, 4, 5, 6, 8),
    Math.PI / 8,
    'pointed',
    'stroke',
    ctx,
    paths,
    sw,
    params
  );
}

/** Daisy — filled center disk + stroked outer petals + optional inner petal ring */
function drawDaisyMandala(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const outerCount = complexityInt(ctx, 10, 12, 16, 24);
  drawFlowerRing(
    cx,
    cy,
    maxR * 0.22,
    maxR * 0.92,
    outerCount,
    params.float(0, Math.PI / outerCount),
    'round',
    'stroke',
    ctx,
    paths,
    sw,
    params
  );

  drawFlowerRing(
    cx,
    cy,
    maxR * 0.12,
    maxR * 0.38,
    complexityInt(ctx, 6, 8, 10, 14),
    Math.PI / complexityInt(ctx, 6, 8, 10, 14),
    params.pick(['pointed', 'lotus'] as const),
    'filled',
    ctx,
    paths,
    sw,
    params
  );

  circles.push({ cx, cy, r: maxR * 0.1, fill: INK, stroke: 'none' });
  if (params.bool(0.55)) {
    const dots = complexityInt(ctx, 6, 8, 10, 16);
    for (let i = 0; i < dots; i++) {
      const a = (i / dots) * Math.PI * 2;
      const p = pt(cx, cy, maxR * 0.16, a);
      circles.push({ cx: p.x, cy: p.y, r: maxR * 0.018, fill: INK, stroke: 'none' });
    }
  }
}

/** Multi-scale blooms — small filled inner flowers stepping outward in distinct bands */
function drawSteppedBlooms(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const steps = complexityInt(ctx, 3, 4, 5, 6);
  const petalStyles: PetalStyle[] = ['round', 'pointed', 'lotus', 'teardrop', 'diamond'];

  for (let s = 0; s < steps; s++) {
    const band = maxR * ((s + 1) / (steps + 0.4));
    const inner = band * params.float(0.55, 0.72);
    const outer = band * params.float(0.88, 0.98);
    const count = complexityInt(ctx, 5, 6, 8, 12) + s * 2;
    const rot = (s * Math.PI) / count;

    if (s % 2 === 0) {
      drawFlowerRing(
        cx,
        cy,
        inner,
        outer,
        count,
        rot,
        petalStyles[s % petalStyles.length],
        'filled',
        ctx,
        paths,
        sw,
        params
      );
    } else {
      drawFlowerRing(
        cx,
        cy,
        inner,
        outer,
        count,
        rot + Math.PI / count,
        petalStyles[s % petalStyles.length],
        'stroke',
        ctx,
        paths,
        sw,
        params
      );
    }

    if (params.bool(0.6)) {
      const dotCount = count;
      for (let i = 0; i < dotCount; i += 2) {
        const a = rot + (i / dotCount) * Math.PI * 2;
        const p = pt(cx, cy, (inner + outer) / 2, a);
        circles.push({
          cx: p.x,
          cy: p.y,
          r: maxR * params.float(0.012, 0.022),
          fill: INK,
          stroke: 'none',
        });
      }
    }
  }

  circles.push({ cx, cy, r: maxR * 0.04, fill: INK, stroke: 'none' });
}

/** Rose spiral — petals arranged in phyllotaxis spiral, multiple sizes */
function drawRoseSpiral(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const petals = complexityInt(ctx, 12, 18, 24, 36);
  const golden = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < petals; i++) {
    const t = i / petals;
    const a = i * golden;
    const ringR = maxR * (0.08 + t * 0.82);
    const len = maxR * params.float(0.05, 0.11) * (1 - t * 0.35);
    const w = len * params.float(0.5, 0.8);

    if (i % 3 === 0) {
      paths.push(
        path(teardropPetalPath(cx, cy, ringR, a, len, w), ctx, {
          fill: INK,
          stroke: 'none',
          strokeWidth: 0,
        })
      );
    } else {
      paths.push(
        path(roundPetalPath(cx, cy, ringR, ringR + len, a, w / (ringR + len)), ctx, {
          strokeWidth: sw * 0.55,
          fill: 'none',
        })
      );
    }
  }
}

/** Lotus mandala — wide layered lotus petals with ring outlines */
function drawLotusMandala(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const layers = complexityInt(ctx, 2, 3, 4, 5);

  for (let l = 0; l < layers; l++) {
    const inner = maxR * (0.05 + (l / layers) * 0.6);
    const outer = maxR * (0.05 + ((l + 1) / layers) * 0.65);
    const count = complexityInt(ctx, 6, 8, 10, 14);
    drawFlowerRing(
      cx,
      cy,
      inner,
      outer,
      count,
      (l * Math.PI) / count,
      'lotus',
      l === 0 ? 'filled' : l % 2 === 0 ? 'evenodd' : 'stroke',
      ctx,
      paths,
      sw,
      params
    );

    circles.push({
      cx,
      cy,
      r: outer * 0.98,
      stroke: INK,
      fill: 'none',
      strokeWidth: sw * 0.35,
    });
  }

  circles.push({ cx, cy, r: maxR * 0.06, fill: INK, stroke: 'none' });
}

function drawConcentricRings(
  cx: number,
  cy: number,
  maxR: number,
  count: number,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): number[] {
  const radii: number[] = [];
  for (let i = 1; i <= count; i++) {
    const r = (maxR / count) * i * params.float(0.92, 0.98);
    radii.push(r);
    circles.push({
      cx,
      cy,
      r,
      stroke: INK,
      fill: 'none',
      strokeWidth: sw * (i === count ? 1 : params.float(0.45, 0.75)),
    });
  }
  return radii;
}

function drawDotRing(
  cx: number,
  cy: number,
  radius: number,
  count: number,
  circles: Circles,
  params: GeneratorContext['params']
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const p = pt(cx, cy, radius, a);
    circles.push({
      cx: p.x,
      cy: p.y,
      r: radius * params.float(0.04, 0.08),
      fill: INK,
      stroke: 'none',
    });
  }
}

function drawSpokes(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  count: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const p1 = pt(cx, cy, innerR, a);
    const p2 = pt(cx, cy, outerR, a);
    paths.push(path(`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`, ctx, { strokeWidth: sw * 0.55 }));
  }
}

function drawStarRing(
  cx: number,
  cy: number,
  outerR: number,
  points: number,
  innerRatio: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number
): void {
  const innerR = outerR * innerRatio;
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const p = pt(cx, cy, r, a);
    d += `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`;
  }
  paths.push(path(`${d} Z`, ctx, { strokeWidth: sw * 0.8, fill: 'none' }));
}

/** Classic spiderweb — concentric rings, dot nodes, and radial spokes */
function drawSpiderwebSpokes(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const rings = complexityInt(ctx, 3, 4, 5, 8);
  const radii = drawConcentricRings(cx, cy, maxR, rings, circles, sw, params);
  const spokes = complexityInt(ctx, 8, 12, 16, 24);

  for (const r of radii) {
    drawDotRing(cx, cy, r, spokes, circles, params);
  }
  drawSpokes(cx, cy, maxR * 0.06, maxR, spokes, ctx, paths, sw);
  circles.push({ cx, cy, r: maxR * 0.05, fill: INK, stroke: 'none' });
}

/** Spoked wheel — radial lines with ring circles and optional dot intersections */
function drawSpiderwebWheel(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const spokes = complexityInt(ctx, 8, 12, 16, 24);
  drawSpokes(cx, cy, maxR * 0.08, maxR, spokes, ctx, paths, sw);

  const rings = complexityInt(ctx, 3, 4, 6, 8);
  for (let i = 1; i <= rings; i++) {
    const r = (maxR / rings) * i;
    circles.push({ cx, cy, r, stroke: INK, fill: 'none', strokeWidth: sw * 0.6 });
    if (params.bool(0.55)) {
      drawDotRing(cx, cy, r, spokes, circles, params);
    }
  }

  circles.push({ cx, cy, r: maxR * 0.05, fill: INK, stroke: 'none' });
  if (params.bool(0.45)) {
    drawStarRing(cx, cy, maxR * 0.2, params.pick([6, 8] as const), 0.5, ctx, paths, sw * 0.7);
  }
}

/** Arc-segment web — rings traced as alternating arc segments */
function drawSpiderwebArcs(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const rings = complexityInt(ctx, 2, 3, 4, 6);
  for (let i = 1; i <= rings; i++) {
    const r = (maxR / rings) * i;
    circles.push({ cx, cy, r, stroke: INK, fill: 'none', strokeWidth: sw * 0.65 });
    drawArcSegments(cx, cy, r, complexityInt(ctx, 6, 8, 12, 20), ctx, paths, sw, params);
  }

  const spokes = complexityInt(ctx, 6, 8, 10, 16);
  drawSpokes(cx, cy, maxR * 0.05, maxR * 0.95, spokes, ctx, paths, sw * 0.85);
  circles.push({ cx, cy, r: maxR * 0.04, fill: INK, stroke: 'none' });
}

/** Full classic web — rings, spokes, arcs or petals, dot nodes (previous default combo) */
function drawSpiderwebClassic(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const rings = complexityInt(ctx, 3, 4, 5, 7);
  const radii = drawConcentricRings(cx, cy, maxR, rings, circles, sw, params);
  drawSpokes(cx, cy, maxR * 0.1, maxR * 0.95, complexityInt(ctx, 8, 12, 16, 20), ctx, paths, sw);

  for (let r = 0; r < radii.length - 1; r++) {
    if (params.bool(0.6)) {
      drawFlowerRing(
        cx,
        cy,
        radii[r] * 0.94,
        radii[r + 1] * 0.96,
        complexityInt(ctx, 6, 8, 10, 14),
        (r * Math.PI) / complexityInt(ctx, 6, 8, 10, 14),
        'round',
        'stroke',
        ctx,
        paths,
        sw,
        params
      );
    } else {
      drawArcSegments(cx, cy, radii[r + 1], complexityInt(ctx, 8, 10, 14, 18), ctx, paths, sw, params);
    }
  }

  for (const r of radii) {
    if (params.bool(0.45)) {
      drawDotRing(cx, cy, r, complexityInt(ctx, 6, 10, 12, 20), circles, params);
    }
  }

  drawStarRing(cx, cy, maxR * 0.18, params.pick([6, 8] as const), 0.5, ctx, paths, sw * 0.7);
  circles.push({ cx, cy, r: maxR * 0.05, fill: INK, stroke: 'none' });
}

/** Flower center with a light spiderweb frame behind it */
function drawFlowerWebHybrid(
  cx: number,
  cy: number,
  maxR: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const rings = complexityInt(ctx, 2, 3, 4, 5);
  const radii = drawConcentricRings(cx, cy, maxR, rings, circles, sw * 0.85, params);
  const spokes = complexityInt(ctx, 8, 10, 12, 18);
  drawSpokes(cx, cy, maxR * 0.18, maxR, spokes, ctx, paths, sw * 0.5);

  for (const r of radii) {
    if (params.bool(0.5)) {
      drawDotRing(cx, cy, r, spokes, circles, params);
    }
  }

  drawFlowerRing(
    cx,
    cy,
    maxR * 0.04,
    maxR * 0.2,
    complexityInt(ctx, 6, 8, 10, 12),
    0,
    params.pick(['round', 'lotus', 'pointed'] as const),
    'filled',
    ctx,
    paths,
    sw,
    params
  );

  drawFlowerRing(
    cx,
    cy,
    maxR * 0.22,
    maxR * 0.55,
    complexityInt(ctx, 8, 10, 12, 16),
    Math.PI / complexityInt(ctx, 8, 10, 12, 16),
    'round',
    'stroke',
    ctx,
    paths,
    sw,
    params
  );

  circles.push({ cx, cy, r: maxR * 0.06, fill: INK, stroke: 'none' });
}

function drawArcSegments(
  cx: number,
  cy: number,
  radius: number,
  segments: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  for (let i = 0; i < segments; i += params.bool(0.5) ? 1 : 2) {
    const a1 = (i / segments) * Math.PI * 2;
    const a2 = ((i + 1) / segments) * Math.PI * 2;
    const p1 = pt(cx, cy, radius, a1);
    const p2 = pt(cx, cy, radius, a2);
    paths.push(
      path(`M ${p1.x} ${p1.y} A ${radius} ${radius} 0 0 1 ${p2.x} ${p2.y}`, ctx, {
        strokeWidth: sw * 0.7,
      })
    );
  }
}

/** Mandala — mostly flower designs, with occasional classic spiderweb patterns */
export function generateMandala(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: Paths = [];
  const circles: Circles = [];
  const maxR = size * 0.42;
  const sw = ctx.settings.strokeWeight;
  const style = pickLayoutIndex(ctx, 15, 'mandala-style');

  if (style === 0) {
    drawLayeredFlowers(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 1) {
    drawSunflowerRings(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 2) {
    drawEvenOddFlowerGarden(cx, cy, maxR, ctx, paths, sw, params);
  } else if (style === 3) {
    drawDaisyMandala(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 4) {
    drawSteppedBlooms(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 5) {
    drawRoseSpiral(cx, cy, maxR, ctx, paths, sw, params);
    circles.push({ cx, cy, r: maxR * 0.05, fill: INK, stroke: 'none' });
  } else if (style === 6) {
    drawLotusMandala(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 7) {
    drawLayeredFlowers(cx, cy, maxR, ctx, paths, circles, sw, params);
    drawSunflowerRings(cx, cy, maxR * 0.75, ctx, paths, circles, sw * 0.8, params);
  } else if (style === 8) {
    drawSteppedBlooms(cx, cy, maxR, ctx, paths, circles, sw, params);
    drawFlowerRing(
      cx,
      cy,
      maxR * 0.75,
      maxR * 0.95,
      complexityInt(ctx, 8, 10, 12, 16),
      0,
      'pointed',
      'stroke',
      ctx,
      paths,
      sw,
      params
    );
  } else if (style === 9) {
    drawEvenOddFlowerGarden(cx, cy, maxR * 0.9, ctx, paths, sw, params);
    drawDaisyMandala(cx, cy, maxR * 0.55, ctx, paths, circles, sw * 0.85, params);
    for (let i = 1; i <= 3; i++) {
      const r = (maxR / 3) * i;
      drawArcSegments(cx, cy, r, complexityInt(ctx, 8, 10, 12, 16), ctx, paths, sw, params);
    }
  } else if (style === 10) {
    drawSpiderwebSpokes(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 11) {
    drawSpiderwebWheel(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 12) {
    drawSpiderwebArcs(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else if (style === 13) {
    drawFlowerWebHybrid(cx, cy, maxR, ctx, paths, circles, sw, params);
  } else {
    drawSpiderwebClassic(cx, cy, maxR, ctx, paths, circles, sw, params);
  }

  if (settings.symmetry) {
    const rimDots = complexityInt(ctx, 0, 4, 6, 10);
    for (let i = 0; i < rimDots; i++) {
      const a = params.float(0, Math.PI * 2);
      const p = pt(cx, cy, maxR * params.float(0.9, 1.02), a);
      circles.push({
        cx: p.x,
        cy: p.y,
        r: size * params.float(0.012, 0.028),
        fill: INK,
        stroke: 'none',
      });
    }
  }

  return makeSymbol(paths, circles, size);
}

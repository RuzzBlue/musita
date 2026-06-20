import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import {
  centerX,
  centerY,
  createContext,
  complexityInt,
  makeSymbol,
  path,
  pickLayoutIndex,
  strokeW,
} from './base';
import { SeededRNG } from '../rng';

type Paths = RunePath[];
type CircleDefs = NonNullable<RuneSymbol['circles']>;

function sw(ctx: import('./base').GeneratorContext): number {
  return strokeW(ctx);
}

function shouldFill(ctx: import('./base').GeneratorContext, salt: string): boolean {
  const rng = new SeededRNG(`${ctx.seed}::gfill::${salt}::${ctx.codeMix}`);
  return rng.bool(0.45);
}

/** Icelandic galdrastafir — varied magical stave motifs */
export function generateGaldrastafir(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: Paths = [];
  const circles: CircleDefs = [];
  const margin = size * 0.14;
  const w = size - margin * 2;
  const h = size - margin * 2;
  const strokeWidth = sw(ctx);

  const style = pickLayoutIndex(ctx, 9, 'galdr-style');

  if (style === 0) {
    drawAegishjalmur(ctx, paths, circles, cx, cy, size * 0.38, strokeWidth);
  } else if (style === 1) {
    drawHookCross(ctx, paths, cx, cy, w, h, margin, strokeWidth);
  } else if (style === 2) {
    drawSquareStave(ctx, paths, cx, cy, w, strokeWidth);
  } else if (style === 3) {
    drawBindingRunes(ctx, paths, cx, h, margin, strokeWidth);
  } else if (style === 4) {
    drawGapaldurBars(ctx, paths, cx, h, margin, strokeWidth);
  } else if (style === 5) {
    drawRhombChain(ctx, paths, cx, margin, h, size, strokeWidth);
  } else if (style === 6) {
    drawCaligraphyWeave(ctx, paths, cx, cy, w, h, strokeWidth);
  } else if (style === 7) {
    drawFlagStaff(ctx, paths, cx, margin, h, size, strokeWidth);
  } else {
    drawMixedStave(ctx, paths, circles, cx, cy, w, h, margin, size, strokeWidth);
  }

  return makeSymbol(paths, circles, size);
}

/** Ægishjálmur — central ring, trident arms */
function drawAegishjalmur(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  circles: CircleDefs,
  cx: number,
  cy: number,
  maxR: number,
  sw: number
): void {
  const { params } = ctx;
  circles.push({ cx, cy, r: maxR * 0.14, fill: '#1a1a2e', stroke: 'none' });
  circles.push({ cx, cy, r: maxR * 0.22, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw * 0.7 });

  const arms = complexityInt(ctx, 6, 8, 8, 10);
  for (let i = 0; i < arms; i++) {
    const angle = (i / arms) * Math.PI * 2 - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const r0 = maxR * 0.25;
    const r1 = maxR * 0.95;
    const x0 = cx + r0 * cos;
    const y0 = cy + r0 * sin;
    const x1 = cx + r1 * cos;
    const y1 = cy + r1 * sin;
    paths.push(path(`M ${x0} ${y0} L ${x1} ${y1}`, ctx, { strokeWidth: sw }));

    const perpX = -sin;
    const perpY = cos;
    const fork = maxR * params.float(0.1, 0.16);
    const fx = cx + r1 * 0.88 * cos;
    const fy = cy + r1 * 0.88 * sin;
    paths.push(path(`M ${fx - perpX * fork} ${fy - perpY * fork} L ${fx + perpX * fork} ${fy + perpY * fork}`, ctx, { strokeWidth: sw }));
    const hookLen = fork * params.float(0.7, 1.1);
    paths.push(path(`M ${x1} ${y1} L ${x1 + cos * hookLen * 0.3} ${y1 + sin * hookLen * 0.3}`, ctx, { strokeWidth: sw * 0.85 }));
    paths.push(
      path(
        `M ${x1} ${y1} Q ${x1 + perpX * hookLen} ${y1 + perpY * hookLen} ${x1 + cos * hookLen * 0.2} ${y1 + sin * hookLen * 0.2}`,
        ctx,
        { strokeWidth: sw * 0.8 }
      )
    );
  }
}

function drawHookCross(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  cy: number,
  w: number,
  h: number,
  margin: number,
  sw: number
): void {
  const { params } = ctx;
  const arm = Math.min(w, h) * params.float(0.32, 0.42);
  paths.push(path(`M ${cx - arm} ${cy} L ${cx + arm} ${cy}`, ctx, { strokeWidth: sw }));
  paths.push(path(`M ${cx} ${margin} L ${cx} ${margin + h}`, ctx, { strokeWidth: sw }));

  const hook = arm * params.float(0.18, 0.28);
  const ends = [
    { x: cx + arm, y: cy, dx: 1, dy: 0 },
    { x: cx - arm, y: cy, dx: -1, dy: 0 },
    { x: cx, y: margin, dx: 0, dy: -1 },
    { x: cx, y: margin + h, dx: 0, dy: 1 },
  ];
  for (const e of ends) {
    paths.push(
      path(
        `M ${e.x} ${e.y} Q ${e.x + e.dx * hook * 0.3 + (-e.dy) * hook} ${e.y + e.dy * hook * 0.3 + e.dx * hook} ${e.x + e.dx * hook * 0.5} ${e.y + e.dy * hook * 0.5}`,
        ctx,
        { strokeWidth: sw * 0.9 }
      )
    );
  }
}

function drawSquareStave(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  cy: number,
  w: number,
  sw: number
): void {
  const { params, size } = ctx;
  const half = w * params.float(0.38, 0.48);
  const left = cx - half;
  const right = cx + half;
  const top = cy - half;
  const bottom = cy + half;
  paths.push(path(`M ${left} ${top} L ${right} ${top} L ${right} ${bottom} L ${left} ${bottom} Z`, ctx, { strokeWidth: sw }));

  const inner = half * params.float(0.45, 0.65);
  if (params.bool(0.6)) {
    paths.push(path(`M ${cx - inner} ${cy} L ${cx + inner} ${cy}`, ctx, { strokeWidth: sw * 0.9 }));
    paths.push(path(`M ${cx} ${cy - inner} L ${cx} ${cy + inner}`, ctx, { strokeWidth: sw * 0.9 }));
  }
  const marks = complexityInt(ctx, 2, 3, 4, 6);
  for (let i = 0; i < marks; i++) {
    const side = pickLayoutIndex(ctx, 4, `sq-mark-${i}`);
    const t = params.float(0.15, 0.85);
    const m = size * params.float(0.04, 0.1);
    if (side === 0) {
      paths.push(path(`M ${left} ${top + (bottom - top) * t} L ${left + m} ${top + (bottom - top) * t}`, ctx, { strokeWidth: sw * 0.8 }));
    } else if (side === 1) {
      paths.push(path(`M ${right - m} ${top + (bottom - top) * t} L ${right} ${top + (bottom - top) * t}`, ctx, { strokeWidth: sw * 0.8 }));
    } else if (side === 2) {
      paths.push(path(`M ${left + (right - left) * t} ${top} L ${left + (right - left) * t} ${top + m}`, ctx, { strokeWidth: sw * 0.8 }));
    } else {
      paths.push(path(`M ${left + (right - left) * t} ${bottom - m} L ${left + (right - left) * t} ${bottom}`, ctx, { strokeWidth: sw * 0.8 }));
    }
  }
}

function drawBindingRunes(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  h: number,
  margin: number,
  sw: number
): void {
  const { params, size } = ctx;
  const bands = complexityInt(ctx, 2, 3, 3, 5);
  const bandH = h / (bands + 0.5);
  for (let b = 0; b < bands; b++) {
    const y = margin + bandH * (b + 0.5);
    const kind = pickLayoutIndex(ctx, 4, `bind-${b}`);
    const spread = size * params.float(0.15, 0.28);
    if (kind === 0) {
      paths.push(path(`M ${cx - spread} ${y} L ${cx + spread} ${y}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${cx} ${y - bandH * 0.25} L ${cx} ${y + bandH * 0.25}`, ctx, { strokeWidth: sw }));
    } else if (kind === 1) {
      paths.push(path(`M ${cx - spread} ${y - bandH * 0.2} L ${cx + spread * 0.3} ${y + bandH * 0.2}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${cx + spread} ${y - bandH * 0.2} L ${cx - spread * 0.3} ${y + bandH * 0.2}`, ctx, { strokeWidth: sw }));
    } else if (kind === 2) {
      const z = spread * 0.8;
      paths.push(path(`M ${cx - z} ${y - bandH * 0.15} L ${cx + z} ${y - bandH * 0.15} L ${cx - z} ${y + bandH * 0.15} L ${cx + z} ${y + bandH * 0.15}`, ctx, { strokeWidth: sw }));
    } else {
      paths.push(path(`M ${cx} ${y - bandH * 0.3} L ${cx - spread} ${y} L ${cx} ${y + bandH * 0.3}`, ctx, { strokeWidth: sw }));
    }
  }
}

function drawGapaldurBars(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  h: number,
  margin: number,
  sw: number
): void {
  const { params, size } = ctx;
  const gap = size * params.float(0.1, 0.2);
  const left = cx - gap;
  const right = cx + gap;
  const top = margin + h * 0.08;
  const bottom = margin + h * 0.92;
  paths.push(path(`M ${left} ${top} L ${left} ${bottom}`, ctx, { strokeWidth: sw }));
  paths.push(path(`M ${right} ${top} L ${right} ${bottom}`, ctx, { strokeWidth: sw }));

  const bars = complexityInt(ctx, 2, 3, 4, 6);
  for (let i = 0; i < bars; i++) {
    const y = top + (i + 1) / (bars + 1) * (bottom - top);
    paths.push(path(`M ${left} ${y} L ${right} ${y}`, ctx, { strokeWidth: sw * 0.9 }));
    if (params.bool(0.5)) {
      const hook = size * 0.06;
      paths.push(path(`M ${left} ${y} L ${left - hook} ${y + hook}`, ctx, { strokeWidth: sw * 0.8 }));
      paths.push(path(`M ${right} ${y} L ${right + hook} ${y + hook}`, ctx, { strokeWidth: sw * 0.8 }));
    }
  }
}

function drawRhombChain(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  h: number,
  size: number,
  sw: number
): void {
  const { params } = ctx;
  const x = cx + params.float(-size * 0.06, size * 0.06);
  const top = margin + h * 0.1;
  const bottom = margin + h * 0.9;
  paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth: sw }));

  const count = complexityInt(ctx, 2, 3, 3, 5);
  for (let i = 0; i < count; i++) {
    const y = top + (i + 1) / (count + 1) * (bottom - top);
    const half = size * params.float(0.05, 0.1);
    const side = params.bool() ? 1 : -1;
    const rx = x + side * half * params.float(1.2, 1.8);
    const filled = shouldFill(ctx, `rhomb-${i}-${y}`);
    if (pickLayoutIndex(ctx, 2, `half-${i}`) === 0) {
      paths.push(
        path(`M ${x} ${y} L ${rx} ${y - half} L ${rx} ${y} Z`, ctx, {
          strokeWidth: sw * 0.85,
          fill: filled ? '#1a1a2e' : 'none',
        })
      );
    } else {
      paths.push(path(`M ${x} ${y} L ${rx} ${y}`, ctx, { strokeWidth: sw }));
      paths.push(
        path(
          `M ${rx} ${y - half} L ${rx + side * half} ${y} L ${rx} ${y + half} L ${rx - side * half} ${y} Z`,
          ctx,
          { strokeWidth: sw * 0.85, fill: filled ? '#1a1a2e' : 'none' }
        )
      );
    }
  }
}

function drawCaligraphyWeave(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  cy: number,
  w: number,
  h: number,
  sw: number
): void {
  const { params } = ctx;
  const curves = complexityInt(ctx, 2, 3, 3, 5);
  for (let i = 0; i < curves; i++) {
    const kind = pickLayoutIndex(ctx, 3, `cal-${i}`);
    const bend = w * params.float(0.2, 0.38);
    if (kind === 0) {
      paths.push(
        path(
          `M ${cx - w * 0.4} ${cy - h * 0.3} C ${cx - bend} ${cy - h * 0.45} ${cx + bend} ${cy - h * 0.15} ${cx + w * 0.4} ${cy + h * 0.05}`,
          ctx,
          { strokeWidth: sw }
        )
      );
    } else if (kind === 1) {
      paths.push(
        path(
          `M ${cx + w * 0.35} ${cy - h * 0.35} C ${cx + bend * 0.5} ${cy} ${cx - bend * 0.5} ${cy} ${cx - w * 0.35} ${cy + h * 0.35}`,
          ctx,
          { strokeWidth: sw }
        )
      );
    } else {
      paths.push(
        path(
          `M ${cx} ${cy - h * 0.38} Q ${cx - bend} ${cy} ${cx} ${cy + h * 0.38} Q ${cx + bend} ${cy} ${cx} ${cy - h * 0.38}`,
          ctx,
          { strokeWidth: sw * 0.9 }
        )
      );
    }
  }
}

function drawFlagStaff(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  h: number,
  size: number,
  sw: number
): void {
  const { params } = ctx;
  const top = margin + h * 0.1;
  const bottom = margin + h * 0.9;
  paths.push(path(`M ${cx} ${top} L ${cx} ${bottom}`, ctx, { strokeWidth: sw }));

  const flags = complexityInt(ctx, 3, 4, 5, 7);
  for (let i = 0; i < flags; i++) {
    const y = top + (i + 1) / (flags + 1) * (bottom - top);
    const dir = params.bool() ? 1 : -1;
    const len = size * params.float(0.12, 0.26);
    paths.push(path(`M ${cx} ${y} L ${cx + dir * len} ${y}`, ctx, { strokeWidth: sw }));
    if (params.bool(0.55)) {
      paths.push(path(`M ${cx + dir * len} ${y} L ${cx + dir * len} ${y + size * 0.05}`, ctx, { strokeWidth: sw * 0.8 }));
    }
    if (params.bool(0.4)) {
      paths.push(path(`M ${cx} ${y} L ${cx - dir * len * 0.5} ${y}`, ctx, { strokeWidth: sw * 0.75 }));
    }
  }
}

function drawMixedStave(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  circles: CircleDefs,
  cx: number,
  cy: number,
  w: number,
  h: number,
  margin: number,
  size: number,
  sw: number
): void {
  const { params } = ctx;
  const r = Math.min(w, h) * params.float(0.28, 0.38);
  circles.push({ cx, cy, r, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw * 0.8 });

  if (params.bool(0.7)) {
    drawHookCross(ctx, paths, cx, cy, w, h, margin, sw);
  } else {
    paths.push(path(`M ${cx - r * 0.7} ${cy} L ${cx + r * 0.7} ${cy}`, ctx, { strokeWidth: sw }));
    paths.push(path(`M ${cx} ${cy - r * 0.7} L ${cx} ${cy + r * 0.7}`, ctx, { strokeWidth: sw }));
  }

  const corners = complexityInt(ctx, 2, 3, 4, 4);
  for (let c = 0; c < corners; c++) {
    const angle = (c / corners) * Math.PI * 2 + params.float(-0.2, 0.2);
    const dist = r * params.float(1.05, 1.25);
    const px = cx + Math.cos(angle) * dist;
    const py = cy + Math.sin(angle) * dist;
    const half = size * params.float(0.04, 0.08);
    const filled = shouldFill(ctx, `mix-${c}`);
    paths.push(
      path(
        `M ${px} ${py - half} L ${px + half} ${py} L ${px} ${py + half} L ${px - half} ${py} Z`,
        ctx,
        { strokeWidth: sw * 0.8, fill: filled ? '#1a1a2e' : 'none' }
      )
    );
    paths.push(path(`M ${cx + Math.cos(angle) * r} ${cy + Math.sin(angle) * r} L ${px} ${py}`, ctx, { strokeWidth: sw * 0.7 }));
  }
}

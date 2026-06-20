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

function off(x: number, y: number, angle: number, dist: number): { x: number; y: number } {
  return { x: x + dist * Math.cos(angle), y: y + dist * Math.sin(angle) };
}

function pushFilled(d: string, ctx: GeneratorContext, paths: Paths): void {
  paths.push(path(d, ctx, { strokeWidth: 0, stroke: 'none', fill: INK }));
}

function pushStroke(d: string, ctx: GeneratorContext, paths: Paths, sw: number, scale = 1): void {
  paths.push(path(d, ctx, { strokeWidth: sw * scale, stroke: INK, fill: 'none' }));
}

/** Classic tribal tusk — wide base tapering to a sharp curved tip */
function tuskPath(
  bx: number,
  by: number,
  angle: number,
  length: number,
  width: number,
  bulge: number
): string {
  const perp = angle + Math.PI / 2;
  const tip = off(bx, by, angle, length);
  const p1 = off(bx, by, perp, width);
  const p2 = off(bx, by, perp + Math.PI, width);
  const mid = off(bx, by, angle, length * 0.52);
  const ctrl = off(mid.x, mid.y, perp, bulge);
  const inner = off(bx, by, angle, length * 0.08);
  const p2n = off(inner.x, inner.y, perp + Math.PI, width * 0.35);
  return `M ${p1.x} ${p1.y} Q ${ctrl.x} ${ctrl.y} ${tip.x} ${tip.y} L ${p2n.x} ${p2n.y} L ${p2.x} ${p2.y} Z`;
}

function drawMirroredTusks(
  cx: number,
  cy: number,
  count: number,
  maxLen: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  for (let i = 0; i < count; i++) {
    const spread = params.float(0.25, 0.85);
    const baseAngle = -Math.PI / 2 + (i - (count - 1) / 2) * spread * 0.55;
    const len = maxLen * params.float(0.55, 1);
    const w = maxLen * params.float(0.1, 0.18);
    const bulge = w * params.float(0.8, 1.6) * (params.bool(0.5) ? 1 : -1);
    const dist = maxLen * params.float(0.05, 0.2);
    const bx = cx + dist * Math.cos(baseAngle + Math.PI);
    const by = cy + dist * Math.sin(baseAngle + Math.PI);

    pushFilled(tuskPath(bx, by, baseAngle, len, w, bulge), ctx, paths);
    const mirrorAngle = Math.PI - baseAngle;
    const mbx = cx + dist * Math.cos(mirrorAngle + Math.PI);
    const mby = cy + dist * Math.sin(mirrorAngle + Math.PI);
    pushFilled(tuskPath(mbx, mby, mirrorAngle, len, w, -bulge), ctx, paths);
  }
}

function drawMaoriHook(
  cx: number,
  cy: number,
  size: number,
  facing: number,
  ctx: GeneratorContext,
  paths: Paths
): void {
  const cos = Math.cos(facing);
  const sin = Math.sin(facing);
  const w = (lx: number, ly: number) => ({
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos,
  });

  const outer = [
    w(-size * 0.15, -size * 0.08),
    w(size * 0.35, -size * 0.12),
    w(size * 0.42, -size * 0.35),
    w(size * 0.28, -size * 0.48),
    w(-size * 0.05, -size * 0.38),
    w(-size * 0.38, -size * 0.08),
    w(-size * 0.42, size * 0.18),
    w(-size * 0.28, size * 0.42),
    w(size * 0.02, size * 0.48),
    w(size * 0.32, size * 0.35),
    w(size * 0.38, size * 0.12),
    w(size * 0.08, size * 0.05),
  ];

  const d = outer.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';
  pushFilled(d, ctx, paths);
}

function drawParallelBand(
  cx: number,
  cy: number,
  bandW: number,
  bandH: number,
  angle: number,
  lineCount: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const hw = bandW / 2;
  const hh = bandH / 2;
  const corners = [
    { x: -hw, y: -hh },
    { x: hw, y: -hh },
    { x: hw, y: hh },
    { x: -hw, y: hh },
  ].map((p) => ({
    x: cx + p.x * cos - p.y * sin,
    y: cy + p.x * sin + p.y * cos,
  }));

  pushFilled(
    corners.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z',
    ctx,
    paths
  );

  const gap = bandH / (lineCount + 1);
  for (let i = 1; i <= lineCount; i++) {
    const y = -hh + gap * i;
    const a = { x: cx + (-hw * 0.85) * cos - y * sin, y: cy + (-hw * 0.85) * sin + y * cos };
    const b = { x: cx + (hw * 0.85) * cos - y * sin, y: cy + (hw * 0.85) * sin + y * cos };
    pushStroke(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, ctx, paths, sw, 0.35);
  }
}

function drawTriskelionArms(
  cx: number,
  cy: number,
  radius: number,
  arms: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  for (let a = 0; a < arms; a++) {
    const baseA = (a / arms) * Math.PI * 2 - Math.PI / 2;
    const len = radius * params.float(0.75, 1);
    const w = radius * params.float(0.14, 0.22);
    const bx = cx + radius * 0.12 * Math.cos(baseA);
    const by = cy + radius * 0.12 * Math.sin(baseA);
    pushFilled(tuskPath(bx, by, baseA, len, w, w * params.float(0.9, 1.5)), ctx, paths);
  }
}

function drawSunBurst(
  cx: number,
  cy: number,
  radius: number,
  rays: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  params: GeneratorContext['params']
): void {
  circles.push({ cx, cy, r: radius * 0.22, fill: INK, stroke: 'none' });
  circles.push({ cx, cy, r: radius * 0.38, fill: INK, stroke: 'none' });

  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + params.float(-0.08, 0.08);
    const len = radius * params.float(0.55, 0.95);
    const w = radius * params.float(0.08, 0.14);
    const bx = cx + radius * 0.32 * Math.cos(a);
    const by = cy + radius * 0.32 * Math.sin(a);
    pushFilled(tuskPath(bx, by, a, len, w, w * (params.bool(0.5) ? 1.1 : -1.1)), ctx, paths);
  }
}

function drawEmblemWithSlashes(
  cx: number,
  cy: number,
  size: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const w = size * 0.42;
  const h = size * 0.48;
  pushFilled(
    `M ${cx} ${cy - h} C ${cx + w * 1.1} ${cy - h * 0.5} ${cx + w} ${cy + h * 0.6} ${cx} ${cy + h} C ${cx - w} ${cy + h * 0.6} ${cx - w * 1.1} ${cy - h * 0.5} ${cx} ${cy - h} Z`,
    ctx,
    paths
  );

  const slashCount = complexityInt(ctx, 2, 3, 4, 6);
  for (let i = 0; i < slashCount; i++) {
    const t = (i + 1) / (slashCount + 1);
    const y = cy - h * 0.55 + t * h * 1.1;
    const halfW = w * params.float(0.35, 0.75) * Math.sin(t * Math.PI);
    pushStroke(`M ${cx - halfW} ${y} L ${cx + halfW} ${y}`, ctx, paths, sw, 0.4);
  }
}

function drawCrownSpikes(
  cx: number,
  cy: number,
  width: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const spikes = complexityInt(ctx, 3, 4, 5, 9);
  const baseY = cy + width * 0.25;
  pushFilled(
    `M ${cx - width * 0.5} ${baseY} L ${cx + width * 0.5} ${baseY} L ${cx + width * 0.5} ${baseY + width * 0.12} L ${cx - width * 0.5} ${baseY + width * 0.12} Z`,
    ctx,
    paths
  );

  for (let i = 0; i < spikes; i++) {
    const t = i / (spikes - 1 || 1);
    const bx = cx - width * 0.42 + t * width * 0.84;
    const angle = -Math.PI / 2 + (t - 0.5) * params.float(0.3, 0.7);
    const len = width * params.float(0.35, 0.55);
    const w = width * params.float(0.06, 0.11);
    pushFilled(tuskPath(bx, baseY, angle, len, w, w * 1.2), ctx, paths);
  }
}

function drawFlowBand(
  cx: number,
  cy: number,
  size: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const thick = size * params.float(0.12, 0.2);
  const amp = size * params.float(0.28, 0.42);
  const span = size * 0.55;

  const outerPts: { x: number; y: number }[] = [];
  const innerPts: { x: number; y: number }[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = cx - span + t * 2 * span;
    const y = cy + Math.sin(t * Math.PI * 2) * amp * 0.5;
    const nx = -Math.sin(t * Math.PI * 2) * amp * 0.5;
    const ny = Math.cos(t * Math.PI * 2) * amp * 0.25;
    const nLen = Math.hypot(nx, ny) || 1;
    outerPts.push({ x: x + (nx / nLen) * thick, y: y + (ny / nLen) * thick });
    innerPts.push({ x: x - (nx / nLen) * thick, y: y - (ny / nLen) * thick });
  }

  const d =
    outerPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') +
    ' ' +
    [...innerPts].reverse().map((p) => `L ${p.x} ${p.y}`).join(' ') +
    ' Z';
  pushFilled(d, ctx, paths);
}

function drawLinkedChain(
  cx: number,
  cy: number,
  size: number,
  links: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const linkW = size * 0.22;
  const linkH = size * 0.14;
  const totalW = links * linkW * 0.85;
  for (let i = 0; i < links; i++) {
    const lx = cx - totalW / 2 + i * linkW * 0.85 + linkW / 2;
    const ly = cy + Math.sin(i * 1.2) * linkH * params.float(0.3, 0.8);
    const rot = params.float(-0.35, 0.35);
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    const hw = linkW / 2;
    const hh = linkH / 2;
    const pts = [
      { x: -hw, y: -hh },
      { x: hw, y: -hh },
      { x: hw, y: hh },
      { x: -hw, y: hh },
    ].map((p) => ({ x: lx + p.x * cos - p.y * sin, y: ly + p.x * sin + p.y * cos }));
    pushFilled(
      pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z',
      ctx,
      paths
    );
    pushStroke(
      `M ${pts[0].x + hw * 0.3 * cos} ${pts[0].y + hw * 0.3 * sin} Q ${lx} ${ly - hh * 1.3} ${pts[1].x - hw * 0.3 * cos} ${pts[1].y - hw * 0.3 * sin}`,
      ctx,
      paths,
      sw,
      0.45
    );
  }
}

/** Sharp isosceles triangle ray — classic Polynesian sun motif */
function triangleRayPath(
  bx: number,
  by: number,
  angle: number,
  length: number,
  baseW: number
): string {
  const tip = off(bx, by, angle, length);
  const p1 = off(bx, by, angle + Math.PI / 2, baseW / 2);
  const p2 = off(bx, by, angle - Math.PI / 2, baseW / 2);
  return `M ${p1.x} ${p1.y} L ${tip.x} ${tip.y} L ${p2.x} ${p2.y} Z`;
}

function drawTriangleSun(
  cx: number,
  cy: number,
  radius: number,
  rays: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  params: GeneratorContext['params']
): void {
  const coreR = radius * params.float(0.14, 0.22);
  circles.push({ cx, cy, r: coreR, fill: INK, stroke: 'none' });
  if (params.bool(0.5)) {
    circles.push({ cx, cy, r: coreR * 0.45, fill: 'none', stroke: INK, strokeWidth: 1.5 });
  }

  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 - Math.PI / 2 + params.float(-0.05, 0.05);
    const len = radius * params.float(0.55, 0.92);
    const baseW = radius * params.float(0.1, 0.18);
    const bx = cx + coreR * 0.85 * Math.cos(a);
    const by = cy + coreR * 0.85 * Math.sin(a);
    pushFilled(triangleRayPath(bx, by, a, len, baseW), ctx, paths);
  }

  if (params.bool(0.4)) {
    const innerRays = Math.max(3, Math.floor(rays / 2));
    for (let i = 0; i < innerRays; i++) {
      const a = (i / innerRays) * Math.PI * 2 + Math.PI / innerRays;
      const bx = cx + coreR * 0.5 * Math.cos(a);
      const by = cy + coreR * 0.5 * Math.sin(a);
      pushFilled(
        triangleRayPath(bx, by, a, radius * params.float(0.25, 0.38), radius * params.float(0.06, 0.1)),
        ctx,
        paths
      );
    }
  }
}

/** Koru-style spiral — thick band tapering to a sharp point (Maori fern curl) */
function drawKoruSpiral(
  cx: number,
  cy: number,
  size: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const turns = params.float(1.1, 1.65);
  const startA = params.float(0, Math.PI * 2);
  const steps = 36;
  const outerPts: { x: number; y: number }[] = [];
  const innerPts: { x: number; y: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startA + t * turns * Math.PI * 2;
    const r = size * (0.1 + t * 0.82);
    const halfW = size * 0.2 * (1 - t * 0.95) + size * 0.012;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    outerPts.push({ x: x + nx * halfW, y: y + ny * halfW });
    innerPts.push({ x: x - nx * halfW, y: y - ny * halfW });
  }

  const d =
    outerPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') +
    ' ' +
    [...innerPts].reverse().map((p) => `L ${p.x} ${p.y}`).join(' ') +
    ' Z';
  pushFilled(d, ctx, paths);

  const tipA = startA + turns * Math.PI * 2;
  const tipR = size * (0.1 + 0.82);
  const tip = { x: cx + tipR * Math.cos(tipA), y: cy + tipR * Math.sin(tipA) };
  const tw = size * 0.04;
  const p1 = off(tip.x, tip.y, tipA + Math.PI / 2, tw);
  const p2 = off(tip.x, tip.y, tipA - Math.PI / 2, tw);
  pushFilled(`M ${p1.x} ${p1.y} L ${tip.x} ${tip.y} L ${p2.x} ${p2.y} Z`, ctx, paths);
}

function drawDoubleKoru(
  cx: number,
  cy: number,
  size: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const gap = size * params.float(0.08, 0.18);
  drawKoruSpiral(cx - gap, cy, size * 0.85, ctx, paths, params);
  drawKoruSpiral(cx + gap, cy, size * 0.85, ctx, paths, params);
}

/** Marquesan-style stacked black bars with parallel line hatching */
function drawMarquesanBands(
  cx: number,
  cy: number,
  width: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const bands = complexityInt(ctx, 2, 3, 4, 5);
  const totalH = width * 0.75;
  const bandH = totalH / (bands * 1.35);
  const startY = cy - totalH / 2;

  for (let b = 0; b < bands; b++) {
    const y = startY + b * bandH * 1.35;
    const bw = width * params.float(0.75, 1.05);
    pushFilled(
      `M ${cx - bw / 2} ${y} L ${cx + bw / 2} ${y} L ${cx + bw / 2} ${y + bandH} L ${cx - bw / 2} ${y + bandH} Z`,
      ctx,
      paths
    );

    const lines = complexityInt(ctx, 3, 4, 6, 9);
    const gap = bandH / (lines + 1);
    for (let i = 1; i <= lines; i++) {
      const ly = y + gap * i;
      pushStroke(
        `M ${cx - bw * 0.42} ${ly} L ${cx + bw * 0.42} ${ly}`,
        ctx,
        paths,
        sw,
        0.32
      );
    }
  }
}

/** Curved row of sharp shark-tooth triangles along an arc */
function drawSharkTeeth(
  cx: number,
  cy: number,
  radius: number,
  count: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const span = params.pick([Math.PI * 0.9, Math.PI * 1.2, Math.PI * 1.6, Math.PI * 2] as const);
  const startA = -span / 2 - Math.PI / 2;

  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const a = startA + t * span;
    const len = radius * params.float(0.18, 0.32);
    const baseW = radius * params.float(0.1, 0.16);
    const bx = cx + radius * 0.55 * Math.cos(a);
    const by = cy + radius * 0.55 * Math.sin(a);
    pushFilled(triangleRayPath(bx, by, a, len, baseW), ctx, paths);
  }

  if (params.bool(0.55)) {
    pushFilled(
      `M ${cx - radius * 0.35} ${cy + radius * 0.15} L ${cx + radius * 0.35} ${cy + radius * 0.15} L ${cx + radius * 0.35} ${cy + radius * 0.28} L ${cx - radius * 0.35} ${cy + radius * 0.28} Z`,
      ctx,
      paths
    );
  }
}

/** Stacked chevron / spearhead rows — common arm-band tribal pattern */
function drawChevronStack(
  cx: number,
  cy: number,
  size: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const rows = complexityInt(ctx, 2, 3, 4, 6);
  const rowH = size * 0.14;
  const startY = cy - (rows * rowH * 1.15) / 2;

  for (let r = 0; r < rows; r++) {
    const y = startY + r * rowH * 1.15;
    const chevrons = complexityInt(ctx, 3, 4, 5, 8);
    const totalW = size * params.float(0.85, 1.1);
    const cw = totalW / chevrons;

    for (let c = 0; c < chevrons; c++) {
      const bx = cx - totalW / 2 + c * cw + cw / 2;
      const dir = r % 2 === 0 ? -1 : 1;
      const tipY = y + dir * rowH * params.float(0.55, 0.85);
      pushFilled(
        `M ${bx - cw * 0.38} ${y} L ${bx} ${tipY} L ${bx + cw * 0.38} ${y} Z`,
        ctx,
        paths
      );
    }
  }
}

/** Radial fan of sharp triangular spears from center */
function drawSpearFan(
  cx: number,
  cy: number,
  radius: number,
  count: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  params: GeneratorContext['params']
): void {
  circles.push({ cx, cy, r: radius * 0.12, fill: INK, stroke: 'none' });

  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    const len = radius * params.float(0.5, 0.88);
    const baseW = radius * params.float(0.08, 0.14);
    pushFilled(triangleRayPath(cx, cy, a, len, baseW), ctx, paths);
  }
}

/** Thick zigzag band — bold black sawtooth strip */
function drawZigzagBand(
  cx: number,
  cy: number,
  width: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const teeth = complexityInt(ctx, 4, 5, 7, 11);
  const thick = width * params.float(0.14, 0.22);
  const span = width * 0.9;
  const toothW = span / teeth;
  const amp = thick * params.float(0.7, 1.1);

  const topPts: { x: number; y: number }[] = [];
  const botPts: { x: number; y: number }[] = [];
  for (let i = 0; i <= teeth; i++) {
    const x = cx - span / 2 + i * toothW;
    const peak = i % 2 === 0;
    topPts.push({ x, y: cy - thick / 2 + (peak ? -amp : 0) });
    botPts.push({ x, y: cy + thick / 2 + (peak ? 0 : amp) });
  }

  const d =
    topPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') +
    ' ' +
    [...botPts].reverse().map((p) => `L ${p.x} ${p.y}`).join(' ') +
    ' Z';
  pushFilled(d, ctx, paths);
}

/** Partial arc ring with outward triangle spikes */
function drawArcSpikes(
  cx: number,
  cy: number,
  radius: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const spikes = complexityInt(ctx, 5, 7, 9, 14);
  const span = params.pick([Math.PI * 1.1, Math.PI * 1.4, Math.PI * 1.8] as const);
  const startA = -Math.PI / 2 - span / 2;
  const arcR = radius * 0.65;
  const thick = radius * params.float(0.1, 0.16);

  const innerR = arcR - thick / 2;
  const outerR = arcR + thick / 2;
  const p1 = off(cx, cy, startA, innerR);
  const p2 = off(cx, cy, startA + span, innerR);
  const p3 = off(cx, cy, startA + span, outerR);
  const p4 = off(cx, cy, startA, outerR);
  pushFilled(
    `M ${p1.x} ${p1.y} A ${innerR} ${innerR} 0 ${span > Math.PI ? 1 : 0} 1 ${p2.x} ${p2.y} L ${p3.x} ${p3.y} A ${outerR} ${outerR} 0 ${span > Math.PI ? 1 : 0} 0 ${p4.x} ${p4.y} Z`,
    ctx,
    paths
  );

  for (let i = 0; i < spikes; i++) {
    const t = spikes <= 1 ? 0.5 : i / (spikes - 1);
    const a = startA + t * span;
    const bx = cx + outerR * Math.cos(a);
    const by = cy + outerR * Math.sin(a);
    pushFilled(
      triangleRayPath(bx, by, a, radius * params.float(0.15, 0.28), radius * params.float(0.07, 0.12)),
      ctx,
      paths
    );
  }
}

/** Row of rotated diamond / lozenge shapes */
function drawDiamondRow(
  cx: number,
  cy: number,
  width: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const count = complexityInt(ctx, 3, 4, 5, 8);
  const dw = width / (count * 1.1);
  const dh = dw * params.float(1.2, 1.8);

  for (let i = 0; i < count; i++) {
    const dx = cx - width / 2 + i * dw * 1.1 + dw / 2;
    pushFilled(
      `M ${dx} ${cy - dh / 2} L ${dx + dw / 2} ${cy} L ${dx} ${cy + dh / 2} L ${dx - dw / 2} ${cy} Z`,
      ctx,
      paths
    );
    if (params.bool(0.45)) {
      pushFilled(
        `M ${dx} ${cy - dh * 0.22} L ${dx + dw * 0.22} ${cy} L ${dx} ${cy + dh * 0.22} L ${dx - dw * 0.22} ${cy} Z`,
        ctx,
        paths
      );
    }
  }
}

/** Tapering spiral arm — thick at base, needle point at tip */
function drawTaperSpiralArm(
  cx: number,
  cy: number,
  size: number,
  ctx: GeneratorContext,
  paths: Paths,
  params: GeneratorContext['params']
): void {
  const arms = params.pick([2, 3, 4] as const);
  for (let a = 0; a < arms; a++) {
    const baseA = (a / arms) * Math.PI * 2 - Math.PI / 2;
    const steps = 24;
    const outerPts: { x: number; y: number }[] = [];
    const innerPts: { x: number; y: number }[] = [];

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ang = baseA + t * params.float(0.8, 1.4) * Math.PI;
      const r = size * (0.12 + t * 0.78);
      const halfW = size * 0.16 * (1 - t * 0.97) + size * 0.01;
      const x = cx + r * Math.cos(ang);
      const y = cy + r * Math.sin(ang);
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      outerPts.push({ x: x + nx * halfW, y: y + ny * halfW });
      innerPts.push({ x: x - nx * halfW, y: y - ny * halfW });
    }

    const d =
      outerPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') +
      ' ' +
      [...innerPts].reverse().map((p) => `L ${p.x} ${p.y}`).join(' ') +
      ' Z';
    pushFilled(d, ctx, paths);
  }
}

/** Tribal — bold tattoo-style symbols: tusks, hooks, bands, bursts, and blackened emblems */
export function generateTribal(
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
  const sw = ctx.settings.strokeWeight;
  const maxR = size * 0.4;
  const style = pickLayoutIndex(ctx, 20, 'tribal-style');

  if (style === 0) {
    drawMirroredTusks(cx, cy, complexityInt(ctx, 2, 3, 3, 6), maxR, ctx, paths, params);
    if (params.bool(0.45)) {
      circles.push({ cx, cy: cy + maxR * 0.08, r: maxR * 0.1, fill: INK, stroke: 'none' });
    }
  } else if (style === 1) {
    drawTriangleSun(cx, cy, maxR, complexityInt(ctx, 8, 10, 12, 18), ctx, paths, circles, params);
  } else if (style === 2) {
    drawKoruSpiral(cx, cy, maxR, ctx, paths, params);
    if (params.bool(0.4)) {
      drawKoruSpiral(cx, cy, maxR * 0.45, ctx, paths, params);
    }
  } else if (style === 3) {
    drawMarquesanBands(cx, cy, maxR * 1.5, ctx, paths, sw, params);
  } else if (style === 4) {
    drawMaoriHook(cx, cy, maxR, params.float(0, Math.PI * 2), ctx, paths);
  } else if (style === 5) {
    drawParallelBand(
      cx,
      cy,
      maxR * params.float(1.2, 1.6),
      maxR * params.float(0.28, 0.45),
      params.pick([0, Math.PI / 2, Math.PI / 4, -Math.PI / 4] as const),
      complexityInt(ctx, 3, 4, 5, 8),
      ctx,
      paths,
      sw
    );
    if (params.bool(0.45)) {
      drawParallelBand(
        cx,
        cy + maxR * params.float(0.35, 0.5),
        maxR * params.float(0.9, 1.2),
        maxR * params.float(0.18, 0.28),
        params.pick([0, Math.PI / 2] as const),
        complexityInt(ctx, 2, 3, 4, 6),
        ctx,
        paths,
        sw
      );
    }
  } else if (style === 6) {
    drawTriskelionArms(cx, cy, maxR, params.pick([3, 4] as const), ctx, paths, params);
  } else if (style === 7) {
    drawSharkTeeth(cx, cy, maxR, complexityInt(ctx, 5, 7, 9, 14), ctx, paths, params);
  } else if (style === 8) {
    drawChevronStack(cx, cy, maxR * 1.4, ctx, paths, params);
  } else if (style === 9) {
    drawDoubleKoru(cx, cy, maxR, ctx, paths, params);
  } else if (style === 10) {
    drawSunBurst(cx, cy, maxR, complexityInt(ctx, 6, 8, 10, 14), ctx, paths, circles, params);
  } else if (style === 11) {
    drawEmblemWithSlashes(cx, cy, maxR, ctx, paths, sw, params);
  } else if (style === 12) {
    drawCrownSpikes(cx, cy, maxR * 1.6, ctx, paths, params);
  } else if (style === 13) {
    drawSpearFan(cx, cy, maxR, complexityInt(ctx, 6, 8, 10, 16), ctx, paths, circles, params);
  } else if (style === 14) {
    drawZigzagBand(cx, cy, maxR * 1.5, ctx, paths, params);
  } else if (style === 15) {
    drawFlowBand(cx, cy, maxR, ctx, paths, params);
    if (params.bool(0.5)) {
      drawFlowBand(cx, cy - maxR * 0.15, maxR * 0.65, ctx, paths, params);
    }
  } else if (style === 16) {
    drawLinkedChain(cx, cy, maxR * 1.5, complexityInt(ctx, 3, 4, 5, 7), ctx, paths, sw, params);
  } else if (style === 17) {
    drawArcSpikes(cx, cy, maxR, ctx, paths, params);
  } else if (style === 18) {
    drawDiamondRow(cx, cy, maxR * 1.4, ctx, paths, params);
    if (params.bool(0.4)) {
      drawDiamondRow(cx, cy + maxR * 0.35, maxR * 0.9, ctx, paths, params);
    }
  } else if (style === 19) {
    drawTaperSpiralArm(cx, cy, maxR, ctx, paths, params);
  }

  if (settings.symmetry && style !== 0 && style !== 1 && style !== 10 && style !== 13) {
    const accentCount = complexityInt(ctx, 1, 2, 2, 4);
    for (let i = 0; i < accentCount; i++) {
      const a = params.float(0, Math.PI * 2);
      const len = maxR * params.float(0.2, 0.4);
      const w = maxR * params.float(0.05, 0.09);
      const bx = cx + maxR * 0.15 * Math.cos(a);
      const by = cy + maxR * 0.15 * Math.sin(a);
      pushFilled(tuskPath(bx, by, a, len, w, w * 0.9), ctx, paths);
    }
  }

  return makeSymbol(paths, circles, size);
}

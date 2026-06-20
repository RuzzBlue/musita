import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import type { GeneratorContext } from './base';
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
import type { SeededRNG } from '../rng';

type Paths = RunePath[];

function wMain(ctx: GeneratorContext, params: SeededRNG): number {
  const boost = 1.2 + (ctx.settings.complexity / 10) * 0.35;
  return strokeW(ctx) * params.float(boost, boost + 0.2);
}

function wSub(ctx: GeneratorContext, params: SeededRNG): number {
  return strokeW(ctx) * params.float(0.55, 0.85);
}

function wDot(ctx: GeneratorContext, params: SeededRNG): number {
  return strokeW(ctx) * params.float(1.4, 2.2);
}

/** Brush stroke — optional perpendicular curve mimicking ink drag */
function addBrushStroke(
  ctx: GeneratorContext,
  paths: Paths,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  sw: number,
  curve = 0
): void {
  if (Math.abs(curve) < 1) {
    paths.push(path(`M ${x1} ${y1} L ${x2} ${y2}`, ctx, { strokeWidth: sw }));
    return;
  }
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ctrlX = mx + (-dy / len) * curve;
  const ctrlY = my + (dx / len) * curve;
  paths.push(path(`M ${x1} ${y1} Q ${ctrlX} ${ctrlY} ${x2} ${y2}`, ctx, { strokeWidth: sw }));
}

/** Sweeping brush arc (C curve) */
function addBrushSweep(
  ctx: GeneratorContext,
  paths: Paths,
  x1: number,
  y1: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  x2: number,
  y2: number,
  sw: number
): void {
  paths.push(path(`M ${x1} ${y1} C ${c1x} ${c1y} ${c2x} ${c2y} ${x2} ${y2}`, ctx, { strokeWidth: sw }));
}

function addDot(
  ctx: GeneratorContext,
  paths: Paths,
  x: number,
  y: number,
  r: number
): void {
  paths.push(
    path(`M ${x} ${y} m ${-r} 0 a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`, ctx, {
      strokeWidth: wDot(ctx, ctx.params),
      fill: '#1a1a2e',
    })
  );
}

/** Bottom hook stroke (亅-style) */
function addBottomHook(
  ctx: GeneratorContext,
  paths: Paths,
  stemX: number,
  stemTop: number,
  stemBottom: number,
  hookDir: 1 | -1,
  sw: number
): void {
  const { params, size } = ctx;
  const hookLen = size * params.float(0.08, 0.22);
  const hookDrop = size * params.float(0.04, 0.14);
  paths.push(path(`M ${stemX} ${stemTop} L ${stemX} ${stemBottom}`, ctx, { strokeWidth: sw }));
  addBrushStroke(
    ctx,
    paths,
    stemX,
    stemBottom,
    stemX + hookDir * hookLen,
    stemBottom + hookDrop,
    sw * params.float(0.85, 1.0),
    hookDir * hookLen * params.float(0.15, 0.45)
  );
}

/** Radiating limbs from a joint — count, length, angle, curve all vary */
function addLimbFan(
  ctx: GeneratorContext,
  paths: Paths,
  jointX: number,
  jointY: number,
  count: number,
  baseAngle: number,
  spread: number,
  lenMin: number,
  lenMax: number,
  swBase: number
): void {
  const { params } = ctx;
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0.5 : i / (count - 1);
    const angle = baseAngle + (t - 0.5) * spread;
    const len = params.float(lenMin, lenMax);
    const endX = jointX + Math.cos(angle) * len;
    const endY = jointY + Math.sin(angle) * len;
    const curve = params.float(-len * 0.35, len * 0.35);
    const sw = i % 2 === 0 ? swBase : swBase * params.float(0.65, 0.9);
    addBrushStroke(ctx, paths, jointX, jointY, endX, endY, sw, curve);
  }
}

/** Enclosure with 1–N inner strokes */
function addEnclosure(
  ctx: GeneratorContext,
  paths: Paths,
  left: number,
  top: number,
  right: number,
  bottom: number,
  sw: number,
  innerCount: number
): void {
  const { params, size } = ctx;
  const iw = right - left;
  const ih = bottom - top;
  paths.push(
    path(`M ${left} ${top} L ${right} ${top} L ${right} ${bottom} L ${left} ${bottom} Z`, ctx, {
      strokeWidth: sw * 0.75,
    })
  );

  const innerTypes = ['h', 'v', 'diag', 'sweep', 'dot'] as const;
  for (let i = 0; i < innerCount; i++) {
    const kind = innerTypes[pickLayoutIndex(ctx, innerTypes.length, `inner-${i}`)];
    const padX = iw * params.float(0.12, 0.28);
    const padY = ih * params.float(0.12, 0.28);
    const swInner = i % 2 === 0 ? sw : sw * params.float(0.6, 0.85);

    if (kind === 'h') {
      const y = top + ih * params.float(0.3, 0.7);
      addBrushStroke(ctx, paths, left + padX, y, right - padX, y, swInner, size * params.float(-0.02, 0.02));
    } else if (kind === 'v') {
      const x = left + iw * params.float(0.3, 0.7);
      addBrushStroke(ctx, paths, x, top + padY, x, bottom - padY, swInner, size * params.float(-0.02, 0.02));
    } else if (kind === 'diag') {
      const flip = params.bool();
      addBrushStroke(
        ctx,
        paths,
        left + padX,
        flip ? top + padY : bottom - padY,
        right - padX,
        flip ? bottom - padY : top + padY,
        swInner,
        iw * params.float(-0.08, 0.08)
      );
    } else if (kind === 'sweep') {
      const y = top + ih * params.float(0.35, 0.65);
      addBrushSweep(
        ctx,
        paths,
        left + padX,
        y,
        left + iw * 0.35,
        y - ih * 0.15,
        right - iw * 0.35,
        y + ih * 0.1,
        right - padX,
        y,
        swInner
      );
    } else {
      addDot(ctx, paths, left + iw * params.float(0.35, 0.65), top + ih * params.float(0.35, 0.65), size * 0.018);
    }
  }
}

/** Ten 十 — cross with variable arm lengths and vertical extension */
function drawTen(
  ctx: GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  w: number,
  h: number
): void {
  const { params } = ctx;
  const crossY = margin + h * params.float(0.28, 0.55);
  const armAsym = params.float(0.75, 1.0);
  const leftArm = w * params.float(0.32, 0.48) * (params.bool() ? armAsym : 1);
  const rightArm = w * params.float(0.32, 0.48) * (params.bool() ? armAsym : 1);
  const swH = wMain(ctx, params);
  const swV = wSub(ctx, params);

  addBrushStroke(ctx, paths, cx - leftArm, crossY, cx + rightArm, crossY, swH, w * params.float(-0.06, 0.06));

  const vTop = margin + h * params.float(0.05, 0.18);
  const vBottom = margin + h * params.float(0.72, 0.95);
  const stemX = cx + params.float(-w * 0.06, w * 0.06);
  if (params.bool(0.55)) {
    addBottomHook(ctx, paths, stemX, vTop, vBottom, params.bool() ? 1 : -1, swV * 1.1);
  } else {
    addBrushStroke(ctx, paths, stemX, vTop, stemX, vBottom, swV, stemX * params.float(-0.03, 0.03));
  }

  const extra = complexityInt(ctx, 0, 0, 0, 2);
  for (let e = 0; e < extra; e++) {
    const tickY = crossY + h * params.float(-0.15, 0.2);
    const tickLen = w * params.float(0.08, 0.18);
    const dir = params.bool() ? 1 : -1;
    addBrushStroke(ctx, paths, stemX, tickY, stemX + dir * tickLen, tickY + h * 0.04, wSub(ctx, params), dir * tickLen * 0.2);
  }
}

/** Person 人 / 大 — curved legs, optional arms, varying spread */
function drawPerson(
  ctx: GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  w: number,
  h: number,
  size: number
): void {
  const { params, settings } = ctx;
  const headY = margin + h * params.float(0.08, 0.22);
  const hipY = margin + h * params.float(0.38, 0.58);
  const footY = margin + h * params.float(0.82, 0.96);
  const spread = w * params.float(0.22, 0.42);
  const swLeg = wMain(ctx, params);
  const swArm = wSub(ctx, params);

  const legCount = complexityInt(ctx, 2, 2, 2, 3);
  const curveAmt = w * params.float(0.08, 0.28);

  if (legCount === 2) {
    addBrushStroke(ctx, paths, cx, headY, cx - spread, footY, swLeg, -curveAmt);
    addBrushStroke(ctx, paths, cx, headY, cx + spread, footY, swLeg, curveAmt);
  } else {
    const midSpread = spread * params.float(0.35, 0.55);
    addBrushStroke(ctx, paths, cx, headY, cx, hipY, swLeg, params.float(-w * 0.02, w * 0.02));
    addBrushStroke(ctx, paths, cx, hipY, cx - spread, footY, swLeg, -curveAmt);
    addBrushStroke(ctx, paths, cx, hipY, cx + spread, footY, swLeg, curveAmt);
    if (params.bool(0.4)) {
      addBrushStroke(ctx, paths, cx, hipY, cx - midSpread, footY - h * 0.08, swArm, -curveAmt * 0.5);
    }
  }

  const armCount = complexityInt(ctx, 0, 1, 1, 3);
  const shoulderY = headY + h * params.float(0.12, 0.28);
  addLimbFan(
    ctx,
    paths,
    cx,
    shoulderY,
    armCount,
    -Math.PI / 2,
    params.float(Math.PI * 0.5, Math.PI * 1.1),
    w * 0.12,
    w * params.float(0.28, 0.45),
    swArm
  );

  if (settings.symmetry && params.bool(0.35)) {
    addLimbFan(ctx, paths, cx, shoulderY + h * 0.05, 2, Math.PI / 2, Math.PI * 0.6, w * 0.1, w * 0.3, wSub(ctx, params));
  }

  if (params.bool(0.45)) {
    addDot(ctx, paths, cx + params.float(-w * 0.08, w * 0.08), headY - size * 0.04, size * params.float(0.015, 0.03));
  }
}

/** Tree 木 — vertical + crossbar + diagonal branches */
function drawTree(
  ctx: GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  w: number,
  h: number
): void {
  const { params } = ctx;
  const top = margin + h * params.float(0.06, 0.16);
  const bottom = margin + h * params.float(0.88, 0.96);
  const barY = margin + h * params.float(0.32, 0.52);
  const barW = w * params.float(0.3, 0.5);
  const stemX = cx + params.float(-w * 0.05, w * 0.05);
  const swStem = wMain(ctx, params);
  const swBar = wSub(ctx, params);

  addBrushStroke(ctx, paths, stemX, top, stemX, bottom, swStem, params.float(-w * 0.04, w * 0.04));
  addBrushStroke(ctx, paths, stemX - barW, barY, stemX + barW, barY, swBar, w * params.float(-0.05, 0.05));

  const branches = complexityInt(ctx, 0, 1, 2, 4);
  for (let i = 0; i < branches; i++) {
    const attachY = margin + h * params.float(0.2, 0.75);
    const dir = params.bool() ? 1 : -1;
    const len = w * params.float(0.15, 0.38);
    const angle = params.float(-0.5, 0.5) + (dir < 0 ? Math.PI : 0);
    const endX = stemX + Math.cos(angle) * len * dir;
    const endY = attachY + Math.sin(angle) * len * 0.6 + h * 0.05;
    const sw = i % 2 === 0 ? wSub(ctx, params) : wMain(ctx, params) * 0.7;
    addBrushStroke(ctx, paths, stemX, attachY, endX, endY, sw, dir * len * params.float(0.1, 0.35));
  }
}

/** Mountain 山 — multiple peaks of varying height */
function drawMountain(
  ctx: GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  w: number,
  h: number
): void {
  const { params } = ctx;
  const baseY = margin + h * params.float(0.78, 0.92);
  const peakCount = complexityInt(ctx, 3, 3, 3, 5);
  const spread = w * params.float(0.38, 0.48);
  const sw = wMain(ctx, params);

  const peaks: { x: number; y: number }[] = [];
  for (let i = 0; i < peakCount; i++) {
    const t = peakCount <= 1 ? 0.5 : i / (peakCount - 1);
    const x = cx - spread + t * spread * 2;
    const peakH = h * params.float(0.28, 0.58);
    const y = baseY - peakH * params.float(0.75, 1.15);
    peaks.push({ x, y });
  }

  let d = `M ${cx - spread} ${baseY}`;
  for (const p of peaks) {
    d += ` L ${p.x} ${p.y}`;
  }
  d += ` L ${cx + spread} ${baseY}`;
  paths.push(path(d, ctx, { strokeWidth: sw }));

  const innerPeaks = complexityInt(ctx, 0, 0, 0, 2);
  for (let i = 0; i < innerPeaks; i++) {
    const px = cx + params.float(-spread * 0.6, spread * 0.6);
    const py = baseY - h * params.float(0.15, 0.35);
    addBrushStroke(ctx, paths, px, py, px + params.float(-w * 0.1, w * 0.1), py + h * 0.08, wSub(ctx, params), w * params.float(-0.04, 0.04));
  }
}

/** Left radical — strong left stem with right-side components */
function drawLeftRadical(
  ctx: GeneratorContext,
  paths: Paths,
  margin: number,
  w: number,
  h: number,
  size: number
): void {
  const { params } = ctx;
  const leftX = margin + w * params.float(0.12, 0.22);
  const top = margin + h * params.float(0.08, 0.14);
  const bottom = margin + h * params.float(0.86, 0.94);
  const swStem = wMain(ctx, params);

  if (params.bool(0.5)) {
    addBottomHook(ctx, paths, leftX, top, bottom, 1, swStem);
  } else {
    addBrushStroke(ctx, paths, leftX, top, leftX, bottom, swStem, leftX * params.float(-0.02, 0.02));
  }

  const components = complexityInt(ctx, 2, 2, 3, 5);
  for (let i = 0; i < components; i++) {
    const compY = top + (h * params.float(0.15, 0.8) * (i + 1)) / (components + 0.5);
    const rightX = margin + w * params.float(0.72, 0.92);
    const midX = leftX + w * params.float(0.2, 0.45);
    const kind = pickLayoutIndex(ctx, 4, `radical-${i}`);
    const sw = i % 2 === 0 ? wSub(ctx, params) : wMain(ctx, params) * 0.85;

    if (kind === 0) {
      addBrushStroke(ctx, paths, midX, compY, rightX, compY, sw, w * params.float(-0.05, 0.05));
    } else if (kind === 1) {
      addBrushStroke(ctx, paths, midX, compY - h * 0.06, midX, compY + h * 0.1, sw, params.float(-size * 0.02, size * 0.02));
    } else if (kind === 2) {
      addBrushSweep(
        ctx,
        paths,
        midX,
        compY,
        midX + w * 0.15,
        compY - h * 0.12,
        rightX - w * 0.1,
        compY + h * 0.08,
        rightX,
        compY,
        sw
      );
    } else {
      addLimbFan(ctx, paths, midX, compY, params.int(2, 3), params.float(-0.4, 0.2), params.float(0.6, 1.2), w * 0.08, w * 0.28, sw);
    }
  }
}

/** Water 水 — central stem with sweeping left/right strokes */
function drawWater(
  ctx: GeneratorContext,
  paths: Paths,
  cx: number,
  margin: number,
  w: number,
  h: number
): void {
  const { params } = ctx;
  const top = margin + h * params.float(0.1, 0.2);
  const bottom = margin + h * params.float(0.85, 0.94);
  const sw = wMain(ctx, params);

  addBrushStroke(ctx, paths, cx, top, cx, bottom, sw * 0.9, params.float(-w * 0.03, w * 0.03));

  const sweeps = complexityInt(ctx, 2, 2, 3, 4);
  for (let i = 0; i < sweeps; i++) {
    const side = params.bool() ? -1 : 1;
    const startY = margin + h * params.float(0.25, 0.7);
    const startX = cx + side * w * params.float(0.02, 0.08);
    const endX = cx + side * w * params.float(0.35, 0.48);
    const endY = startY + h * params.float(0.08, 0.22);
    const swS = i % 2 === 0 ? wSub(ctx, params) : wMain(ctx, params) * 0.75;
    addBrushSweep(
      ctx,
      paths,
      startX,
      startY,
      startX + side * w * 0.2,
      startY - h * 0.08,
      endX - side * w * 0.1,
      endY - h * 0.05,
      endX,
      endY,
      swS
    );
  }
}

/** Radiating figure — variable limb count, length, curvature */
function drawRadiating(
  ctx: GeneratorContext,
  paths: Paths,
  cx: number,
  cy: number,
  w: number,
  h: number
): void {
  const { params } = ctx;
  const limbCount = complexityInt(ctx, 3, 4, 4, 7);
  const baseAngle = params.float(-Math.PI * 0.15, Math.PI * 0.15);
  const spread = params.float(Math.PI * 0.7, Math.PI * 1.35);
  const lenMin = Math.min(w, h) * params.float(0.22, 0.32);
  const lenMax = Math.min(w, h) * params.float(0.38, 0.52);
  const sw = wMain(ctx, params);

  addLimbFan(ctx, paths, cx, cy, limbCount, baseAngle, spread, lenMin, lenMax, sw);

  if (params.bool(0.5)) {
    const innerCount = complexityInt(ctx, 1, 2, 2, 4);
    addLimbFan(
      ctx,
      paths,
      cx + params.float(-w * 0.06, w * 0.06),
      cy + params.float(-h * 0.06, h * 0.06),
      innerCount,
      baseAngle + params.float(-0.5, 0.5),
      spread * params.float(0.5, 0.85),
      lenMin * 0.45,
      lenMax * 0.55,
      wSub(ctx, params)
    );
  }
}

/** Gate 門 — top bar, two legs, optional inner ticks */
function drawGate(
  ctx: GeneratorContext,
  paths: Paths,
  margin: number,
  w: number,
  h: number,
  size: number
): void {
  const { params } = ctx;
  const top = margin + h * params.float(0.1, 0.18);
  const bottom = margin + h * params.float(0.88, 0.94);
  const left = margin + w * params.float(0.18, 0.28);
  const right = margin + w * params.float(0.72, 0.82);
  const sw = wMain(ctx, params);

  addBrushStroke(ctx, paths, left, top, right, top, sw, w * params.float(-0.04, 0.04));
  addBrushStroke(ctx, paths, left, top, left, bottom, sw * 0.9, params.float(-size * 0.02, size * 0.02));
  addBrushStroke(ctx, paths, right, top, right, bottom, sw * 0.9, params.float(-size * 0.02, size * 0.02));

  const midBars = complexityInt(ctx, 0, 1, 1, 3);
  for (let i = 0; i < midBars; i++) {
    const y = top + h * params.float(0.25, 0.65);
    const inset = w * params.float(0.05, 0.15);
    addBrushStroke(ctx, paths, left + inset, y, right - inset, y, wSub(ctx, params), w * params.float(-0.03, 0.03));
  }
}

/** Kanji inspired — bold brush-like strokes with varied curvature and limb counts */
export function generateKanji(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: Paths = [];
  const margin = size * params.float(0.14, 0.2);
  const w = size - margin * 2;
  const h = size - margin * 2;

  const style = pickLayoutIndex(ctx, 10, 'style');

  if (style === 0) {
    drawTen(ctx, paths, cx, margin, w, h);
  } else if (style === 1) {
    const inset = w * params.float(0.1, 0.2);
    const inner = complexityInt(ctx, 1, 1, 2, 4);
    addEnclosure(
      ctx,
      paths,
      margin + inset,
      margin + inset,
      size - margin - inset,
      size - margin - inset,
      wMain(ctx, params),
      inner
    );
  } else if (style === 2) {
    drawPerson(ctx, paths, cx, margin, w, h, size);
  } else if (style === 3) {
    drawTree(ctx, paths, cx, margin, w, h);
  } else if (style === 4) {
    drawMountain(ctx, paths, cx, margin, w, h);
  } else if (style === 5) {
    const stemX = cx + params.float(-w * 0.08, w * 0.08);
    const top = margin + h * params.float(0.06, 0.14);
    const bottom = margin + h * params.float(0.82, 0.94);
    addBottomHook(ctx, paths, stemX, top, bottom, params.bool() ? 1 : -1, wMain(ctx, params));
    if (params.bool(0.6)) {
      const barY = margin + h * params.float(0.22, 0.38);
      addBrushStroke(ctx, paths, stemX - w * 0.35, barY, stemX + w * 0.35, barY, wSub(ctx, params), w * params.float(-0.05, 0.05));
    }
  } else if (style === 6) {
    drawLeftRadical(ctx, paths, margin, w, h, size);
  } else if (style === 7) {
    drawRadiating(ctx, paths, cx, cy + h * params.float(-0.08, 0.08), w, h);
  } else if (style === 8) {
    drawWater(ctx, paths, cx, margin, w, h);
  } else if (style === 9) {
    drawGate(ctx, paths, margin, w, h, size);
  } else {
    const mainKind = pickLayoutIndex(ctx, 4, 'simple-main');
    const sw = wMain(ctx, params);
    if (mainKind === 0) {
      const y = margin + h * params.float(0.35, 0.65);
      addBrushStroke(ctx, paths, margin, y, size - margin, y, sw, w * params.float(-0.08, 0.08));
    } else if (mainKind === 1) {
      const x = cx + params.float(-w * 0.1, w * 0.1);
      addBrushStroke(ctx, paths, x, margin, x, size - margin, sw, params.float(-size * 0.03, size * 0.03));
    } else if (mainKind === 2) {
      addBrushStroke(ctx, paths, margin, margin, size - margin, size - margin, sw, w * params.float(-0.1, 0.1));
    } else {
      addBrushSweep(
        ctx,
        paths,
        margin,
        margin + h * 0.3,
        cx,
        margin,
        cx,
        size - margin,
        size - margin,
        margin + h * 0.7,
        sw
      );
    }

    const dots = complexityInt(ctx, 1, 1, 2, 4);
    for (let i = 0; i < dots; i++) {
      addDot(
        ctx,
        paths,
        margin + w * params.float(0.15, 0.85),
        margin + h * params.float(0.15, 0.85),
        size * params.float(0.012, 0.028)
      );
    }
  }

  const accents = complexityInt(ctx, 0, 0, 1, 3);
  for (let i = 0; i < accents; i++) {
    const kind = pickLayoutIndex(ctx, 3, `accent-${i}`);
    const swA = wSub(ctx, params) * params.float(0.5, 0.8);
    if (kind === 0) {
      const ax = margin + w * params.float(0.1, 0.9);
      const ay = margin + h * params.float(0.1, 0.9);
      const len = size * params.float(0.06, 0.16);
      const angle = params.float(0, Math.PI * 2);
      addBrushStroke(
        ctx,
        paths,
        ax,
        ay,
        ax + Math.cos(angle) * len,
        ay + Math.sin(angle) * len,
        swA,
        len * params.float(-0.3, 0.3)
      );
    } else if (kind === 1) {
      addDot(ctx, paths, margin + w * params.float(0.1, 0.9), margin + h * params.float(0.1, 0.9), size * 0.014);
    } else {
      const tickX = margin + w * params.float(0.2, 0.8);
      const tickY = margin + h * params.float(0.2, 0.8);
      addBrushStroke(ctx, paths, tickX, tickY, tickX + w * params.float(-0.12, 0.12), tickY, swA, 0);
    }
  }

  return makeSymbol(paths, [], size);
}

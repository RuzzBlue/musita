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

type EndCap =
  | 'arrow'
  | 'chevron'
  | 'dot'
  | 'square'
  | 'wave'
  | 'equals'
  | 'bar'
  | 'diamond'
  | 'cross';

interface LineAxis {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Direction from start toward end */
  dir: number;
  /** Perpendicular (left of forward travel) */
  perp: number;
  len: number;
}

function buildAxis(
  cx: number,
  cy: number,
  halfLen: number,
  orient: number,
  params: GeneratorContext['params']
): LineAxis {
  let x1: number;
  let y1: number;
  let x2: number;
  let y2: number;

  if (orient === 0) {
    x1 = cx - halfLen;
    y1 = cy;
    x2 = cx + halfLen;
    y2 = cy;
  } else if (orient === 1) {
    x1 = cx;
    y1 = cy - halfLen;
    x2 = cx;
    y2 = cy + halfLen;
  } else {
    const a = params.float(-Math.PI / 3, Math.PI / 3) + (params.bool(0.5) ? 0 : Math.PI / 2);
    x1 = cx - halfLen * Math.cos(a);
    y1 = cy - halfLen * Math.sin(a);
    x2 = cx + halfLen * Math.cos(a);
    y2 = cy + halfLen * Math.sin(a);
  }

  const dir = Math.atan2(y2 - y1, x2 - x1);
  return {
    x1,
    y1,
    x2,
    y2,
    dir,
    perp: dir + Math.PI / 2,
    len: Math.hypot(x2 - x1, y2 - y1),
  };
}

function pointOnAxis(axis: LineAxis, t: number): { x: number; y: number } {
  return {
    x: axis.x1 + (axis.x2 - axis.x1) * t,
    y: axis.y1 + (axis.y2 - axis.y1) * t,
  };
}

function offsetPoint(
  x: number,
  y: number,
  angle: number,
  dist: number
): { x: number; y: number } {
  return { x: x + dist * Math.cos(angle), y: y + dist * Math.sin(angle) };
}

type MainLineKind = 'straight' | 'smooth' | 'squashed' | 'zigzag';

/** Point on axis with optional perpendicular wave offset */
function wavePoint(
  axis: LineAxis,
  t: number,
  amplitude: number,
  phase: number,
  cycles: number
): { x: number; y: number } {
  const base = pointOnAxis(axis, t);
  const wave = Math.sin(t * Math.PI * 2 * cycles + phase) * amplitude;
  return offsetPoint(base.x, base.y, axis.perp, wave);
}

/** Smooth sinuous line — many short segments read as a flowing SSSS curve */
function buildSmoothWavePath(
  axis: LineAxis,
  cycles: number,
  amplitude: number,
  phase: number,
  stepsPerCycle: number
): string {
  const steps = Math.max(8, cycles * stepsPerCycle);
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = wavePoint(axis, t, amplitude, phase, cycles);
    d += i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`;
  }
  return d;
}

/** Gentle single-S bend along the full axis (one wide smooth curve) */
function buildSingleSPath(axis: LineAxis, amplitude: number): string {
  const p0 = pointOnAxis(axis, 0);
  const p1 = pointOnAxis(axis, 1);
  const c1 = offsetPoint(pointOnAxis(axis, 0.33).x, pointOnAxis(axis, 0.33).y, axis.perp, amplitude);
  const c2 = offsetPoint(pointOnAxis(axis, 0.66).x, pointOnAxis(axis, 0.66).y, axis.perp, -amplitude);
  return `M ${p0.x} ${p0.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${p1.x} ${p1.y}`;
}

/** Sharp zigzag shaft */
function buildZigzagPath(axis: LineAxis, peaks: number, amplitude: number): string {
  const segments = peaks * 2;
  let d = '';
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const base = pointOnAxis(axis, t);
    let off = 0;
    if (i > 0 && i < segments) {
      off = (i % 2 === 1 ? 1 : -1) * amplitude;
    }
    const p = offsetPoint(base.x, base.y, axis.perp, off);
    d += i === 0 ? `M ${p.x} ${p.y}` : ` L ${p.x} ${p.y}`;
  }
  return d;
}

function pushMainLine(
  axis: LineAxis,
  kind: MainLineKind,
  amplitude: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  let d: string;
  if (kind === 'straight') {
    d = `M ${axis.x1} ${axis.y1} L ${axis.x2} ${axis.y2}`;
  } else if (kind === 'squashed') {
    const cycles = params.int(2, 4);
    d = buildSmoothWavePath(axis, cycles, amplitude * params.float(0.25, 0.45), 0, 6);
  } else if (kind === 'zigzag') {
    d = buildZigzagPath(axis, params.int(2, 5), amplitude);
  } else if (params.bool(0.35)) {
    d = buildSingleSPath(axis, amplitude * params.float(0.85, 1.15));
  } else {
    const cycles = complexityInt(ctx, 1, 2, 2, 5);
    const phase = params.float(0, Math.PI * 2);
    d = buildSmoothWavePath(axis, cycles, amplitude, phase, 10);
  }
  paths.push(path(d, ctx, { strokeWidth: sw }));
}

/** Smooth ~ end cap — cubic S, squashed ripple, or mini zigzag */
function drawWaveEndCap(
  x: number,
  y: number,
  outwardDir: number,
  capLen: number,
  variant: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number,
  params: GeneratorContext['params']
): void {
  const perp = outwardDir + Math.PI / 2;
  const ext = capLen * params.float(0.75, 1.05);
  const amp = capLen * params.float(0.22, 0.48);

  if (variant === 0) {
    const p0 = { x, y };
    const pEnd = offsetPoint(x, y, outwardDir, ext);
    const q1 = offsetPoint(x, y, outwardDir, ext * 0.35);
    const q2 = offsetPoint(x, y, outwardDir, ext * 0.65);
    const c1 = offsetPoint(q1.x, q1.y, perp, amp);
    const c2 = offsetPoint(q2.x, q2.y, perp, -amp);
    paths.push(
      path(`M ${p0.x} ${p0.y} C ${c1.x} ${c1.y} ${c2.x} ${c2.y} ${pEnd.x} ${pEnd.y}`, ctx, {
        strokeWidth: sw * 0.9,
      })
    );
  } else if (variant === 1) {
    const mini: LineAxis = {
      x1: x,
      y1: y,
      x2: offsetPoint(x, y, outwardDir, ext).x,
      y2: offsetPoint(x, y, outwardDir, ext).y,
      dir: outwardDir,
      perp,
      len: ext,
    };
    paths.push(
      path(
        buildSmoothWavePath(mini, params.int(1, 2), amp * params.float(0.35, 0.6), 0, 8),
        ctx,
        { strokeWidth: sw * 0.85 }
      )
    );
  } else {
    const mini: LineAxis = {
      x1: x,
      y1: y,
      x2: offsetPoint(x, y, outwardDir, ext).x,
      y2: offsetPoint(x, y, outwardDir, ext).y,
      dir: outwardDir,
      perp,
      len: ext,
    };
    paths.push(
      path(buildZigzagPath(mini, params.int(1, 3), amp * 0.7), ctx, { strokeWidth: sw * 0.85 })
    );
  }
}

function pickMainLineKind(ctx: GeneratorContext, salt: string): MainLineKind {
  const kinds: MainLineKind[] = ['straight', 'smooth', 'squashed', 'zigzag'];
  return kinds[pickLayoutIndex(ctx, kinds.length, salt)];
}

function mainWaveAmplitude(size: number, params: GeneratorContext['params']): number {
  return size * params.float(0.04, 0.14);
}

function drawEndCap(
  cap: EndCap,
  x: number,
  y: number,
  outwardDir: number,
  capLen: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number
): void {
  const perp = outwardDir + Math.PI / 2;
  const w = capLen * 0.55;

  switch (cap) {
    case 'arrow': {
      const tip = offsetPoint(x, y, outwardDir, capLen);
      const w1 = offsetPoint(x, y, outwardDir - Math.PI + 0.55, w);
      const w2 = offsetPoint(x, y, outwardDir - Math.PI - 0.55, w);
      paths.push(path(`M ${w1.x} ${w1.y} L ${tip.x} ${tip.y} L ${w2.x} ${w2.y}`, ctx, {
        strokeWidth: sw * 1.1,
      }));
      break;
    }
    case 'chevron': {
      const a1 = offsetPoint(x, y, outwardDir + 2.5, w);
      const a2 = offsetPoint(x, y, outwardDir - 2.5, w);
      paths.push(path(`M ${a1.x} ${a1.y} L ${x} ${y} L ${a2.x} ${a2.y}`, ctx, {
        strokeWidth: sw * 1.05,
      }));
      break;
    }
    case 'dot':
      circles.push({
        cx: offsetPoint(x, y, outwardDir, capLen * 0.35).x,
        cy: offsetPoint(x, y, outwardDir, capLen * 0.35).y,
        r: capLen * 0.22,
        fill: '#1a1a2e',
        stroke: 'none',
      });
      break;
    case 'square': {
      const c = offsetPoint(x, y, outwardDir, capLen * 0.4);
      const hs = capLen * 0.32;
      const corners = [
        offsetPoint(c.x, c.y, perp, hs),
        offsetPoint(c.x, c.y, perp + Math.PI, hs),
      ];
      const p1 = offsetPoint(corners[0].x, corners[0].y, outwardDir, hs);
      const p2 = offsetPoint(corners[0].x, corners[0].y, outwardDir + Math.PI, hs);
      const p3 = offsetPoint(corners[1].x, corners[1].y, outwardDir + Math.PI, hs);
      const p4 = offsetPoint(corners[1].x, corners[1].y, outwardDir, hs);
      paths.push(
        path(`M ${p1.x} ${p1.y} L ${p2.x} ${p2.y} L ${p3.x} ${p3.y} L ${p4.x} ${p4.y} Z`, ctx, {
          strokeWidth: sw,
        })
      );
      break;
    }
    case 'wave':
      drawWaveEndCap(
        x,
        y,
        outwardDir,
        capLen,
        pickLayoutIndex(ctx, 3, 'wave-cap'),
        ctx,
        paths,
        sw,
        ctx.params
      );
      break;
    case 'equals': {
      const gap = capLen * 0.18;
      for (const sign of [-1, 1]) {
        const c = offsetPoint(x, y, outwardDir, capLen * 0.35);
        const a = offsetPoint(c.x, c.y, perp, gap * sign);
        const b = offsetPoint(c.x, c.y, perp + Math.PI, gap * sign);
        paths.push(path(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, ctx, { strokeWidth: sw * 0.95 }));
      }
      break;
    }
    case 'bar': {
      const c = offsetPoint(x, y, outwardDir, capLen * 0.2);
      const a = offsetPoint(c.x, c.y, perp, w * 0.7);
      const b = offsetPoint(c.x, c.y, perp + Math.PI, w * 0.7);
      paths.push(path(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, ctx, { strokeWidth: sw * 1.05 }));
      break;
    }
    case 'diamond': {
      const c = offsetPoint(x, y, outwardDir, capLen * 0.42);
      const f = offsetPoint(c.x, c.y, outwardDir, capLen * 0.28);
      const b = offsetPoint(c.x, c.y, outwardDir + Math.PI, capLen * 0.28);
      const l = offsetPoint(c.x, c.y, perp, w * 0.55);
      const r = offsetPoint(c.x, c.y, perp + Math.PI, w * 0.55);
      paths.push(path(`M ${f.x} ${f.y} L ${l.x} ${l.y} L ${b.x} ${b.y} L ${r.x} ${r.y} Z`, ctx, {
        strokeWidth: sw,
      }));
      break;
    }
    case 'cross': {
      const c = offsetPoint(x, y, outwardDir, capLen * 0.35);
      const d = capLen * 0.3;
      const h1 = offsetPoint(c.x, c.y, outwardDir, d);
      const h2 = offsetPoint(c.x, c.y, outwardDir + Math.PI, d);
      const v1 = offsetPoint(c.x, c.y, perp, d);
      const v2 = offsetPoint(c.x, c.y, perp + Math.PI, d);
      paths.push(path(`M ${h1.x} ${h1.y} L ${h2.x} ${h2.y} M ${v1.x} ${v1.y} L ${v2.x} ${v2.y}`, ctx, {
        strokeWidth: sw * 0.95,
      }));
      break;
    }
  }
}

function drawChevronsAlongSide(
  axis: LineAxis,
  count: number,
  side: 1 | -1,
  chevLen: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number
): void {
  const offset = chevLen * 0.55 * side;
  for (let i = 0; i < count; i++) {
    const t = (i + 1) / (count + 1);
    const p = pointOnAxis(axis, t);
    const base = offsetPoint(p.x, p.y, axis.perp, offset);
    const tip = offsetPoint(base.x, base.y, axis.dir, chevLen * 0.45 * (side === 1 ? 1 : -1));
    const w = chevLen * 0.38;
    const w1 = offsetPoint(base.x, base.y, axis.perp, w * side);
    const w2 = offsetPoint(base.x, base.y, axis.perp + Math.PI, w * side);
    paths.push(path(`M ${w1.x} ${w1.y} L ${tip.x} ${tip.y} L ${w2.x} ${w2.y}`, ctx, {
      strokeWidth: sw * 0.75,
    }));
  }
}

function drawCenterAdorn(
  style: number,
  axis: LineAxis,
  adornLen: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const c = pointOnAxis(axis, 0.5);

  if (style === 0) {
    drawEndCap('chevron', c.x, c.y, axis.dir + Math.PI, adornLen * 0.55, ctx, paths, circles, sw);
    drawEndCap('chevron', c.x, c.y, axis.dir, adornLen * 0.55, ctx, paths, circles, sw);
  } else if (style === 1) {
    circles.push({
      cx: c.x,
      cy: c.y,
      r: adornLen * 0.2,
      fill: '#1a1a2e',
      stroke: 'none',
    });
    circles.push({
      cx: c.x,
      cy: c.y,
      r: adornLen * 0.38,
      stroke: '#1a1a2e',
      fill: 'none',
      strokeWidth: sw * 0.7,
    });
  } else if (style === 2) {
    drawEndCap('diamond', c.x, c.y, axis.dir, adornLen * 0.5, ctx, paths, circles, sw);
  } else if (style === 3) {
    const d = adornLen * 0.35;
    const h1 = offsetPoint(c.x, c.y, axis.dir, d);
    const h2 = offsetPoint(c.x, c.y, axis.dir + Math.PI, d);
    const v1 = offsetPoint(c.x, c.y, axis.perp, d);
    const v2 = offsetPoint(c.x, c.y, axis.perp + Math.PI, d);
    paths.push(path(`M ${h1.x} ${h1.y} L ${h2.x} ${h2.y} M ${v1.x} ${v1.y} L ${v2.x} ${v2.y}`, ctx, {
      strokeWidth: sw,
    }));
  } else if (style === 4) {
    const ticks = params.int(2, 4);
    for (let i = 0; i < ticks; i++) {
      const spread = (i - (ticks - 1) / 2) * adornLen * 0.22;
      const p = offsetPoint(c.x, c.y, axis.dir, spread);
      const a = offsetPoint(p.x, p.y, axis.perp, adornLen * 0.35);
      const b = offsetPoint(p.x, p.y, axis.perp + Math.PI, adornLen * 0.35);
      paths.push(path(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, ctx, { strokeWidth: sw * 0.65 }));
    }
  } else {
    drawEndCap('equals', c.x, c.y, axis.dir, adornLen * 0.65, ctx, paths, circles, sw);
  }
}

const END_CAPS: EndCap[] = [
  'arrow',
  'chevron',
  'dot',
  'square',
  'wave',
  'equals',
  'bar',
  'diamond',
  'cross',
];

/** Linear — bracelet-like line symbols with arrows, chevrons, and end adornments */
export function generateLinear(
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
  const halfLen = size * params.float(0.3, 0.4);
  const capLen = size * params.float(0.08, 0.13);
  const orient = pickLayoutIndex(ctx, 3, 'linear-orient');
  const axis = buildAxis(cx, cy, halfLen, orient, params);
  const style = pickLayoutIndex(ctx, 13, 'linear-style');
  const waveAmp = mainWaveAmplitude(size, params);
  const mainLine = pickMainLineKind(ctx, 'main-line');

  const pickCap = (salt: string): EndCap =>
    END_CAPS[pickLayoutIndex(ctx, END_CAPS.length, salt)];

  const drawShaft = (swScale = 1, line: MainLineKind = mainLine) => {
    pushMainLine(axis, line, waveAmp, ctx, paths, sw * swScale, params);
  };

  if (style === 0) {
    drawShaft(1, 'straight');
    drawEndCap('arrow', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('arrow', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
  } else if (style === 1) {
    drawShaft();
    if (mainLine === 'straight') {
      const count = complexityInt(ctx, 2, 3, 4, 7);
      drawChevronsAlongSide(axis, count, params.bool(0.5) ? 1 : -1, capLen, ctx, paths, sw);
    }
    if (params.bool(0.45)) {
      drawEndCap(pickCap('lc1'), axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
      drawEndCap(pickCap('lc2'), axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    }
  } else if (style === 2) {
    const mid = pointOnAxis(axis, 0.5);
    const bulge = size * params.float(0.1, 0.2) * (params.bool(0.5) ? 1 : -1);
    const ctrl = offsetPoint(mid.x, mid.y, axis.perp, bulge);
    paths.push(
      path(`M ${axis.x1} ${axis.y1} Q ${ctrl.x} ${ctrl.y} ${axis.x2} ${axis.y2}`, ctx, {
        strokeWidth: sw,
      })
    );
    drawEndCap('arrow', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    if (params.bool(0.4)) {
      drawEndCap(pickCap('lc3'), axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    }
  } else if (style === 3) {
    drawShaft();
    const left = pickCap('lc4');
    const right = pickCap('lc5');
    drawEndCap(left, axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap(right, axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    if (params.bool(0.7)) {
      drawCenterAdorn(
        pickLayoutIndex(ctx, 6, 'center'),
        axis,
        capLen * 1.4,
        ctx,
        paths,
        circles,
        sw,
        params
      );
    }
  } else if (style === 4) {
    drawShaft(1.1, 'straight');
    drawEndCap('equals', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('equals', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
  } else if (style === 5) {
    const waveKinds: MainLineKind[] = ['smooth', 'squashed', 'zigzag'];
    drawShaft(1, waveKinds[pickLayoutIndex(ctx, 3, 'wave-shaft')]);
    drawEndCap('wave', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('wave', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    if (params.bool(0.5)) {
      drawCenterAdorn(1, axis, capLen * 1.2, ctx, paths, circles, sw, params);
    }
  } else if (style === 6) {
    drawShaft();
    drawEndCap('square', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('square', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    drawCenterAdorn(pickLayoutIndex(ctx, 4, 'center'), axis, capLen * 1.3, ctx, paths, circles, sw, params);
  } else if (style === 7) {
    drawShaft(1, 'straight');
    drawEndCap('chevron', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('arrow', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    if (params.bool(0.55) && mainLine === 'straight') {
      drawChevronsAlongSide(axis, params.int(1, 2), -1, capLen * 0.85, ctx, paths, sw);
    }
  } else if (style === 8) {
    const mid = pointOnAxis(axis, 0.5);
    const bulge = size * params.float(0.14, 0.26);
    const ctrl = offsetPoint(mid.x, mid.y, axis.perp, bulge);
    paths.push(
      path(`M ${axis.x1} ${axis.y1} Q ${ctrl.x} ${ctrl.y} ${axis.x2} ${axis.y2}`, ctx, {
        strokeWidth: sw * 1.05,
      })
    );
    drawEndCap('dot', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('dot', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    drawCenterAdorn(pickLayoutIndex(ctx, 6, 'center'), axis, capLen * 1.35, ctx, paths, circles, sw, params);
  } else if (style === 9) {
    const chevCount = complexityInt(ctx, 3, 4, 6, 10);
    const side = params.bool(0.5) ? 1 : -1;
    drawShaft(0.85, 'straight');
    drawChevronsAlongSide(axis, chevCount, side, capLen * 0.75, ctx, paths, sw);
    if (params.bool(0.5)) {
      drawChevronsAlongSide(axis, Math.max(2, chevCount - 2), side === 1 ? -1 : 1, capLen * 0.65, ctx, paths, sw);
    }
    drawEndCap(pickCap('lc6'), axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap(pickCap('lc7'), axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
  } else if (style === 10) {
    const cycles = complexityInt(ctx, 2, 3, 3, 6);
    paths.push(
      path(
        buildSmoothWavePath(axis, cycles, waveAmp * params.float(0.9, 1.25), params.float(0, Math.PI), 12),
        ctx,
        { strokeWidth: sw }
      )
    );
    if (params.bool(0.55)) {
      drawEndCap(pickCap('lc8'), axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
      drawEndCap(pickCap('lc9'), axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    }
  } else if (style === 11) {
    paths.push(
      path(
        buildZigzagPath(axis, complexityInt(ctx, 2, 3, 4, 8), waveAmp * params.float(0.85, 1.2)),
        ctx,
        { strokeWidth: sw * 0.95 }
      )
    );
    drawEndCap('dot', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
    drawEndCap('dot', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
  } else if (style === 12) {
    paths.push(
      path(buildSingleSPath(axis, waveAmp * params.float(1.1, 1.6)), ctx, { strokeWidth: sw * 1.05 })
    );
    if (params.bool(0.6)) {
      drawEndCap('wave', axis.x1, axis.y1, axis.dir + Math.PI, capLen, ctx, paths, circles, sw);
      drawEndCap('wave', axis.x2, axis.y2, axis.dir, capLen, ctx, paths, circles, sw);
    }
    drawCenterAdorn(pickLayoutIndex(ctx, 6, 'center'), axis, capLen * 1.2, ctx, paths, circles, sw, params);
  }

  if (settings.symmetry && style !== 0 && style !== 4) {
    const tickCount = complexityInt(ctx, 1, 2, 2, 4);
    for (let i = 0; i < tickCount; i++) {
      const t = params.float(0.2, 0.8);
      const p = pointOnAxis(axis, t);
      const a = offsetPoint(p.x, p.y, axis.perp, capLen * 0.25);
      const b = offsetPoint(p.x, p.y, axis.perp + Math.PI, capLen * 0.25);
      paths.push(path(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, ctx, { strokeWidth: sw * 0.5 }));
    }
  }

  return makeSymbol(paths, circles, size);
}

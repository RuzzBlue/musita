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

/** Eight Koiwrit-style orientations (fish heading) */
const ORIENTATIONS = [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4, Math.PI, -Math.PI / 4, -Math.PI / 2, -(3 * Math.PI) / 4];

interface LocalPoint {
  x: number;
  y: number;
}

function toWorld(
  p: LocalPoint,
  cx: number,
  cy: number,
  cos: number,
  sin: number
): LocalPoint {
  return {
    x: cx + p.x * cos - p.y * sin,
    y: cy + p.x * sin + p.y * cos,
  };
}

function drawKoiFish(
  cx: number,
  cy: number,
  length: number,
  width: number,
  angle: number,
  ctx: GeneratorContext,
  paths: Paths,
  circles: Circles,
  sw: number,
  params: GeneratorContext['params']
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const L = length;
  const W = width;
  const w = (lx: number, ly: number) => toWorld({ x: lx, y: ly }, cx, cy, cos, sin);

  const tail = w(-L * 0.44, 0);

  const bodyD = [
    `M ${tail.x} ${tail.y}`,
    `C ${w(-L * 0.3, -W * 0.45).x} ${w(-L * 0.3, -W * 0.45).y}`,
    `${w(L * 0.15, -W * 0.5).x} ${w(L * 0.15, -W * 0.5).y}`,
    `${w(L * 0.38, -W * 0.18).x} ${w(L * 0.38, -W * 0.18).y}`,
    `C ${w(L * 0.48, -W * 0.04).x} ${w(L * 0.48, -W * 0.04).y}`,
    `${w(L * 0.42, W * 0.18).x} ${w(L * 0.42, W * 0.18).y}`,
    `${w(L * 0.2, W * 0.48).x} ${w(L * 0.2, W * 0.48).y}`,
    `C ${w(-L * 0.05, W * 0.52).x} ${w(-L * 0.05, W * 0.52).y}`,
    `${w(-L * 0.32, W * 0.12).x} ${w(-L * 0.32, W * 0.12).y}`,
    `${tail.x} ${tail.y}`,
    'Z',
  ].join(' ');

  paths.push(
    path(bodyD, ctx, {
      strokeWidth: sw,
      fill: params.bool(0.15) ? '#1a1a2e' : 'none',
    })
  );

  const tailTop = w(-L * 0.38, -W * 0.08);
  const tailBot = w(-L * 0.38, W * 0.08);

  const forkLen = L * params.float(0.14, 0.22);
  const forkSpread = W * params.float(0.35, 0.55);
  const forkTip = w(-L * 0.44 - forkLen, 0);
  const forkUp = w(-L * 0.4, -forkSpread);
  const forkDn = w(-L * 0.4, forkSpread);
  paths.push(path(`M ${forkUp.x} ${forkUp.y} Q ${tailTop.x} ${tailTop.y} ${forkTip.x} ${forkTip.y}`, ctx, {
    strokeWidth: sw * 0.85,
  }));
  paths.push(path(`M ${forkDn.x} ${forkDn.y} Q ${tailBot.x} ${tailBot.y} ${forkTip.x} ${forkTip.y}`, ctx, {
    strokeWidth: sw * 0.85,
  }));

  if (params.bool(0.7)) {
    const finBase = w(L * 0.02, -W * 0.48);
    const finTip = w(-L * 0.12, -W * 0.82);
    const finBack = w(-L * 0.18, -W * 0.38);
    paths.push(path(`M ${finBack.x} ${finBack.y} Q ${finBase.x} ${finBase.y} ${finTip.x} ${finTip.y}`, ctx, {
      strokeWidth: sw * 0.65,
    }));
  }

  if (params.bool(0.55)) {
    const pFin = w(L * 0.08, W * 0.38);
    const pTip = w(-L * 0.02, W * 0.62);
    const pBack = w(L * 0.16, W * 0.22);
    paths.push(path(`M ${pBack.x} ${pBack.y} L ${pFin.x} ${pFin.y} L ${pTip.x} ${pTip.y}`, ctx, {
      strokeWidth: sw * 0.6,
    }));
  }

  const eye = w(L * 0.28, -W * 0.12);
  circles.push({
    cx: eye.x,
    cy: eye.y,
    r: L * 0.035,
    fill: '#1a1a2e',
    stroke: 'none',
  });

  if (params.bool(0.35)) {
    circles.push({
      cx: eye.x,
      cy: eye.y,
      r: L * 0.055,
      fill: 'none',
      stroke: '#1a1a2e',
      strokeWidth: sw * 0.4,
    });
  }
}

/** Draw Koiwrit-style morpheme ripples — concentric quarter or half-circle arcs */
function drawMorphemeRipple(
  localX: number,
  localY: number,
  radius: number,
  startAngle: number,
  sweep: number,
  rings: number,
  cx: number,
  cy: number,
  cos: number,
  sin: number,
  ctx: GeneratorContext,
  paths: Paths,
  sw: number
): void {
  for (let r = 0; r < rings; r++) {
    const ri = radius * (1 - r * 0.28);
    const a0 = startAngle;
    const a1 = startAngle + sweep;
    const p0 = toWorld(
      { x: localX + ri * Math.cos(a0), y: localY + ri * Math.sin(a0) },
      cx,
      cy,
      cos,
      sin
    );
    const p1 = toWorld(
      { x: localX + ri * Math.cos(a1), y: localY + ri * Math.sin(a1) },
      cx,
      cy,
      cos,
      sin
    );
    const largeArc = sweep > Math.PI ? 1 : 0;
    paths.push(
      path(`M ${p0.x} ${p0.y} A ${ri} ${ri} 0 ${largeArc} 1 ${p1.x} ${p1.y}`, ctx, {
        strokeWidth: sw * (0.55 - r * 0.08),
      })
    );
  }
}

const RIPPLE_SLOTS: LocalPoint[] = [
  { x: 0.12, y: -0.62 },
  { x: 0.32, y: -0.48 },
  { x: -0.18, y: -0.55 },
  { x: -0.32, y: -0.28 },
  { x: 0.22, y: 0.52 },
  { x: -0.08, y: 0.58 },
  { x: 0.38, y: 0.12 },
  { x: -0.38, y: 0.08 },
  { x: 0.0, y: -0.72 },
  { x: 0.48, y: -0.18 },
];

/**
 * Tsevhu / Koiwrit inspired — koi fish glyph with floating ripple morphemes.
 * Procedural homage to Koallary's conlang writing system (not a faithful letter mapping).
 */
export function generateTsevhu(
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

  const angle = ORIENTATIONS[pickLayoutIndex(ctx, ORIENTATIONS.length, 'koi-orient')];
  const fishLen = size * params.float(0.52, 0.68);
  const fishW = fishLen * params.float(0.28, 0.38);

  drawKoiFish(cx, cy, fishLen, fishW, angle, ctx, paths, circles, sw, params);

  const rippleCount = complexityInt(ctx, 2, 3, 4, 7);
  const usedSlots = new Set<number>();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  for (let i = 0; i < rippleCount; i++) {
    let slotIdx = pickLayoutIndex(ctx, RIPPLE_SLOTS.length, `ripple-slot-${i}`);
    for (let tryN = 0; tryN < 6 && usedSlots.has(slotIdx); tryN++) {
      slotIdx = (slotIdx + 1) % RIPPLE_SLOTS.length;
    }
    usedSlots.add(slotIdx);

    const slot = RIPPLE_SLOTS[slotIdx];
    const lx = slot.x * fishLen + params.float(-fishLen * 0.04, fishLen * 0.04);
    const ly = slot.y * fishW + params.float(-fishW * 0.06, fishW * 0.06);
    const rippleR = fishLen * params.float(0.06, 0.12);
    const startA = params.float(0, Math.PI * 2);
    const sweep = params.pick([Math.PI / 2, (2 * Math.PI) / 3, Math.PI, (3 * Math.PI) / 2] as const);
    const rings = params.int(2, 4);

    drawMorphemeRipple(lx, ly, rippleR, startA, sweep, rings, cx, cy, cos, sin, ctx, paths, sw);

    if (params.bool(0.4)) {
      const center = toWorld({ x: lx, y: ly }, cx, cy, cos, sin);
      circles.push({
        cx: center.x,
        cy: center.y,
        r: rippleR * 0.12,
        fill: '#1a1a2e',
        stroke: 'none',
      });
    }
  }

  if (params.bool(0.28)) {
    const subLen = fishLen * params.float(0.38, 0.48);
    const subW = subLen * params.float(0.26, 0.34);
    const offset = fishLen * params.float(0.35, 0.55);
    const subAngle = angle + params.float(-0.6, 0.6);
    const sc = Math.cos(subAngle);
    const ss = Math.sin(subAngle);
    const side = params.bool(0.5) ? 1 : -1;
    const subCx = cx + offset * Math.cos(angle + Math.PI / 2) * side;
    const subCy = cy + offset * Math.sin(angle + Math.PI / 2) * side;
    drawKoiFish(subCx, subCy, subLen, subW, subAngle, ctx, paths, circles, sw * 0.85, params);

    const subRipples = params.int(1, 2);
    for (let j = 0; j < subRipples; j++) {
      const slot = RIPPLE_SLOTS[pickLayoutIndex(ctx, RIPPLE_SLOTS.length, `sub-r-${j}`)];
      const lx = slot.x * subLen;
      const ly = slot.y * subW;
      drawMorphemeRipple(
        lx,
        ly,
        subLen * params.float(0.05, 0.09),
        params.float(0, Math.PI * 2),
        Math.PI / 2,
        2,
        subCx,
        subCy,
        sc,
        ss,
        ctx,
        paths,
        sw * 0.75
      );
    }
  }

  if (params.bool(0.35)) {
    const span = fishLen * 0.55;
    const dirX = Math.cos(angle);
    const dirY = Math.sin(angle);
    let d = `M ${cx - span * dirX} ${cy - span * dirY + fishW * 0.15}`;
    const waves = params.int(2, 4);
    for (let w = 1; w <= waves; w++) {
      const t = w / waves;
      const px = cx - span * dirX + t * 2 * span * dirX;
      const py = cy - span * dirY + fishW * 0.15 + Math.sin(t * Math.PI * 2) * fishW * 0.06;
      d += ` Q ${px - fishLen * 0.04 * dirY} ${py + fishW * 0.08} ${px} ${py}`;
    }
    paths.push(path(d, ctx, { strokeWidth: sw * 0.35 }));
  }

  return makeSymbol(paths, circles, size);
}

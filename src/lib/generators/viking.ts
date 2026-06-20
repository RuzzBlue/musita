import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import type { GeneratorContext } from './base';
import {
  centerX,
  createContext,
  complexityInt,
  makeSymbol,
  path,
  pickLayoutIndex,
  strokeW,
} from './base';
import { SeededRNG } from '../rng';

type Paths = RunePath[];

function sw(ctx: GeneratorContext): number {
  return strokeW(ctx);
}

/** Chevron — tip direction up or down */
function addChevron(
  ctx: GeneratorContext,
  paths: Paths,
  tipX: number,
  tipY: number,
  spread: number,
  pointDown: boolean,
  strokeWidth: number
): void {
  const dy = spread * ctx.params.float(0.45, 0.75);
  if (pointDown) {
    paths.push(
      path(
        `M ${tipX - spread} ${tipY - dy} L ${tipX} ${tipY} L ${tipX + spread} ${tipY - dy}`,
        ctx,
        { strokeWidth }
      )
    );
  } else {
    paths.push(
      path(
        `M ${tipX - spread} ${tipY + dy} L ${tipX} ${tipY} L ${tipX + spread} ${tipY + dy}`,
        ctx,
        { strokeWidth }
      )
    );
  }
}

function addConnectedRhomb(
  ctx: GeneratorContext,
  paths: Paths,
  anchorX: number,
  anchorY: number,
  rhombCx: number,
  rhombCy: number,
  half: number,
  strokeWidth: number,
  filled = false
): void {
  if (Math.hypot(rhombCx - anchorX, rhombCy - anchorY) > half * 0.3) {
    paths.push(path(`M ${anchorX} ${anchorY} L ${rhombCx} ${rhombCy}`, ctx, { strokeWidth }));
  }
  paths.push(
    path(
      `M ${rhombCx} ${rhombCy - half} L ${rhombCx + half} ${rhombCy} L ${rhombCx} ${rhombCy + half} L ${rhombCx - half} ${rhombCy} Z`,
      ctx,
      {
        strokeWidth: filled ? Math.max(0.5, strokeWidth * 0.35) : strokeWidth,
        fill: filled ? '#1a1a2e' : 'none',
      }
    )
  );
}

/** Per-element ~50% chance to fill — independent per salt so rhombs/lobes mix on one symbol */
function shouldFill(ctx: GeneratorContext, salt: string): boolean {
  const rng = new SeededRNG(`${ctx.seed}::vfill::${salt}::${ctx.codeMix}`);
  return rng.bool(0.5);
}

/**
 * Parabolic lobe on the stem — starts on stem, bulges outward, returns to stem.
 * Optional filled teardrop (closed via stem edge) or outline curve only.
 */
function addParabolicLobe(
  ctx: GeneratorContext,
  paths: Paths,
  stemX: number,
  yStart: number,
  side: 'left' | 'right',
  span: number,
  bulge: number,
  strokeWidth: number,
  mode: 'filled' | 'outline'
): void {
  const { size } = ctx;
  const s = Math.max(4, Math.min(span, size * 0.22));
  const b = Math.max(3, Math.min(bulge, size * 0.2));
  const yEnd = yStart + s;
  const sign = side === 'left' ? -1 : 1;
  const ctrlX = stemX + sign * b;
  const ctrlY = yStart + s * 0.5;

  if (mode === 'filled') {
    paths.push(
      path(
        `M ${stemX} ${yStart} Q ${ctrlX} ${ctrlY} ${stemX} ${yEnd} L ${stemX} ${yStart} Z`,
        ctx,
        {
          strokeWidth: Math.max(0.5, strokeWidth * 0.4),
          fill: '#1a1a2e',
        }
      )
    );
  } else {
    paths.push(
      path(`M ${stemX} ${yStart} Q ${ctrlX} ${ctrlY} ${stemX} ${yEnd}`, ctx, {
        strokeWidth,
        fill: 'none',
      })
    );
  }
}

function addParabolicArm(
  ctx: GeneratorContext,
  paths: Paths,
  stemX: number,
  attachY: number,
  side: 'left' | 'right',
  size: number,
  strokeWidth: number,
  salt: string
): void {
  const { params } = ctx;
  const span = size * params.float(0.1, 0.2);
  const bulge = size * params.float(0.08, 0.2);
  const mode = shouldFill(ctx, salt) ? 'filled' : 'outline';
  addParabolicLobe(ctx, paths, stemX, attachY, side, span, bulge, strokeWidth, mode);
}

function addLadder(
  ctx: GeneratorContext,
  paths: Paths,
  leftX: number,
  rightX: number,
  topY: number,
  bottomY: number,
  rungCount: number,
  stagger: boolean
): void {
  const { params } = ctx;
  const strokeWidth = sw(ctx);
  paths.push(path(`M ${leftX} ${topY} L ${leftX} ${bottomY}`, ctx, { strokeWidth }));
  paths.push(path(`M ${rightX} ${topY} L ${rightX} ${bottomY}`, ctx, { strokeWidth }));

  for (let i = 0; i < rungCount; i++) {
    const t = rungCount <= 1 ? 0.5 : i / (rungCount - 1);
    const y = topY + t * (bottomY - topY);
    let lx = leftX;
    let rx = rightX;
    if (stagger) {
      const inset = (rightX - leftX) * params.float(0.08, 0.22);
      if (i % 2 === 0) {
        lx += inset * 0.5;
        rx -= inset * 0.5;
      } else {
        lx += inset;
        rx -= inset;
      }
    }
    paths.push(path(`M ${lx} ${y} L ${rx} ${y}`, ctx, { strokeWidth }));
  }
}

function addRhombsAlongStem(
  ctx: GeneratorContext,
  paths: Paths,
  stemX: number,
  top: number,
  bottom: number,
  symmetry: boolean
): void {
  const { params } = ctx;
  const h = bottom - top;
  const count = complexityInt(ctx, 0, 1, 1, 4);
  if (count === 0 && !params.bool(0.25)) return;

  const actualCount = count === 0 ? 1 : count;
  const sideSign = symmetry ? (params.bool() ? 1 : -1) : params.bool(0.65) ? 1 : -1;
  const rhombHalf = params.float(0.045, 0.09) * ctx.size;
  const strokeWidth = sw(ctx);

  for (let i = 0; i < actualCount; i++) {
    let yFrac = params.float(0.12, 0.88);
    if (actualCount > 1) {
      yFrac = 0.1 + (i / (actualCount - 1)) * 0.75 + params.float(-0.06, 0.06);
    }
    const anchorY = top + yFrac * h;
    const offset = params.float(0.08, 0.22) * ctx.size;
    const rhombX = stemX + sideSign * offset;
    const rhombY = anchorY + params.float(-h * 0.04, h * 0.04);

    addConnectedRhomb(
      ctx,
      paths,
      stemX,
      anchorY,
      rhombX,
      rhombY,
      rhombHalf,
      strokeWidth,
      shouldFill(ctx, `rhomb-${i}-${anchorY.toFixed(1)}`)
    );
    if (symmetry && params.bool(0.45)) {
      addConnectedRhomb(
        ctx,
        paths,
        stemX,
        anchorY,
        stemX - sideSign * offset,
        rhombY + params.float(-h * 0.03, h * 0.03),
        rhombHalf * params.float(0.7, 1.0),
        strokeWidth,
        shouldFill(ctx, `rhomb-mirror-${i}-${anchorY.toFixed(1)}`)
      );
    }
  }
}

function addChevronStack(
  ctx: GeneratorContext,
  paths: Paths,
  stemX: number,
  top: number,
  bottom: number,
  onStem: boolean
): void {
  const { params, settings } = ctx;
  const h = bottom - top;
  const count = complexityInt(ctx, 1, 2, 2, 5);
  const spreadBase = params.float(0.14, 0.32) * ctx.size;
  const strokeWidth = sw(ctx);

  if (onStem) {
    paths.push(path(`M ${stemX} ${top} L ${stemX} ${bottom}`, ctx, { strokeWidth }));
  }

  const pattern = pickLayoutIndex(ctx, 4, 'chevron-pattern');
  for (let i = 0; i < count; i++) {
    const yFrac = count <= 1 ? 0.45 : 0.15 + (i / (count - 1)) * 0.65;
    const tipY = top + yFrac * h;
    const tipX = onStem ? stemX : stemX + params.float(-0.12, 0.12) * ctx.size;
    const spread = spreadBase * params.float(0.75, 1.25);

    let pointDown: boolean;
    if (pattern === 0) pointDown = true;
    else if (pattern === 1) pointDown = false;
    else if (pattern === 2) pointDown = i % 2 === 0;
    else pointDown = params.bool();

    addChevron(ctx, paths, tipX, tipY, spread, pointDown, strokeWidth);

    if (settings.symmetry && params.bool(0.4)) {
      const mirrorY = tipY + spread * params.float(0.3, 0.6);
      addChevron(ctx, paths, tipX, mirrorY, spread * 0.85, !pointDown, strokeWidth);
    }
  }
}

function drawStemWithParabolicArms(
  ctx: GeneratorContext,
  paths: Paths,
  stemX: number,
  top: number,
  bottom: number,
  h: number,
  size: number,
  symmetry: boolean
): void {
  const { params } = ctx;
  const strokeWidth = sw(ctx);
  paths.push(path(`M ${stemX} ${top} L ${stemX} ${bottom}`, ctx, { strokeWidth }));

  const armCount = complexityInt(ctx, 1, 2, 2, 4);
  for (let a = 0; a < armCount; a++) {
    const armY = top + h * params.float(0.12, 0.5) + a * h * 0.11;
    const side: 'left' | 'right' = symmetry ? (a % 2 === 0 ? 'left' : 'right') : params.bool() ? 'left' : 'right';
    addParabolicArm(ctx, paths, stemX, armY, side, size, strokeWidth, `lobe-${a}-${armY.toFixed(1)}`);
    if (symmetry && params.bool(0.55)) {
      const other: 'left' | 'right' = side === 'left' ? 'right' : 'left';
      const pairY = armY + h * params.float(0.04, 0.1);
      addParabolicArm(
        ctx,
        paths,
        stemX,
        pairY,
        other,
        size,
        strokeWidth,
        `lobe-pair-${a}-${pairY.toFixed(1)}`
      );
    }
  }
}

/** Elder Futhark inspired — angular vertical stems with diagonal branches */
export function generateViking(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const paths: Paths = [];
  const margin = size * 0.15;
  const h = size - margin * 2;
  const top = margin;
  const bottom = size - margin;
  const symmetry = settings.symmetry;
  const strokeWidth = sw(ctx);

  const style = pickLayoutIndex(ctx, 14, 'style');

  if (style === 0) {
    const x = cx + params.float(-size * 0.1, size * 0.1);
    paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth }));

    const branches = complexityInt(ctx, 1, 2, 3, 7);
    for (let i = 0; i < branches; i++) {
      const y = top + params.float(0.1, 0.85) * h;
      const dir = symmetry ? (i % 2 === 0 ? 1 : -1) : params.bool() ? 1 : -1;
      const len = params.float(0.12, 0.38) * size;
      const angle = params.float(20, 65) * (Math.PI / 180);
      const ex = x + dir * len * Math.cos(angle);
      const ey = y - len * Math.sin(angle) * params.float(0.25, 1);
      paths.push(path(`M ${x} ${y} L ${ex} ${ey}`, ctx, { strokeWidth }));
    }
  } else if (style === 1) {
    const x = cx + params.float(-size * 0.04, size * 0.04);
    const mid = (top + bottom) / 2;
    paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth }));

    const armLen = params.float(0.18, 0.38) * size;
    const armAngle = params.float(0.45, 0.75);
    paths.push(path(`M ${x - armLen} ${mid - armLen * armAngle} L ${x + armLen} ${mid + armLen * armAngle}`, ctx, { strokeWidth }));
    paths.push(path(`M ${x + armLen} ${mid - armLen * armAngle} L ${x - armLen} ${mid + armLen * armAngle}`, ctx, { strokeWidth }));

    if (complexityInt(ctx, 0, 0, 0, 2) > 0) {
      const short = armLen * params.float(0.35, 0.55);
      paths.push(path(`M ${x - short} ${mid} L ${x + short} ${mid}`, ctx, { strokeWidth }));
      paths.push(path(`M ${x} ${mid - short} L ${x} ${mid + short}`, ctx, { strokeWidth }));
    }
  } else if (style === 2) {
    const inset = params.float(0, size * 0.12);
    const left = margin + inset;
    const right = size - margin - inset;
    paths.push(path(`M ${left} ${top} L ${right} ${top}`, ctx, { strokeWidth }));
    paths.push(path(`M ${right} ${top} L ${left} ${bottom}`, ctx, { strokeWidth }));
    paths.push(path(`M ${left} ${bottom} L ${right} ${bottom}`, ctx, { strokeWidth }));

    if (params.bool(0.5)) {
      const chevSpread = params.float(0.1, 0.2) * size;
      addChevron(ctx, paths, right, top, chevSpread, true, strokeWidth);
      addChevron(ctx, paths, left, bottom, chevSpread, false, strokeWidth);
    }
  } else if (style === 3) {
    const x = cx + params.float(-size * 0.05, size * 0.05);
    drawStemWithParabolicArms(ctx, paths, x, top, bottom, h, size, symmetry);

    const barCount = complexityInt(ctx, 1, 1, 1, 3);
    for (let b = 0; b < barCount; b++) {
      const barY = top + h * params.float(0.55, 0.78) + b * h * 0.06;
      const barW = size * params.float(0.12, 0.35);
      paths.push(path(`M ${x - barW} ${barY} L ${x + barW} ${barY}`, ctx, { strokeWidth }));
    }
  } else if (style === 4) {
    const x = cx;
    const mid = top + h * params.float(0.38, 0.52);
    paths.push(path(`M ${x} ${top} L ${x} ${mid}`, ctx, { strokeWidth }));
    const spread = size * params.float(0.18, 0.42);
    paths.push(path(`M ${x} ${mid} L ${x - spread} ${bottom}`, ctx, { strokeWidth }));
    paths.push(path(`M ${x} ${mid} L ${x + spread} ${bottom}`, ctx, { strokeWidth }));

    const barCount = complexityInt(ctx, 0, 1, 1, 3);
    for (let b = 0; b < barCount; b++) {
      const barY = mid + h * params.float(0.08, 0.25) + b * h * 0.08;
      const barW = spread * params.float(0.5, 0.95);
      paths.push(path(`M ${x - barW} ${barY} L ${x + barW} ${barY}`, ctx, { strokeWidth }));
    }
  } else if (style === 5) {
    const gap = size * params.float(0.08, 0.28);
    const left = cx - gap;
    const right = cx + gap;
    const rungs = complexityInt(ctx, 2, 3, 4, 8);
    const stagger = params.bool(0.55) || complexityInt(ctx, 0, 0, 1, 1) > 0;
    addLadder(ctx, paths, left, right, top, bottom, rungs, stagger);

    if (params.bool(0.4)) {
      const narrowGap = gap * params.float(0.4, 0.7);
      addLadder(
        ctx,
        paths,
        cx - narrowGap,
        cx + narrowGap,
        top + h * 0.15,
        bottom - h * 0.1,
        complexityInt(ctx, 1, 2, 2, 4),
        false
      );
    }
  } else if (style === 6) {
    addChevronStack(ctx, paths, cx, top, bottom, true);
  } else if (style === 7) {
    const chevCount = complexityInt(ctx, 2, 3, 3, 6);
    const spread = size * params.float(0.14, 0.34);
    const rowGap = h / (chevCount + 1);
    const offsetX = params.float(-size * 0.06, size * 0.06);

    for (let row = 0; row < chevCount; row++) {
      const y = top + rowGap * (row + 0.5);
      const tipX = cx + offsetX + (symmetry ? 0 : params.float(-size * 0.08, size * 0.08));
      const rowSpread = spread * params.float(0.7, 1.3);
      const pointDown = row % 2 === 0 ? params.bool(0.7) : !params.bool(0.7);
      addChevron(ctx, paths, tipX, y, rowSpread, pointDown, strokeWidth);
    }

    if (params.bool(0.55)) {
      paths.push(path(`M ${cx} ${top} L ${cx} ${bottom}`, ctx, { strokeWidth }));
    }
  } else if (style === 8) {
    const x = cx + params.float(-size * 0.05, size * 0.05);
    paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth }));
    const armCount = complexityInt(ctx, 1, 2, 2, 3);
    for (let i = 0; i < armCount; i++) {
      const armY = top + h * (0.18 + (i / (armCount + 1)) * 0.52);
      addParabolicArm(ctx, paths, x, armY, 'left', size, strokeWidth, `s8-left-${i}-${armY.toFixed(1)}`);
      if (symmetry || params.bool(0.5)) {
        const pairY = armY + h * params.float(0.05, 0.1);
        addParabolicArm(
          ctx,
          paths,
          x,
          pairY,
          'right',
          size,
          strokeWidth,
          `s8-right-${i}-${pairY.toFixed(1)}`
        );
      }
    }
  } else if (style === 9) {
    const bars = complexityInt(ctx, 2, 3, 4, 8);
    const spreadMax = size * params.float(0.28, 0.62);
    for (let i = 0; i < bars; i++) {
      const t = bars <= 1 ? 0.5 : i / (bars - 1);
      const y = top + h * (0.08 + t * 0.84);
      const offset = params.float(-size * 0.18, size * 0.18);
      const w = spreadMax * params.float(0.55, 1.0);
      paths.push(path(`M ${cx - w / 2 + offset} ${y} L ${cx + w / 2 + offset} ${y}`, ctx, { strokeWidth }));
    }
    if (params.bool(0.45)) {
      const railX = cx + params.float(-size * 0.2, size * 0.2);
      paths.push(path(`M ${railX} ${top} L ${railX} ${bottom}`, ctx, { strokeWidth }));
    }
  } else if (style === 10) {
    const x = cx;
    paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth }));
    const hookY = bottom - h * params.float(0.08, 0.18);
    const hookLen = size * params.float(0.08, 0.18);
    const hookDir = params.bool() ? 1 : -1;
    paths.push(path(`M ${x} ${hookY} L ${x + hookDir * hookLen} ${bottom}`, ctx, { strokeWidth }));
  } else if (style === 11) {
    const steps = complexityInt(ctx, 3, 4, 5, 9);
    const spreadBase = size * params.float(0.1, 0.28);
    let x = cx;
    let y = top;
    let d = `M ${x} ${y}`;

    for (let i = 0; i < steps; i++) {
      const goRight = symmetry ? i % 2 === 0 : params.bool();
      x = cx + (goRight ? 1 : -1) * spreadBase * params.float(0.8, 1.4);
      y = top + ((i + 1) / steps) * h;
      d += ` L ${x} ${y}`;
    }
    paths.push(path(d, ctx, { strokeWidth }));
  } else if (style === 12) {
    const x = cx + params.float(-size * 0.06, size * 0.06);
    paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth }));
    addRhombsAlongStem(ctx, paths, x, top, bottom, symmetry);
  } else {
    const x = cx;
    const midY = top + h * 0.5;
    const half = size * params.float(0.1, 0.2);
    paths.push(path(`M ${x} ${top} L ${x} ${bottom}`, ctx, { strokeWidth }));
    addConnectedRhomb(
      ctx,
      paths,
      x,
      midY,
      x,
      midY - half * 0.3,
      half,
      strokeWidth,
      shouldFill(ctx, `center-rhomb-${midY.toFixed(1)}`)
    );
    const sideArms = complexityInt(ctx, 1, 2, 2, 4);
    for (let i = 0; i < sideArms; i++) {
      const y = top + h * params.float(0.2, 0.8);
      const dir = symmetry ? (i % 2 === 0 ? -1 : 1) : params.bool() ? -1 : 1;
      const len = size * params.float(0.12, 0.28);
      paths.push(path(`M ${x} ${y} L ${x + dir * len} ${y}`, ctx, { strokeWidth }));
    }
  }

  if (style !== 12 && style !== 13) {
    const stemX = cx + params.float(-size * 0.04, size * 0.04);
    if (params.bool(symmetry ? 0.22 : 0.35)) {
      addRhombsAlongStem(ctx, paths, stemX, top, bottom, symmetry);
    }
  }

  return makeSymbol(paths, [], size);
}

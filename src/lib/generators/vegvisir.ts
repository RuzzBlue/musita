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

type Paths = RunePath[];

/** Vegvisir-like — radial compass arms with rune/snowflake markings */
export function generateVegvisir(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: Paths = [];
  const circles: RuneSymbol['circles'] = [];
  const maxR = size * 0.4;
  const armEndR = maxR * 0.92;
  const sw = strokeW(ctx);

  let hubCircleR = 0;
  if (params.bool(0.75)) {
    const roll = params.float(0, 1);
    if (roll < 0.18) {
      hubCircleR = maxR * params.float(0.02, 0.07);
    } else if (roll < 0.88) {
      hubCircleR = maxR * params.float(0.08, 0.38);
    } else {
      hubCircleR = maxR * params.float(0.38, 0.48);
    }
    circles.push({
      cx,
      cy,
      r: hubCircleR,
      stroke: '#1a1a2e',
      fill: 'none',
      strokeWidth: sw * 0.75,
    });
  }

  const armCount = complexityInt(ctx, 4, 6, 6, 10);
  const patternCount = complexityInt(ctx, 2, 2, 3, 5);
  const patterns: number[] = [];
  for (let p = 0; p < patternCount; p++) {
    patterns.push(pickLayoutIndex(ctx, 8, `veg-pattern-${p}`));
  }

  for (let i = 0; i < armCount; i++) {
    const angle = (i / armCount) * Math.PI * 2 - Math.PI / 2 + params.float(-0.04, 0.04);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const connectsCenter = params.bool(0.82);

    let x0: number;
    let y0: number;
    if (connectsCenter) {
      x0 = cx;
      y0 = cy;
    } else {
      const gap =
        hubCircleR > 0
          ? hubCircleR * params.float(1.05, 1.6)
          : maxR * params.float(0.1, 0.2);
      x0 = cx + gap * cos;
      y0 = cy + gap * sin;
    }

    const x1 = cx + armEndR * cos;
    const y1 = cy + armEndR * sin;
    paths.push(path(`M ${x0} ${y0} L ${x1} ${y1}`, ctx, { strokeWidth: sw }));

    const pattern = patterns[pickLayoutIndex(ctx, patternCount, `arm-${i}`)];
    decorateVegvisirArm(ctx, paths, x0, y0, x1, y1, angle, sw, pattern);
  }

  return makeSymbol(paths, circles, size);
}

function decorateVegvisirArm(
  ctx: import('./base').GeneratorContext,
  paths: Paths,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  angle: number,
  sw: number,
  pattern: number
): void {
  const { params } = ctx;
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle);
  const alongX = Math.cos(angle);
  const alongY = Math.sin(angle);
  const len = Math.hypot(x1 - x0, y1 - y0);
  const tickLen = len * params.float(0.08, 0.16);

  const at = (t: number) => ({
    x: x0 + alongX * len * t,
    y: y0 + alongY * len * t,
  });

  if (pattern === 0) {
    const ticks = params.int(2, 4);
    for (let t = 0; t < ticks; t++) {
      const frac = 0.35 + (t / (ticks - 1 || 1)) * 0.45;
      const p = at(frac);
      paths.push(
        path(
          `M ${p.x - perpX * tickLen} ${p.y - perpY * tickLen} L ${p.x + perpX * tickLen} ${p.y + perpY * tickLen}`,
          ctx,
          { strokeWidth: sw * 0.85 }
        )
      );
    }
  } else if (pattern === 1) {
    const p = at(params.float(0.55, 0.75));
    const bar = tickLen * params.float(1.2, 1.8);
    paths.push(
      path(`M ${p.x - perpX * bar} ${p.y - perpY * bar} L ${p.x + perpX * bar} ${p.y + perpY * bar}`, ctx, {
        strokeWidth: sw,
      })
    );
    const p2 = at(params.float(0.3, 0.45));
    paths.push(
      path(`M ${p2.x - perpX * tickLen * 0.6} ${p2.y - perpY * tickLen * 0.6} L ${p2.x + perpX * tickLen * 0.6} ${p2.y + perpY * tickLen * 0.6}`, ctx, {
        strokeWidth: sw * 0.75,
      })
    );
  } else if (pattern === 2) {
    const hook = at(0.78);
    const hx = hook.x + alongX * tickLen * 0.5;
    const hy = hook.y + alongY * tickLen * 0.5;
    const qx = hx + perpX * tickLen * params.float(0.6, 1.0);
    const qy = hy + perpY * tickLen * params.float(0.6, 1.0);
    paths.push(path(`M ${hook.x} ${hook.y} Q ${qx} ${qy} ${hx} ${hy}`, ctx, { strokeWidth: sw * 0.9 }));
  } else if (pattern === 3) {
    const corner = at(0.65);
    const leg = tickLen * 0.9;
    paths.push(path(`M ${corner.x} ${corner.y} L ${corner.x + alongX * leg} ${corner.y + alongY * leg}`, ctx, { strokeWidth: sw }));
    paths.push(
      path(`M ${corner.x} ${corner.y} L ${corner.x + perpX * leg} ${corner.y + perpY * leg}`, ctx, {
        strokeWidth: sw * 0.85,
      })
    );
  } else if (pattern === 4) {
    for (const t of [0.35, 0.55, 0.72]) {
      const p = at(t);
      paths.push(
        path(`M ${p.x - perpX * tickLen * 0.7} ${p.y - perpY * tickLen * 0.7} L ${p.x + perpX * tickLen * 0.7} ${p.y + perpY * tickLen * 0.7}`, ctx, {
          strokeWidth: sw * 0.8,
        })
      );
    }
  } else if (pattern === 5) {
    const mid = at(0.5);
    const spread = tickLen * 0.8;
    paths.push(
      path(
        `M ${mid.x - alongX * spread - perpX * spread * 0.5} ${mid.y - alongY * spread - perpY * spread * 0.5} L ${mid.x} ${mid.y} L ${mid.x - alongX * spread + perpX * spread * 0.5} ${mid.y - alongY * spread + perpY * spread * 0.5}`,
        ctx,
        { strokeWidth: sw }
      )
    );
  } else if (pattern === 6) {
    const branch = at(0.45);
    const bend = tickLen * 1.1;
    paths.push(
      path(
        `M ${branch.x} ${branch.y} Q ${branch.x + perpX * bend} ${branch.y + perpY * bend} ${branch.x + alongX * bend * 0.4} ${branch.y + alongY * bend * 0.4}`,
        ctx,
        { strokeWidth: sw * 0.85 }
      )
    );
    const p = at(0.7);
    paths.push(
      path(`M ${p.x - perpX * tickLen * 0.5} ${p.y - perpY * tickLen * 0.5} L ${p.x + perpX * tickLen * 0.5} ${p.y + perpY * tickLen * 0.5}`, ctx, {
        strokeWidth: sw * 0.75,
      })
    );
  } else {
    const end = at(0.85);
    const half = tickLen * 0.55;
    paths.push(
      path(
        `M ${end.x - perpX * half} ${end.y - perpY * half} L ${end.x + perpX * half} ${end.y + perpY * half} L ${end.x + alongX * half * 0.5} ${end.y + alongY * half * 0.5} Z`,
        ctx,
        { strokeWidth: sw * 0.8, fill: params.bool(0.35) ? '#1a1a2e' : 'none' }
      )
    );
  }
}

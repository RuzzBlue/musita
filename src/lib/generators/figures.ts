import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import { centerX, centerY, createContext, complexityInt, makeSymbol, path } from './base';

type Point = { x: number; y: number };

function regularPolygonPoints(
  cx: number,
  cy: number,
  r: number,
  sides: number,
  rotation = -Math.PI / 2
): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + rotation;
    points.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return points;
}

function pointsToPath(points: Point[], close = true): string {
  const body = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  return close ? `${body} Z` : body;
}

function starPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number,
  rotation = -Math.PI / 2
): Point[] {
  const verts: Point[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / (points * 2)) * Math.PI * 2 + rotation;
    verts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return verts;
}

function drawNGon(
  sx: number,
  sy: number,
  r: number,
  sides: number,
  rotation: number,
  ctx: ReturnType<typeof createContext>,
  paths: RunePath[],
  sw: number,
  withDetail: boolean,
  fillChance: boolean,
  params: ReturnType<typeof createContext>['params']
): void {
  const outer = regularPolygonPoints(sx, sy, r, sides, rotation);
  paths.push(path(pointsToPath(outer), ctx, {
    strokeWidth: sw,
    fill: fillChance && params.bool(0.2) ? '#1a1a2e' : 'none',
  }));

  if (!withDetail) return;

  const detail = params.int(0, 2);
  if (detail === 0) {
    const inner = regularPolygonPoints(sx, sy, r * params.float(0.45, 0.6), sides, rotation);
    paths.push(path(pointsToPath(inner), ctx, { strokeWidth: sw * 0.7 }));
  } else if (detail === 1) {
    for (const p of outer) {
      paths.push(path(`M ${sx} ${sy} L ${p.x} ${p.y}`, ctx, { strokeWidth: sw * 0.45 }));
    }
  } else {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + rotation;
      const midR = r * params.float(0.35, 0.55);
      paths.push(path(
        `M ${sx + midR * Math.cos(a)} ${sy + midR * Math.sin(a)} L ${outer[i].x} ${outer[i].y}`,
        ctx,
        { strokeWidth: sw * 0.5 }
      ));
    }
  }
}

/** Figures — clean geometric shapes: circles, polygons, stars, spirals, waves */
export function generateFigures(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: RunePath[] = [];
  const circles: RuneSymbol['circles'] = [];
  const maxR = size * 0.35;
  const sw = ctx.settings.strokeWeight;

  const shapes = [
    'circle', 'square', 'triangle', 'x', 'o', 'cross', 'diamond',
    'hexagon', 'pentagon', 'octagon', 'ngon', 'star', 'asterisk', 'spiral', 'wave',
  ];
  const count = complexityInt(ctx, 1, 2, 2, 4);
  const shuffled = [...shapes].sort(() => params.next() - 0.5);
  const selected = shuffled.slice(0, count);

  const offsets = [
    { x: 0, y: 0 },
    { x: -maxR * 0.5, y: -maxR * 0.3 },
    { x: maxR * 0.5, y: maxR * 0.3 },
    { x: -maxR * 0.3, y: maxR * 0.4 },
    { x: maxR * 0.4, y: -maxR * 0.4 },
  ];

  selected.forEach((shape, idx) => {
    const off = offsets[idx] ?? { x: 0, y: 0 };
    const sx = cx + off.x + params.float(-maxR * 0.08, maxR * 0.08);
    const sy = cy + off.y + params.float(-maxR * 0.08, maxR * 0.08);
    const r = maxR * params.float(0.5, 1);
    const rotation = params.float(0, Math.PI * 2);

    switch (shape) {
      case 'circle':
        circles.push({
          cx: sx, cy: sy, r,
          stroke: '#1a1a2e',
          fill: params.bool(0.3) ? '#1a1a2e' : 'none',
          strokeWidth: sw,
        });
        break;
      case 'square': {
        const hs = r * 0.85;
        paths.push(path(
          `M ${sx - hs} ${sy - hs} L ${sx + hs} ${sy - hs} L ${sx + hs} ${sy + hs} L ${sx - hs} ${sy + hs} Z`,
          ctx, { strokeWidth: sw, fill: params.bool(0.2) ? '#1a1a2e' : 'none' }
        ));
        break;
      }
      case 'triangle': {
        paths.push(path(
          `M ${sx} ${sy - r} L ${sx + r * 0.87} ${sy + r * 0.5} L ${sx - r * 0.87} ${sy + r * 0.5} Z`,
          ctx, { strokeWidth: sw, fill: params.bool(0.2) ? '#1a1a2e' : 'none' }
        ));
        break;
      }
      case 'x': {
        const d = r * 0.7;
        paths.push(path(`M ${sx - d} ${sy - d} L ${sx + d} ${sy + d}`, ctx, { strokeWidth: sw * 1.2 }));
        paths.push(path(`M ${sx + d} ${sy - d} L ${sx - d} ${sy + d}`, ctx, { strokeWidth: sw * 1.2 }));
        break;
      }
      case 'o': {
        circles.push({ cx: sx, cy: sy, r: r * 0.7, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw * 1.5 });
        circles.push({ cx: sx, cy: sy, r: r * 0.35, stroke: '#1a1a2e', fill: 'none', strokeWidth: sw });
        break;
      }
      case 'cross': {
        const d = r * 0.7;
        paths.push(path(`M ${sx - d} ${sy} L ${sx + d} ${sy}`, ctx, { strokeWidth: sw * 1.2 }));
        paths.push(path(`M ${sx} ${sy - d} L ${sx} ${sy + d}`, ctx, { strokeWidth: sw * 1.2 }));
        break;
      }
      case 'diamond': {
        paths.push(path(
          `M ${sx} ${sy - r} L ${sx + r} ${sy} L ${sx} ${sy + r} L ${sx - r} ${sy} Z`,
          ctx, { strokeWidth: sw, fill: params.bool(0.2) ? '#1a1a2e' : 'none' }
        ));
        break;
      }
      case 'hexagon':
        drawNGon(sx, sy, r, 6, rotation - Math.PI / 6, ctx, paths, sw, params.bool(0.65), true, params);
        break;
      case 'pentagon':
        drawNGon(sx, sy, r, 5, rotation - Math.PI / 2, ctx, paths, sw, params.bool(0.55), true, params);
        break;
      case 'octagon':
        drawNGon(sx, sy, r, 8, rotation - Math.PI / 8, ctx, paths, sw, params.bool(0.55), true, params);
        break;
      case 'ngon': {
        const sides = params.int(5, 9);
        drawNGon(sx, sy, r, sides, rotation, ctx, paths, sw, params.bool(0.7), true, params);
        break;
      }
      case 'star': {
        const points = params.pick([4, 5, 6, 8] as const);
        const innerRatio = params.float(0.35, 0.5);
        const verts = starPoints(sx, sy, r, r * innerRatio, points, rotation);
        paths.push(path(pointsToPath(verts), ctx, {
          strokeWidth: sw,
          fill: params.bool(0.25) ? '#1a1a2e' : 'none',
        }));
        if (params.bool(0.35)) {
          circles.push({
            cx: sx, cy: sy, r: r * innerRatio * 0.35,
            fill: '#1a1a2e', stroke: 'none',
          });
        }
        break;
      }
      case 'asterisk': {
        const rays = params.pick([6, 8, 12] as const);
        const style = params.int(0, 2);
        if (style === 0) {
          for (let i = 0; i < rays; i++) {
            const angle = (i / rays) * Math.PI * 2 + rotation;
            const x2 = sx + r * Math.cos(angle);
            const y2 = sy + r * Math.sin(angle);
            paths.push(path(`M ${sx} ${sy} L ${x2} ${y2}`, ctx, { strokeWidth: sw * 1.1 }));
          }
        } else if (style === 1) {
          for (let i = 0; i < rays; i++) {
            const angle = (i / rays) * Math.PI * 2 + rotation;
            const len = i % 2 === 0 ? r : r * params.float(0.45, 0.65);
            const x2 = sx + len * Math.cos(angle);
            const y2 = sy + len * Math.sin(angle);
            paths.push(path(`M ${sx} ${sy} L ${x2} ${y2}`, ctx, { strokeWidth: sw * (i % 2 === 0 ? 1.2 : 0.9) }));
          }
        } else {
          for (let i = 0; i < rays; i++) {
            const angle = (i / rays) * Math.PI * 2 + rotation;
            const inner = r * params.float(0.15, 0.3);
            const outer = r * params.float(0.75, 1);
            const x1 = sx + inner * Math.cos(angle);
            const y1 = sy + inner * Math.sin(angle);
            const x2 = sx + outer * Math.cos(angle);
            const y2 = sy + outer * Math.sin(angle);
            paths.push(path(`M ${x1} ${y1} L ${x2} ${y2}`, ctx, { strokeWidth: sw }));
          }
          circles.push({ cx: sx, cy: sy, r: r * 0.12, fill: '#1a1a2e', stroke: 'none' });
        }
        break;
      }
      case 'spiral': {
        const variant = params.int(0, 2);
        if (variant === 0) {
          const turns = params.int(1, 3);
          const steps = 24 * turns;
          let d = '';
          for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            const spiralR = r * (0.12 + t * 0.88);
            const angle = rotation + t * Math.PI * 2 * turns;
            const x = sx + spiralR * Math.cos(angle);
            const y = sy + spiralR * Math.sin(angle);
            d += `${s === 0 ? 'M' : ' L'} ${x} ${y}`;
          }
          paths.push(path(d, ctx, { strokeWidth: sw * 0.85 }));
        } else if (variant === 1) {
          const rings = params.int(2, 4);
          for (let ring = 1; ring <= rings; ring++) {
            circles.push({
              cx: sx, cy: sy, r: (r / rings) * ring,
              stroke: '#1a1a2e', fill: 'none', strokeWidth: sw * 0.75,
            });
          }
        } else {
          const arms = params.int(2, 4);
          for (let a = 0; a < arms; a++) {
            const baseAngle = rotation + (a / arms) * Math.PI * 2;
            let d = '';
            const steps = 28;
            for (let s = 0; s <= steps; s++) {
              const t = s / steps;
              const spiralR = r * (0.08 + t * 0.92);
              const angle = baseAngle + t * Math.PI * params.float(1.2, 2);
              const x = sx + spiralR * Math.cos(angle);
              const y = sy + spiralR * Math.sin(angle);
              d += `${s === 0 ? 'M' : ' L'} ${x} ${y}`;
            }
            paths.push(path(d, ctx, { strokeWidth: sw * 0.7 }));
          }
        }
        break;
      }
      case 'wave': {
        const variant = params.int(0, 2);
        const w = r * params.float(1.2, 1.6);
        const amp = r * params.float(0.22, 0.42);
        const horizontal = params.bool(0.5);

        if (variant === 0) {
          if (horizontal) {
            paths.push(path(
              `M ${sx - w / 2} ${sy} Q ${sx - w / 4} ${sy - amp} ${sx} ${sy} Q ${sx + w / 4} ${sy + amp} ${sx + w / 2} ${sy}`,
              ctx, { strokeWidth: sw }
            ));
          } else {
            paths.push(path(
              `M ${sx} ${sy - w / 2} Q ${sx - amp} ${sy - w / 4} ${sx} ${sy} Q ${sx + amp} ${sy + w / 4} ${sx} ${sy + w / 2}`,
              ctx, { strokeWidth: sw }
            ));
          }
        } else if (variant === 1) {
          const waves = params.int(2, 4);
          const segW = w / waves;
          let d = horizontal
            ? `M ${sx - w / 2} ${sy}`
            : `M ${sx} ${sy - w / 2}`;
          for (let i = 0; i < waves; i++) {
            const dir = i % 2 === 0 ? -1 : 1;
            if (horizontal) {
              const x0 = sx - w / 2 + segW * i;
              d += ` Q ${x0 + segW * 0.25} ${sy + amp * dir} ${x0 + segW * 0.5} ${sy}`;
              d += ` Q ${x0 + segW * 0.75} ${sy - amp * dir} ${x0 + segW} ${sy}`;
            } else {
              const y0 = sy - w / 2 + segW * i;
              d += ` Q ${sx + amp * dir} ${y0 + segW * 0.25} ${sx} ${y0 + segW * 0.5}`;
              d += ` Q ${sx - amp * dir} ${y0 + segW * 0.75} ${sx} ${y0 + segW}`;
            }
          }
          paths.push(path(d, ctx, { strokeWidth: sw * 0.9 }));
        } else {
          const offset = amp * params.float(0.4, 0.7);
          if (horizontal) {
            paths.push(path(
              `M ${sx - w / 2} ${sy - offset} Q ${sx - w / 4} ${sy - offset - amp} ${sx} ${sy - offset} Q ${sx + w / 4} ${sy - offset + amp} ${sx + w / 2} ${sy - offset}`,
              ctx, { strokeWidth: sw * 0.85 }
            ));
            paths.push(path(
              `M ${sx - w / 2} ${sy + offset} Q ${sx - w / 4} ${sy + offset + amp} ${sx} ${sy + offset} Q ${sx + w / 4} ${sy + offset - amp} ${sx + w / 2} ${sy + offset}`,
              ctx, { strokeWidth: sw * 0.85 }
            ));
          } else {
            paths.push(path(
              `M ${sx - offset} ${sy - w / 2} Q ${sx - offset - amp} ${sy - w / 4} ${sx - offset} ${sy} Q ${sx - offset + amp} ${sy + w / 4} ${sx - offset} ${sy + w / 2}`,
              ctx, { strokeWidth: sw * 0.85 }
            ));
            paths.push(path(
              `M ${sx + offset} ${sy - w / 2} Q ${sx + offset + amp} ${sy - w / 4} ${sx + offset} ${sy} Q ${sx + offset - amp} ${sy + w / 4} ${sx + offset} ${sy + w / 2}`,
              ctx, { strokeWidth: sw * 0.85 }
            ));
          }
        }
        break;
      }
    }
  });

  return makeSymbol(paths, circles, size);
}

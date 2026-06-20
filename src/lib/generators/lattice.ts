import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import { centerX, centerY, createContext, complexityInt, makeSymbol, path, pickLayoutIndex } from './base';

/** Lattice — nested diamond / rhombus radial geometry (formerly miscategorized as Tsevhu) */
export function generateLattice(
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
  const maxR = size * 0.38;
  const sw = ctx.settings.strokeWeight;

  paths.push(path(
    `M ${cx} ${cy - maxR} L ${cx + maxR} ${cy} L ${cx} ${cy + maxR} L ${cx - maxR} ${cy} Z`,
    ctx, { strokeWidth: sw }
  ));

  const layers = complexityInt(ctx, 1, 2, 2, 4);
  for (let l = 0; l < layers; l++) {
    const scale = 1 - (l + 1) * 0.25;
    const r = maxR * scale;
    const rot = l * 45 * (Math.PI / 180);

    if (params.bool(0.6)) {
      const hs = r * 0.7;
      const corners = [0, 1, 2, 3].map((i) => {
        const a = rot + (i * Math.PI) / 2 + Math.PI / 4;
        return { x: cx + hs * Math.cos(a), y: cy + hs * Math.sin(a) };
      });
      paths.push(path(
        `M ${corners[0].x} ${corners[0].y} L ${corners[1].x} ${corners[1].y} L ${corners[2].x} ${corners[2].y} L ${corners[3].x} ${corners[3].y} Z`,
        ctx, { strokeWidth: sw * 0.8 }
      ));
    }

    if (params.bool(0.5)) {
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        const ex = cx + r * 0.85 * Math.cos(a);
        const ey = cy + r * 0.85 * Math.sin(a);
        paths.push(path(`M ${cx} ${cy} L ${ex} ${ey}`, ctx, { strokeWidth: sw * 0.6 }));
      }
    }
  }

  const nodeCount = complexityInt(ctx, 3, 4, 5, 8);
  for (let i = 0; i < nodeCount; i++) {
    const angle = (i / nodeCount) * Math.PI * 2 + params.float(-0.2, 0.2);
    const r = maxR * params.float(0.3, 0.75);
    const nx = cx + r * Math.cos(angle);
    const ny = cy + r * Math.sin(angle);
    const nodeR = params.float(3, 6);
    circles.push({ cx: nx, cy: ny, r: nodeR, fill: '#1a1a2e', stroke: 'none' });

    if (params.bool(0.4)) {
      const ts = nodeR * 2;
      paths.push(path(
        `M ${nx} ${ny - ts} L ${nx + ts} ${ny + ts * 0.5} L ${nx - ts} ${ny + ts * 0.5} Z`,
        ctx, { strokeWidth: sw * 0.5, fill: 'none' }
      ));
    }
  }

  const centerStyle = pickLayoutIndex(ctx, 3, 'center');
  if (centerStyle === 0) {
    circles.push({ cx, cy, r: maxR * 0.12, fill: 'none', stroke: '#1a1a2e', strokeWidth: sw });
  } else if (centerStyle === 1) {
    paths.push(path(
      `M ${cx} ${cy - maxR * 0.1} L ${cx + maxR * 0.1} ${cy} L ${cx} ${cy + maxR * 0.1} L ${cx - maxR * 0.1} ${cy} Z`,
      ctx, { fill: '#1a1a2e' }
    ));
  } else {
    paths.push(path(`M ${cx - maxR * 0.08} ${cy} L ${cx + maxR * 0.08} ${cy}`, ctx, { strokeWidth: sw * 1.5 }));
    paths.push(path(`M ${cx} ${cy - maxR * 0.08} L ${cx} ${cy + maxR * 0.08}`, ctx, { strokeWidth: sw * 1.5 }));
  }

  return makeSymbol(paths, circles, size);
}

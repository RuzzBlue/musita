import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import {
  centerX,
  centerY,
  createContext,
  complexityInt,
  makeSymbol,
  path,
  pickLayoutIndex,
} from './base';

type Paths = RunePath[];
type CircleDefs = NonNullable<RuneSymbol['circles']>;
type ConstellationNode = { x: number; y: number };

function constellationDotRadius(ctx: import('./base').GeneratorContext, salt: string): number {
  const { params, size } = ctx;
  const roll = pickLayoutIndex(ctx, 100, `const-r-${salt}`) / 100;
  if (roll < 0.35) return size * params.float(0.022, 0.04);
  if (roll < 0.75) return size * params.float(0.04, 0.065);
  return size * params.float(0.065, 0.1);
}

/** Constellation inspired — larger dots, orbits, and straight connecting lines */
export function generateConstellation(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: Paths = [];
  const circles: CircleDefs = [];
  const maxR = size * 0.42;
  const sw = ctx.settings.strokeWeight;
  const margin = size * 0.12;
  const spread = maxR * 0.9;
  const nodeCount = complexityInt(ctx, 2, 3, 3, 4);
  const nodes: ConstellationNode[] = [];

  for (let n = 0; n < nodeCount; n++) {
    const angle = params.float(0, Math.PI * 2);
    const dist = spread * params.float(0.25, 0.95);
    const nx = cx + dist * Math.cos(angle);
    const ny = cy + dist * Math.sin(angle);
    const px = Math.max(margin, Math.min(size - margin, nx));
    const py = Math.max(margin, Math.min(size - margin, ny));

    const clusterSize = params.bool(0.45) ? (params.bool(0.28) ? 3 : 2) : 1;
    const clusterAngle = params.float(0, Math.PI * 2);
    const clusterSpacing = size * params.float(0.04, 0.075);
    const clusterDots: { x: number; y: number; r: number }[] = [];

    for (let c = 0; c < clusterSize; c++) {
      const t = clusterSize === 1 ? 0 : c - (clusterSize - 1) / 2;
      const dx = px + Math.cos(clusterAngle) * clusterSpacing * t;
      const dy = py + Math.sin(clusterAngle) * clusterSpacing * t;
      const dr = constellationDotRadius(ctx, `${n}-${c}`);
      clusterDots.push({ x: dx, y: dy, r: dr });
      circles.push({ cx: dx, cy: dy, r: dr, fill: '#1a1a2e', stroke: 'none' });
    }

    if (clusterSize > 1) {
      for (let c = 0; c < clusterDots.length - 1; c++) {
        paths.push(
          path(
            `M ${clusterDots[c].x} ${clusterDots[c].y} L ${clusterDots[c + 1].x} ${clusterDots[c + 1].y}`,
            ctx,
            { strokeWidth: sw * 0.3 }
          )
        );
      }
    }

    const anchor = clusterDots[0];
    if (params.bool(0.45)) {
      const rings = params.bool(0.35) ? 2 : 1;
      for (let i = 0; i < rings; i++) {
        const orbitR = anchor.r * params.float(1.8 + i * 0.7, 2.3 + i * 0.9);
        circles.push({
          cx: anchor.x,
          cy: anchor.y,
          r: orbitR,
          stroke: '#1a1a2e',
          fill: 'none',
          strokeWidth: sw * (0.32 - i * 0.04),
        });
      }
    }

    nodes.push({ x: px, y: py });
  }

  const orderMode = pickLayoutIndex(ctx, 3, 'const-order');
  let ordered: number[];
  if (orderMode === 0) {
    ordered = [...Array(nodeCount).keys()].sort(
      (a, b) =>
        Math.atan2(nodes[a].y - cy, nodes[a].x - cx) - Math.atan2(nodes[b].y - cy, nodes[b].x - cx)
    );
  } else if (orderMode === 1) {
    ordered = [...Array(nodeCount).keys()].sort((a, b) => nodes[a].x - nodes[b].x);
  } else {
    ordered = [];
    const pool = [...Array(nodeCount).keys()];
    while (pool.length > 0) {
      const idx = pickLayoutIndex(ctx, pool.length, `const-walk-${ordered.length}`);
      ordered.push(pool.splice(idx, 1)[0]);
    }
  }

  const backboneLen = complexityInt(ctx, 2, 2, Math.min(nodeCount, 3), Math.min(nodeCount, 4));
  const backbone = ordered.slice(0, backboneLen);

  for (let i = 0; i < backbone.length - 1; i++) {
    const a = nodes[backbone[i]];
    const b = nodes[backbone[i + 1]];
    paths.push(path(`M ${a.x} ${a.y} L ${b.x} ${b.y}`, ctx, { strokeWidth: sw * 0.5 }));
  }

  const branches = complexityInt(ctx, 0, 0, 0, 1);
  for (let b = 0; b < branches; b++) {
    const from = pickLayoutIndex(ctx, nodeCount, `branch-from-${b}`);
    let to = pickLayoutIndex(ctx, nodeCount, `branch-to-${b}`);
    if (to === from) to = (from + 1) % nodeCount;
    const a = nodes[from];
    const c = nodes[to];
    paths.push(path(`M ${a.x} ${a.y} L ${c.x} ${c.y}`, ctx, { strokeWidth: sw * 0.36 }));
  }

  return makeSymbol(paths, circles, size);
}

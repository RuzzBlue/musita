import type { GenerationSettings, RunePath, RuneSymbol } from '../../types';
import { centerX, centerY, createContext, complexityInt, makeSymbol, path } from './base';

/** Chinese/Asian inspired — complex multi-component characters in a grid */
export function generateAsian(
  seed: string,
  settings: GenerationSettings,
  segment = ''
): RuneSymbol {
  const ctx = createContext(seed, settings, segment);
  const { params, size } = ctx;
  const cx = centerX(size);
  const cy = centerY(size);
  const paths: RunePath[] = [];
  const margin = size * 0.1;
  const w = size - margin * 2;
  const h = size - margin * 2;
  const sw = ctx.settings.strokeWeight;

  if (params.bool(0.7)) {
    paths.push(path(`M ${cx} ${margin} L ${cx} ${size - margin}`, ctx, { strokeWidth: sw * 0.3, stroke: '#ccc' }));
    paths.push(path(`M ${margin} ${cy} L ${size - margin} ${cy}`, ctx, { strokeWidth: sw * 0.3, stroke: '#ccc' }));
  }

  const borderInset = size * 0.08;
  paths.push(path(
    `M ${borderInset} ${borderInset} L ${size - borderInset} ${borderInset} L ${size - borderInset} ${size - borderInset} L ${borderInset} ${size - borderInset} Z`,
    ctx, { strokeWidth: sw * 0.6 }
  ));

  const quadrants = [
    { ox: margin, oy: margin, qw: w / 2 - 4, qh: h / 2 - 4 },
    { ox: cx + 4, oy: margin, qw: w / 2 - 4, qh: h / 2 - 4 },
    { ox: margin, oy: cy + 4, qw: w / 2 - 4, qh: h / 2 - 4 },
    { ox: cx + 4, oy: cy + 4, qw: w / 2 - 4, qh: h / 2 - 4 },
  ];

  const activeQuads = complexityInt(ctx, 1, 2, 3, 4);
  const usedQuads = quadrants.sort(() => params.next() - 0.5).slice(0, activeQuads);

  for (const quad of usedQuads) {
    const qcx = quad.ox + quad.qw / 2;
    const qcy = quad.oy + quad.qh / 2;
    const comp = params.int(0, 5);

    if (comp === 0) {
      for (let i = 0; i < 3; i++) {
        const dx = quad.ox + quad.qw * 0.2 + i * quad.qw * 0.15;
        paths.push(path(`M ${dx} ${quad.oy + quad.qh * 0.2} Q ${dx - 3} ${qcy} ${dx} ${quad.oy + quad.qh * 0.8}`, ctx, { strokeWidth: sw }));
      }
    } else if (comp === 1) {
      paths.push(path(`M ${qcx - quad.qw * 0.15} ${quad.oy + quad.qh * 0.1} L ${qcx - quad.qw * 0.1} ${quad.oy + quad.qh * 0.9}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${qcx - quad.qw * 0.1} ${qcy} L ${qcx + quad.qw * 0.25} ${quad.oy + quad.qh * 0.85}`, ctx, { strokeWidth: sw }));
    } else if (comp === 2) {
      const inset = 4;
      paths.push(path(
        `M ${quad.ox + inset} ${quad.oy + inset} L ${quad.ox + quad.qw - inset} ${quad.oy + inset} L ${quad.ox + quad.qw - inset} ${quad.oy + quad.qh - inset} L ${quad.ox + inset} ${quad.oy + quad.qh - inset} Z`,
        ctx, { strokeWidth: sw * 0.8 }
      ));
      paths.push(path(`M ${qcx - quad.qw * 0.2} ${qcy} L ${qcx + quad.qw * 0.2} ${qcy}`, ctx, { strokeWidth: sw }));
    } else if (comp === 3) {
      paths.push(path(`M ${quad.ox + quad.qw * 0.15} ${qcy} L ${quad.ox + quad.qw * 0.85} ${qcy}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${qcx} ${quad.oy + quad.qh * 0.15} L ${qcx} ${quad.oy + quad.qh * 0.7}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${qcx} ${quad.oy + quad.qh * 0.7} L ${qcx + quad.qw * 0.2} ${quad.oy + quad.qh * 0.85}`, ctx, { strokeWidth: sw }));
    } else if (comp === 4) {
      paths.push(path(`M ${qcx} ${quad.oy + quad.qh * 0.2} L ${quad.ox + quad.qw * 0.15} ${quad.oy + quad.qh * 0.8}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${qcx} ${quad.oy + quad.qh * 0.2} L ${quad.ox + quad.qw * 0.85} ${quad.oy + quad.qh * 0.8}`, ctx, { strokeWidth: sw }));
      paths.push(path(`M ${quad.ox + quad.qw * 0.3} ${qcy} L ${quad.ox + quad.qw * 0.7} ${qcy}`, ctx, { strokeWidth: sw }));
    } else {
      paths.push(path(`M ${qcx - 2} ${quad.oy + quad.qh * 0.25} L ${qcx + 2} ${quad.oy + quad.qh * 0.25}`, ctx, { strokeWidth: sw * 2 }));
      paths.push(path(`M ${quad.ox + quad.qw * 0.2} ${quad.oy + quad.qh * 0.4} L ${quad.ox + quad.qw * 0.8} ${quad.oy + quad.qh * 0.8}`, ctx, { strokeWidth: sw * 1.2 }));
    }
  }

  return makeSymbol(paths, [], size);
}

import getStroke from 'perfect-freehand';
import type { RunePath, RuneSymbol, StrokeStyle } from '../types';

export interface RenderSymbolOptions {
  strokeStyle?: StrokeStyle;
  /** Degrees — direction light comes FROM (0 = right, 90 = down, 315 = upper-left). */
  bevelLightAngle?: number;
  /** false = carved into surface, true = raised above surface */
  bevelRaised?: boolean;
}

function average(a: number, b: number): number {
  return (a + b) / 2;
}

export function getSvgPathFromStroke(points: number[][], closed = true): string {
  const len = points.length;
  if (len < 4) return '';

  let a = points[0];
  let b = points[1];
  const c = points[2];

  let result = `M${a[0].toFixed(2)},${a[1].toFixed(2)} Q${b[0].toFixed(2)},${b[1].toFixed(2)} ${average(b[0], c[0]).toFixed(2)},${average(b[1], c[1]).toFixed(2)} T`;

  for (let i = 2, max = len - 1; i < max; i++) {
    a = points[i];
    b = points[i + 1];
    result += `${average(a[0], b[0]).toFixed(2)},${average(a[1], b[1]).toFixed(2)} `;
  }

  if (closed) result += 'Z';
  return result;
}

/** Mild taper — keeps brush close to nominal stroke width */
function brushPressure(t: number): number {
  const startTaper = 0.1;
  const endTaper = 0.14;
  if (t < startTaper) return 0.55 + (t / startTaper) * 0.45;
  if (t > 1 - endTaper) return 0.55 + ((1 - t) / endTaper) * 0.45;
  return 0.92 + 0.08 * Math.sin(t * Math.PI * 2);
}

function samplePathPoints(d: string, step = 2): [number, number, number][] {
  if (typeof document === 'undefined') return [];

  const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  pathEl.setAttribute('d', d);

  let total: number;
  try {
    total = pathEl.getTotalLength();
  } catch {
    return [];
  }
  if (!Number.isFinite(total) || total <= 0) return [];

  const count = Math.max(2, Math.ceil(total / step));
  const points: [number, number, number][] = [];

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const pt = pathEl.getPointAtLength(t * total);
    points.push([pt.x, pt.y, brushPressure(t)]);
  }

  return points;
}

/** perfect-freehand `size` ≈ stroke diameter — keep near 1:1 with SVG stroke-width */
function getBrushOptions(strokeWidth: number) {
  const taper = Math.max(2, strokeWidth * 1.2);
  return {
    size: strokeWidth * 1.05,
    thinning: 0.42,
    smoothing: 0.5,
    streamline: 0.38,
    simulatePressure: false,
    easing: (p: number) => p,
    start: { taper, cap: true as const },
    end: { taper: taper * 1.1, cap: true as const },
  };
}

function pathToBrushSvg(d: string, strokeWidth: number, color: string): string {
  const step = Math.max(1.5, strokeWidth * 0.5);
  const points = samplePathPoints(d, step);
  if (points.length < 2) return '';

  const outline = getStroke(points, getBrushOptions(strokeWidth));
  const pathData = getSvgPathFromStroke(outline);
  if (!pathData) return '';

  return `<path d="${pathData}" fill="${color}" stroke="none"/>`;
}

function circleToBrushSvg(
  cx: number,
  cy: number,
  r: number,
  strokeWidth: number,
  color: string,
  filled: boolean
): string {
  const brushSize = filled ? Math.max(strokeWidth, r * 1.6) : strokeWidth;
  const points: [number, number, number][] = [];
  const steps = 5;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    points.push([cx, cy - r * 0.4 + t * r * 0.8, brushPressure(t)]);
  }
  const outline = getStroke(points, {
    ...getBrushOptions(brushSize),
    start: { taper: 2, cap: true },
    end: { taper: 3, cap: true },
  });
  const pathData = getSvgPathFromStroke(outline);
  return pathData ? `<path d="${pathData}" fill="${color}" stroke="none"/>` : '';
}

function parseHex(hex: string): [number, number, number] | null {
  const m = hex.replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return null;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function adjustColor(hex: string, amount: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  if (amount > 0) {
    return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount);
  }
  const f = 1 + amount;
  return rgbToHex(r * f, g * f, b * f);
}

interface BevelConfig {
  lightAngleDeg: number;
  raised: boolean;
}

function lightVectors(angleDeg: number, depth: number) {
  const rad = (angleDeg * Math.PI) / 180;
  const fromX = Math.cos(rad);
  const fromY = Math.sin(rad);
  return {
    highlightX: -fromX * depth,
    highlightY: -fromY * depth,
    shadowX: fromX * depth,
    shadowY: fromY * depth,
  };
}

function renderDefaultPath(p: RunePath, strokeColor: string): string {
  const stroke = p.stroke ?? strokeColor;
  const fill = p.fill ?? 'none';
  const sw = p.strokeWidth ?? 2;
  const fillRule = p.fillRule ? ` fill-rule="${p.fillRule}"` : '';
  return `<path d="${p.d}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${fillRule} stroke-linecap="round" stroke-linejoin="round"/>`;
}

function renderBrushPath(p: RunePath, strokeColor: string): string {
  const color = p.stroke ?? p.fill ?? strokeColor;
  const sw = p.strokeWidth ?? 2;
  const filled = p.fill !== undefined && p.fill !== 'none';

  if (filled) {
    return pathToBrushSvg(p.d, sw, color) || renderDefaultPath(p, strokeColor);
  }

  return pathToBrushSvg(p.d, sw, color) || renderDefaultPath(p, strokeColor);
}

function renderBevelPath(p: RunePath, strokeColor: string, cfg: BevelConfig): string {
  const color = p.stroke ?? strokeColor;
  const fill = p.fill ?? 'none';
  const sw = p.strokeWidth ?? 2;
  const d = p.d;
  const depth = Math.max(2, sw * 0.55);
  const { highlightX, highlightY, shadowX, shadowY } = lightVectors(cfg.lightAngleDeg, depth);

  const shadowColor = adjustColor(color, -0.62);
  const deepShadow = adjustColor(color, -0.4);
  const highlightColor = adjustColor(color, 0.72);
  const bodyFill = fill === 'none' ? 'none' : color;

  const cap = 'stroke-linecap="round" stroke-linejoin="round"';
  const fillRule = p.fillRule ? ` fill-rule="${p.fillRule}"` : '';
  let out = '';

  if (cfg.raised) {
    out += `<path d="${d}" fill="none" stroke="${shadowColor}" stroke-width="${sw + 1.5}" ${cap} transform="translate(${shadowX.toFixed(2)},${shadowY.toFixed(2)})" opacity="0.85"/>`;
    out += `<path d="${d}" fill="${bodyFill}" stroke="${color}" stroke-width="${sw}"${fillRule} ${cap}/>`;
    out += `<path d="${d}" fill="none" stroke="${highlightColor}" stroke-width="${Math.max(0.7, sw * 0.5)}" ${cap} transform="translate(${highlightX.toFixed(2)},${highlightY.toFixed(2)})" opacity="0.95"/>`;
  } else {
    out += `<path d="${d}" fill="none" stroke="${shadowColor}" stroke-width="${sw + 2}" ${cap} transform="translate(${shadowX.toFixed(2)},${shadowY.toFixed(2)})" opacity="0.9"/>`;
    out += `<path d="${d}" fill="${bodyFill}" stroke="${color}" stroke-width="${sw}"${fillRule} ${cap}/>`;
    out += `<path d="${d}" fill="none" stroke="${highlightColor}" stroke-width="${Math.max(0.8, sw * 0.48)}" ${cap} transform="translate(${highlightX.toFixed(2)},${highlightY.toFixed(2)})" opacity="0.95"/>`;
    out += `<path d="${d}" fill="none" stroke="${deepShadow}" stroke-width="${Math.max(0.5, sw * 0.3)}" ${cap} transform="translate(${(shadowX * 1.35).toFixed(2)},${(shadowY * 1.35).toFixed(2)})" opacity="0.5"/>`;
  }

  return out;
}

function renderDefaultCircle(
  c: NonNullable<RuneSymbol['circles']>[number],
  strokeColor: string
): string {
  const fill = c.fill ?? 'none';
  const stroke = c.stroke ?? strokeColor;
  const sw = c.strokeWidth ?? 2;
  return `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
}

function renderBrushCircle(
  c: NonNullable<RuneSymbol['circles']>[number],
  strokeColor: string
): string {
  const color = c.fill && c.fill !== 'none' ? c.fill : c.stroke ?? strokeColor;
  const sw = c.strokeWidth ?? 2;
  const filled = c.fill !== undefined && c.fill !== 'none';
  return (
    circleToBrushSvg(c.cx, c.cy, c.r, sw, color, filled) ||
    renderDefaultCircle(c, strokeColor)
  );
}

function renderBevelCircle(
  c: NonNullable<RuneSymbol['circles']>[number],
  strokeColor: string,
  cfg: BevelConfig
): string {
  const fakePath: RunePath = {
    d: `M ${c.cx + c.r} ${c.cy} A ${c.r} ${c.r} 0 1 1 ${c.cx - c.r} ${c.cy} A ${c.r} ${c.r} 0 1 1 ${c.cx + c.r} ${c.cy}`,
    stroke: c.stroke ?? strokeColor,
    fill: c.fill ?? 'none',
    strokeWidth: c.strokeWidth ?? 2,
  };
  return renderBevelPath(fakePath, strokeColor, cfg);
}

function resolveOptions(
  strokeStyleOrOptions: StrokeStyle | RenderSymbolOptions
): Required<RenderSymbolOptions> {
  if (typeof strokeStyleOrOptions === 'string') {
    return {
      strokeStyle: strokeStyleOrOptions,
      bevelLightAngle: 315,
      bevelRaised: false,
    };
  }
  return {
    strokeStyle: strokeStyleOrOptions.strokeStyle ?? 'default',
    bevelLightAngle: strokeStyleOrOptions.bevelLightAngle ?? 315,
    bevelRaised: strokeStyleOrOptions.bevelRaised ?? false,
  };
}

export function renderSymbolToSvg(
  symbol: RuneSymbol,
  strokeColor = '#1a1a2e',
  strokeStyleOrOptions: StrokeStyle | RenderSymbolOptions = 'default'
): string {
  const { width, height, paths, circles } = symbol;
  const opts = resolveOptions(strokeStyleOrOptions);
  const { strokeStyle, bevelLightAngle, bevelRaised } = opts;
  const bevelCfg: BevelConfig = { lightAngleDeg: bevelLightAngle, raised: bevelRaised };

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;

  for (const c of circles ?? []) {
    if (strokeStyle === 'brush') svg += renderBrushCircle(c, strokeColor);
    else if (strokeStyle === 'rune') svg += renderBevelCircle(c, strokeColor, bevelCfg);
    else svg += renderDefaultCircle(c, strokeColor);
  }

  for (const p of paths) {
    if (strokeStyle === 'brush') svg += renderBrushPath(p, strokeColor);
    else if (strokeStyle === 'rune') svg += renderBevelPath(p, strokeColor, bevelCfg);
    else svg += renderDefaultPath(p, strokeColor);
  }

  svg += '</svg>';
  return svg;
}

export const STROKE_STYLE_LABELS: Record<StrokeStyle, { title: string; hint: string }> = {
  default: {
    title: 'Default',
    hint: 'Clean vector strokes (current look).',
  },
  brush: {
    title: 'Brush',
    hint: 'Ink brush with subtle taper — width follows stroke weight.',
  },
  rune: {
    title: 'Rune',
    hint: 'Beveled carve or raised relief — adjust light direction below.',
  },
};

/** Compass label for light angle */
export function bevelLightLabel(degrees: number): string {
  const d = ((degrees % 360) + 360) % 360;
  if (d >= 337.5 || d < 22.5) return 'from right';
  if (d < 67.5) return 'from lower-right';
  if (d < 112.5) return 'from below';
  if (d < 157.5) return 'from lower-left';
  if (d < 202.5) return 'from left';
  if (d < 247.5) return 'from upper-left';
  if (d < 292.5) return 'from above';
  return 'from upper-right';
}

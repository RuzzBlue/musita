import type { ExportOptions, RuneSymbol, StrokeStyle, TextMode } from '../types';
import { generateRune } from './generators';
import { deriveRandomSeed, deriveSubSeed } from './seed';
import {
  type RenderSymbolOptions,
  renderSymbolToSvg as renderStyledSymbolToSvg,
} from './strokeStyles';

export { STROKE_STYLE_LABELS, bevelLightLabel } from './strokeStyles';
export type { RenderSymbolOptions };

export function getTextSegments(text: string, mode: TextMode): string[] {
  switch (mode) {
    case 'character':
      if (text.length === 0) return [];
      return [...text];
    case 'word':
      if (!text.trim()) return [];
      return text.split(/\s+/).filter(Boolean);
    case 'phrase':
      if (!text.trim()) return [];
      return text.split('.').map((s) => s.trim()).filter(Boolean);
    default:
      return [...text];
  }
}

export function buildSeedsForInput(
  masterSeed: string,
  input: string,
  mode: TextMode
): string[] {
  const segments = getTextSegments(input, mode);
  return segments.map((seg) => deriveSubSeed(masterSeed, seg, 'text'));
}

export function buildRandomSeed(
  masterSeed: string,
  algorithmSalt: string,
  counter: number,
  ephemeralNonce = ''
): string {
  return deriveRandomSeed(masterSeed, algorithmSalt, counter, ephemeralNonce);
}

export function renderSymbolToSvg(
  symbol: RuneSymbol,
  strokeColor = '#1a1a2e',
  strokeStyleOrOptions: StrokeStyle | RenderSymbolOptions = 'default'
): string {
  return renderStyledSymbolToSvg(symbol, strokeColor, strokeStyleOrOptions);
}

export async function renderToCanvas(
  symbols: RuneSymbol[],
  options: Partial<ExportOptions> & {
    padding?: number;
    gap?: number;
    strokeColor?: string;
    strokeStyle?: StrokeStyle;
    bevelLightAngle?: number;
    bevelRaised?: boolean;
    scale?: number;
    columns?: number;
    cellSize?: number;
    drawGrid?: boolean;
    gridSubdivisions?: number;
  } = {}
): Promise<HTMLCanvasElement> {
  const {
    transparent = true,
    backgroundColor = '#ffffff',
    backgroundImage,
    padding = 20,
    gap = 12,
    strokeColor = '#1a1a2e',
    strokeStyle = 'default',
    bevelLightAngle = 315,
    bevelRaised = false,
    scale = 2,
    columns = 1,
    cellSize: cellSizeOpt,
    drawGrid = false,
    gridSubdivisions = 8,
  } = options;

  const symbolIntrinsicSize = symbols[0]?.width ?? 120;
  const cellSize = cellSizeOpt ?? symbolIntrinsicSize + gap;
  const colCount = Math.max(1, columns);
  const rowCount = Math.max(1, Math.ceil(symbols.length / colCount));
  const symbolDisplaySize = Math.max(32, cellSize - 12);

  const totalWidth = padding * 2 + colCount * cellSize;
  const totalHeight = padding * 2 + rowCount * cellSize;

  const canvas = document.createElement('canvas');
  canvas.width = totalWidth * scale;
  canvas.height = totalHeight * scale;
  const ctx = canvas.getContext('2d')!;

  ctx.scale(scale, scale);

  if (!transparent) {
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, totalWidth, totalHeight);
  }

  if (backgroundImage) {
    const img = await loadImage(backgroundImage);
    ctx.drawImage(img, 0, 0, totalWidth, totalHeight);
  }

  if (drawGrid) {
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.35)';
    ctx.lineWidth = 1;
    for (let c = 0; c <= colCount; c++) {
      const x = padding + c * cellSize;
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, padding + rowCount * cellSize);
      ctx.stroke();
    }
    for (let r = 0; r <= rowCount; r++) {
      const y = padding + r * cellSize;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(padding + colCount * cellSize, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(120, 113, 108, 0.12)';
    const subdivisions = Math.max(4, Math.min(15, gridSubdivisions));
    const step = cellSize / subdivisions;
    for (let x = padding; x <= padding + colCount * cellSize; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, padding + rowCount * cellSize);
      ctx.stroke();
    }
    for (let y = padding; y <= padding + rowCount * cellSize; y += step) {
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(padding + colCount * cellSize, y);
      ctx.stroke();
    }
  }

  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    const col = i % colCount;
    const row = Math.floor(i / colCount);
    const x = padding + col * cellSize + (cellSize - symbolDisplaySize) / 2;
    const y = padding + row * cellSize + (cellSize - symbolDisplaySize) / 2;

    const svgStr = renderSymbolToSvg(symbol, strokeColor, {
      strokeStyle,
      bevelLightAngle,
      bevelRaised,
    });
    const img = await svgToImage(svgStr, symbolDisplaySize, symbolDisplaySize);
    ctx.drawImage(img, x, y, symbolDisplaySize, symbolDisplaySize);
  }

  return canvas;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function svgToImage(svgStr: string, width: number, height: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svgStr], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load SVG'));
    };
    img.width = width;
    img.height = height;
    img.src = url;
  });
}

export async function downloadCanvas(
  canvas: HTMLCanvasElement,
  filename: string,
  transparent: boolean
): Promise<void> {
  const mimeType = transparent ? 'image/png' : 'image/png';
  const dataUrl = canvas.toDataURL(mimeType);
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}

export function generateSymbolsFromInput(
  masterSeed: string,
  input: string,
  mode: TextMode,
  settings: import('../types').GenerationSettings
): RuneSymbol[] {
  const segments = getTextSegments(input, mode);
  return segments.map((seg) =>
    generateRune(deriveSubSeed(masterSeed, seg, 'text'), settings, seg)
  );
}

export function generateRandomSymbol(
  masterSeed: string,
  algorithmSalt: string,
  counter: number,
  settings: import('../types').GenerationSettings,
  ephemeralNonce = ''
): RuneSymbol {
  const seed = buildRandomSeed(masterSeed, algorithmSalt, counter, ephemeralNonce);
  return generateRune(seed, settings);
}

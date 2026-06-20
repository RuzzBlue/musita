import { useEffect, useRef, useState } from 'react';
import type { RuneSymbol } from '../types';
import { renderSymbolToSvg } from '../lib/renderer';

interface RuneCanvasProps {
  symbols: RuneSymbol[];
  cellSize: number;
  gridSubdivisions?: number;
  showGrid?: boolean;
  strokeColor?: string;
  strokeStyle?: import('../types').StrokeStyle;
  bevelLightAngle?: number;
  bevelRaised?: boolean;
  backgroundColor?: string;
  backgroundImage?: string | null;
  transparent?: boolean;
  className?: string;
  onContainerWidth?: (width: number) => void;
}

export function RuneCanvas({
  symbols,
  cellSize,
  gridSubdivisions = 8,
  showGrid = false,
  strokeColor = '#1a1a2e',
  strokeStyle = 'default',
  bevelLightAngle = 315,
  bevelRaised = false,
  backgroundColor = '#FAFAFA',
  backgroundImage,
  transparent = false,
  className = '',
  onContainerWidth,
}: RuneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const w = el.clientWidth;
      setContainerWidth(w);
      onContainerWidth?.(w);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [onContainerWidth]);

  const effectiveCellSize =
    containerWidth > 0
      ? Math.min(Math.max(cellSize, 48), containerWidth)
      : Math.max(cellSize, 48);

  const colCount = Math.max(1, Math.floor(containerWidth / effectiveCellSize) || 1);
  const symbolDisplaySize = Math.max(32, effectiveCellSize - 12);

  const rows: RuneSymbol[][] = [];
  for (let i = 0; i < symbols.length; i += colCount) {
    rows.push(symbols.slice(i, i + colCount));
  }

  const checkerboard =
    transparent && !backgroundImage
      ? {
          backgroundImage:
            'linear-gradient(45deg, #e0e0e0 25%, transparent 25%), linear-gradient(-45deg, #e0e0e0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e0e0e0 75%), linear-gradient(-45deg, transparent 75%, #e0e0e0 75%)',
          backgroundSize: '16px 16px',
          backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
        }
      : {};

  const subdivisions = Math.max(4, Math.min(15, gridSubdivisions));
  const innerGridStep = effectiveCellSize / subdivisions;

  const innerGridStyle = showGrid
    ? {
        backgroundImage: [
          'linear-gradient(to right, rgba(120,113,108,0.22) 1px, transparent 1px)',
          'linear-gradient(to bottom, rgba(120,113,108,0.22) 1px, transparent 1px)',
        ].join(','),
        backgroundSize: `${innerGridStep}px ${innerGridStep}px`,
      }
    : {};

  return (
    <div
      ref={containerRef}
      className={`relative overflow-y-auto overflow-x-hidden rounded-xl ${className}`}
      style={{
        minHeight: Math.min(effectiveCellSize * 1.5 + 16, 420),
        maxHeight: 420,
        backgroundColor: transparent ? 'transparent' : backgroundColor,
        backgroundImage: backgroundImage ? `url(${backgroundImage})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        ...checkerboard,
      }}
    >
      <div className="flex flex-col items-center p-2 w-full box-border">
        {rows.map((rowSymbols, rowIdx) => (
          <div
            key={rowIdx}
            className="flex justify-center"
            style={{ width: '100%' }}
          >
            {rowSymbols.map((symbol, colIdx) => {
              const i = rowIdx * colCount + colIdx;
              const row = rowIdx + 1;
              const col = colIdx + 1;

              return (
                <div
                  key={i}
                  className="relative flex items-center justify-center flex-shrink-0"
                  style={{
                    width: effectiveCellSize,
                    height: effectiveCellSize,
                    border: showGrid ? '1px solid rgba(120,113,108,0.35)' : '1px solid transparent',
                    boxSizing: 'border-box',
                  }}
                >
                  {showGrid && (
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={innerGridStyle}
                    />
                  )}
                  <div
                    className="relative z-[1]"
                    dangerouslySetInnerHTML={{
                      __html: renderSymbolToSvg(symbol, strokeColor, {
                        strokeStyle,
                        bevelLightAngle,
                        bevelRaised,
                      }).replace(
                        '<svg',
                        `<svg style="width:${symbolDisplaySize}px;height:${symbolDisplaySize}px;display:block"`
                      ),
                    }}
                  />
                  {showGrid && (
                    <span
                      className="absolute bottom-0.5 right-1 z-[2] text-[9px] leading-none font-mono text-stone-500/80 pointer-events-none"
                      title={`Row ${row}, Column ${col}`}
                    >
                      {row},{col}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Columns per row for a given container width and cell size */
export function computeGridColumns(containerWidth: number, cellSize: number): number {
  const effective = Math.min(Math.max(cellSize, 48), containerWidth);
  return Math.max(1, Math.floor(containerWidth / effective) || 1);
}

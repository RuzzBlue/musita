import {
  DEFAULT_SETTINGS,
  MAX_RANDOM_HISTORY_SIZE,
  SYMBOL_TYPE_ORDER,
  type GenerationSettings,
  type RandomMode,
  type StrokeStyle,
  type SymbolType,
} from '../types';

const VALID_SYMBOL_TYPES = new Set<string>(SYMBOL_TYPE_ORDER);

function isSymbolType(value: unknown): value is SymbolType {
  return typeof value === 'string' && VALID_SYMBOL_TYPES.has(value);
}

export function clampGridSubdivisions(n: number): number {
  return Math.max(4, Math.min(15, Math.round(n)));
}

export function clampRandomHistorySize(n: number): number {
  return Math.max(1, Math.min(MAX_RANDOM_HISTORY_SIZE, Math.round(n)));
}

/** Merge partial settings with app defaults and clamp numeric fields. */
export function coalesceGenerationSettings(
  partial: Partial<GenerationSettings> = {}
): GenerationSettings {
  const strokeStyle: StrokeStyle =
    partial.strokeStyle === 'brush' || partial.strokeStyle === 'rune'
      ? partial.strokeStyle
      : DEFAULT_SETTINGS.strokeStyle;

  const randomMode: RandomMode =
    partial.randomMode === 'shuffle' ? 'shuffle' : DEFAULT_SETTINGS.randomMode;

  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    symbolType: isSymbolType(partial.symbolType)
      ? partial.symbolType
      : DEFAULT_SETTINGS.symbolType,
    randomMode,
    strokeStyle,
    gridSubdivisions: clampGridSubdivisions(
      partial.gridSubdivisions ?? DEFAULT_SETTINGS.gridSubdivisions
    ),
    bevelLightAngle:
      typeof partial.bevelLightAngle === 'number'
        ? ((partial.bevelLightAngle % 360) + 360) % 360
        : DEFAULT_SETTINGS.bevelLightAngle,
    bevelRaised: partial.bevelRaised ?? DEFAULT_SETTINGS.bevelRaised,
    randomHistorySize: clampRandomHistorySize(
      partial.randomHistorySize ?? DEFAULT_SETTINGS.randomHistorySize
    ),
  };
}

import { useApp } from '../context/AppContext';
import {
  RANDOM_MODE_LABELS,
  RANDOM_MODE_ORDER,
  SYMBOL_TYPE_LABELS,
  SYMBOL_TYPE_ORDER,
  type StrokeStyle,
  type SymbolType,
} from '../types';
import { STROKE_STYLE_LABELS, bevelLightLabel } from '../lib/renderer';
import { clampRandomHistorySize } from '../lib/seed';
import { MAX_RANDOM_HISTORY_SIZE } from '../types';

const STROKE_STYLE_ORDER: StrokeStyle[] = ['default', 'brush', 'rune'];

export function GenerationTab() {
  const { seed, updateSettings, generationPrefsMode, setGenerationPrefsMode } = useApp();
  const { settings } = seed;

  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-stone-200">Gen Mode</h3>
        <p className="text-xs text-stone-500">
          Choose the visual style algorithm used to generate runes.
        </p>
        <select
          value={settings.symbolType}
          onChange={(e) => updateSettings({ symbolType: e.target.value as SymbolType })}
          className="w-full px-4 py-3 rounded-xl bg-stone-800/60 border border-stone-700 text-stone-200 text-sm focus:outline-none focus:border-amber-500/50 appearance-none cursor-pointer"
        >
          {SYMBOL_TYPE_ORDER.map((type) => (
            <option key={type} value={type}>
              {SYMBOL_TYPE_LABELS[type]}
            </option>
          ))}
        </select>

        {settings.symbolType === 'random' && (
          <div className="mt-3 pt-3 border-t border-stone-700/60 space-y-2">
            <p className="text-xs text-stone-500">Random generation style</p>
            <div className="flex flex-col gap-2">
              {RANDOM_MODE_ORDER.map((mode) => {
                const { title, hint } = RANDOM_MODE_LABELS[mode];
                const selected = settings.randomMode === mode;
                return (
                  <label
                    key={mode}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition ${
                      selected
                        ? 'border-amber-500/50 bg-amber-500/10'
                        : 'border-stone-700/60 bg-stone-900/30 hover:border-stone-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="randomMode"
                      value={mode}
                      checked={selected}
                      onChange={() => updateSettings({ randomMode: mode })}
                      className="mt-0.5 accent-amber-500"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm text-stone-200">{title}</span>
                      <span className="text-xs text-stone-500">{hint}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-xl bg-stone-800/40 border border-stone-700/60 p-4">
        <h3 className="text-sm font-semibold text-stone-200">Stroke Appearance</h3>
        <p className="text-xs text-stone-500">
          How symbols are drawn in preview and export. Does not change the underlying design.
        </p>
        <div className="flex flex-col gap-2">
          {STROKE_STYLE_ORDER.map((style) => {
            const { title, hint } = STROKE_STYLE_LABELS[style];
            const selected = settings.strokeStyle === style;
            return (
              <label
                key={style}
                className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition ${
                  selected
                    ? 'border-amber-500/50 bg-amber-500/10'
                    : 'border-stone-700/60 bg-stone-900/30 hover:border-stone-600'
                }`}
              >
                <input
                  type="radio"
                  name="strokeStyle"
                  value={style}
                  checked={selected}
                  onChange={() => updateSettings({ strokeStyle: style })}
                  className="mt-0.5 accent-amber-500"
                />
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm text-stone-200">{title}</span>
                  <span className="text-xs text-stone-500">{hint}</span>
                </span>
              </label>
            );
          })}
        </div>

        {settings.strokeStyle === 'rune' && (
          <div className="mt-3 pt-3 border-t border-stone-700/60 space-y-3">
            <div className="space-y-2">
              <label className="flex justify-between text-xs text-stone-400">
                <span>Light direction</span>
                <span className="text-amber-400">
                  {Math.round(settings.bevelLightAngle)}° — {bevelLightLabel(settings.bevelLightAngle)}
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={359}
                step={1}
                value={settings.bevelLightAngle}
                onChange={(e) => updateSettings({ bevelLightAngle: parseInt(e.target.value) })}
                className="w-full accent-amber-500"
              />
              <p className="text-xs text-stone-600">
                Shadow and highlight follow this angle. Try 315° (upper-left) for classic carved stone.
              </p>
            </div>
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.bevelRaised}
                onChange={(e) => updateSettings({ bevelRaised: e.target.checked })}
                className="w-4 h-4 rounded accent-amber-500"
              />
              <span className="text-sm text-stone-300">
                Raised (embossed) — off = carved into stone
              </span>
            </label>
          </div>
        )}
      </div>

      <div className="space-y-4 rounded-xl bg-stone-800/40 border border-stone-700/60 p-4">
        <h3 className="text-sm font-semibold text-stone-200">Generation Options</h3>

        <div className="space-y-2">
          <label className="flex justify-between text-xs text-stone-400">
            <span>Stroke Weight</span>
            <span className="text-amber-400">{settings.strokeWeight.toFixed(1)}</span>
          </label>
          <input
            type="range"
            min={1}
            max={6}
            step={0.5}
            value={settings.strokeWeight}
            onChange={(e) => updateSettings({ strokeWeight: parseFloat(e.target.value) })}
            className="w-full accent-amber-500"
          />
        </div>

        <div className="space-y-2">
          <label className="flex justify-between text-xs text-stone-400">
            <span>Complexity</span>
            <span className="text-amber-400">{settings.complexity}</span>
          </label>
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={settings.complexity}
            onChange={(e) => updateSettings({ complexity: parseInt(e.target.value) })}
            className="w-full accent-amber-500"
          />
          <p className="text-xs text-stone-600">
            More strokes, arcs, and detail per symbol. Low = sparse, high = dense.
          </p>
        </div>

        <div className="space-y-2">
          <label className="flex justify-between text-xs text-stone-400">
            <span>Align grid detail</span>
            <span className="text-amber-400">{settings.gridSubdivisions}×{settings.gridSubdivisions}</span>
          </label>
          <input
            type="range"
            min={4}
            max={15}
            step={1}
            value={settings.gridSubdivisions}
            onChange={(e) => updateSettings({ gridSubdivisions: parseInt(e.target.value) })}
            className="w-full accent-amber-500"
          />
          <p className="text-xs text-stone-600">
            Subdivisions per cell when Show grid is on — more detail for copying alignment.
          </p>
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={settings.symmetry}
            onChange={(e) => updateSettings({ symmetry: e.target.checked })}
            className="w-4 h-4 rounded accent-amber-500"
          />
          <span className="text-sm text-stone-300">Prefer Symmetry</span>
        </label>

        <div className="space-y-2 pt-2 border-t border-stone-700/60">
          <label className="flex justify-between text-xs text-stone-400">
            <span>Random history steps</span>
            <span className="text-amber-400">{settings.randomHistorySize}</span>
          </label>
          <input
            type="number"
            min={1}
            max={MAX_RANDOM_HISTORY_SIZE}
            step={1}
            value={settings.randomHistorySize}
            onChange={(e) =>
              updateSettings({
                randomHistorySize: clampRandomHistorySize(
                  parseInt(e.target.value, 10) || 10
                ),
              })
            }
            className="w-full px-3 py-2 rounded-lg bg-stone-900/50 border border-stone-700 text-stone-200 text-sm focus:outline-none focus:border-amber-500/50"
          />
          <p className="text-xs text-stone-600">
            Steps kept for ‹ › on the Preview tab (default 10, max {MAX_RANDOM_HISTORY_SIZE}).
            Each step stores only a seed key — not a rendered image — so even {MAX_RANDOM_HISTORY_SIZE} uses negligible memory.
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-stone-800/40 border border-stone-700/60 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-stone-200">Properties on reload</h3>
        <p className="text-xs text-stone-500">
          Default resets Gen Mode, stroke appearance, and generation options every reload.
          Lock autosaves your current choices to this browser.
        </p>
        <div className="flex rounded-xl bg-stone-900/50 border border-stone-700 p-1 gap-1">
          <button
            type="button"
            onClick={() => setGenerationPrefsMode('default')}
            className={`flex-1 py-2.5 px-3 rounded-lg text-sm font-medium transition ${
              generationPrefsMode === 'default'
                ? 'bg-stone-700 text-stone-100 shadow-sm'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Default
          </button>
          <button
            type="button"
            onClick={() => setGenerationPrefsMode('locked')}
            className={`flex-1 py-2.5 px-3 rounded-lg text-sm font-medium transition ${
              generationPrefsMode === 'locked'
                ? 'bg-amber-600/90 text-white shadow-sm'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            Lock properties
          </button>
        </div>
      </div>
    </div>
  );
}

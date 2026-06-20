import { useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { computeGridColumns, RuneCanvas } from './RuneCanvas';
import { downloadCanvas, renderToCanvas } from '../lib/renderer';
import { isSpeechAvailable, startSpeechRecognition, type SpeechStopFn } from '../lib/speechRecognition';
export function PreviewTab() {
  const {
    symbols,
    seed,
    textInput,
    setTextInput,
    textMode,
    setTextMode,
    generateRandom,
    goBackRandom,
    goForwardRandom,
    canGoBackRandom,
    canGoForwardRandom,
    strokeColor,
    setStrokeColor,
    exportBgColor,
    setExportBgColor,
    exportBgImage,
    setExportBgImage,
    isRecording,
    setIsRecording,
    setVoiceText,
    voiceText,
    showPreviewGrid,
    setShowPreviewGrid,
    gridCellSize,
    setGridCellSize,
  } = useApp();

  const [downloadFormat, setDownloadFormat] = useState<'transparent' | 'color' | 'image'>('color');
  const [previewWidth, setPreviewWidth] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const stopSpeechRef = useRef<SpeechStopFn | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const maxCellSize = previewWidth > 0 ? previewWidth : 600;
  const effectiveCellSize = Math.min(Math.max(gridCellSize, 48), maxCellSize);
  const exportColumns = computeGridColumns(maxCellSize, effectiveCellSize);

  const clampCellSize = (n: number) =>
    Math.min(maxCellSize > 48 ? maxCellSize : 600, Math.max(48, n));

  const sliderMax = maxCellSize > 48 ? maxCellSize : 600;

  const handleDownload = async () => {
    const canvas = await renderToCanvas(symbols, {
      transparent: downloadFormat === 'transparent',
      backgroundColor: exportBgColor,
      backgroundImage: downloadFormat === 'image' ? exportBgImage ?? undefined : undefined,
      strokeColor,
      strokeStyle: seed.settings.strokeStyle,
      bevelLightAngle: seed.settings.bevelLightAngle,
      bevelRaised: seed.settings.bevelRaised,
      scale: 3,
      columns: exportColumns,
      cellSize: effectiveCellSize,
      drawGrid: showPreviewGrid,
      gridSubdivisions: seed.settings.gridSubdivisions,
    });
    const suffix = downloadFormat === 'transparent' ? 'transparent' : 'export';
    await downloadCanvas(canvas, `musita-runes-${suffix}.png`, downloadFormat === 'transparent');
  };

  const startRecording = async () => {
    setRecordingError(null);

    const available = await isSpeechAvailable();
    if (!available) {
      setRecordingError(
        'Speech recognition is not available here. Build and run the Musita Android app to use Record on phone.'
      );
      return;
    }

    try {
      stopSpeechRef.current = await startSpeechRecognition({
        onTranscript: (text) => setVoiceText(text),
        onError: (message) => setRecordingError(message),
        onEnd: () => setIsRecording(false),
      });
      setIsRecording(true);
    } catch {
      setIsRecording(false);
    }
  };

  const stopRecording = async () => {
    const stop = stopSpeechRef.current;
    stopSpeechRef.current = null;
    if (stop) await stop();
    setIsRecording(false);
  };
  const handleBgImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setExportBgImage(url);
      setDownloadFormat('image');
    }
  };

  return (
    <div className="flex flex-col gap-5 p-4">
      {/* Export controls */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs text-stone-500 uppercase tracking-wider">Preview</span>
        <button
          type="button"
          onClick={() => setDownloadFormat('transparent')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            downloadFormat === 'transparent'
              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
              : 'bg-stone-800 text-stone-400 border border-stone-700'
          }`}
        >
          Transparent PNG
        </button>
        <button
          type="button"
          onClick={() => setDownloadFormat('color')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            downloadFormat === 'color'
              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
              : 'bg-stone-800 text-stone-400 border border-stone-700'
          }`}
        >
          Custom Color
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
            downloadFormat === 'image'
              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
              : 'bg-stone-800 text-stone-400 border border-stone-700'
          }`}
        >
          Custom Background
        </button>
        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleBgImageUpload} />

        {downloadFormat === 'color' && (
          <input
            type="color"
            value={exportBgColor}
            onChange={(e) => setExportBgColor(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer border-0"
            title="Background color"
          />
        )}

        <label className="flex items-center gap-2 text-xs text-stone-400">
          Stroke
          <input
            type="color"
            value={strokeColor}
            onChange={(e) => setStrokeColor(e.target.value)}
            className="w-7 h-7 rounded cursor-pointer border-0"
          />
        </label>

        <div className="flex items-center gap-2 text-xs text-stone-400 min-w-[140px]">
          <span className="shrink-0">Grid</span>
          <input
            type="range"
            min={48}
            max={sliderMax}
            step={4}
            value={effectiveCellSize}
            onChange={(e) => setGridCellSize(clampCellSize(parseInt(e.target.value, 10)))}
            className="flex-1 min-w-[60px] max-w-[100px] accent-amber-500"
            title="Cell size"
          />
          <input
            type="number"
            min={48}
            max={sliderMax}
            step={4}
            value={gridCellSize}
            onChange={(e) => {
              const n = parseInt(e.target.value, 10);
              if (!Number.isNaN(n)) setGridCellSize(clampCellSize(n));
            }}
            className="w-12 px-1.5 py-1 rounded-md bg-stone-800 border border-stone-700 text-stone-200 text-xs text-center focus:outline-none focus:border-amber-500/50"
            title="Cell size in pixels (max = preview width)"
          />
          <span className="shrink-0">px</span>
        </div>

        <label className="flex items-center gap-2 text-xs text-stone-400 cursor-pointer">
          <input
            type="checkbox"
            checked={showPreviewGrid}
            onChange={(e) => setShowPreviewGrid(e.target.checked)}
            className="w-3.5 h-3.5 rounded accent-amber-500"
          />
          Show grid
        </label>

        <button
          type="button"
          onClick={handleDownload}
          className="ml-auto px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold transition"
        >
          Download Image
        </button>
      </div>

      {/* Preview window */}
      <RuneCanvas
        symbols={symbols}
        cellSize={gridCellSize}
        gridSubdivisions={seed.settings.gridSubdivisions}
        showGrid={showPreviewGrid}
        strokeColor={strokeColor}
        strokeStyle={seed.settings.strokeStyle}
        bevelLightAngle={seed.settings.bevelLightAngle}
        bevelRaised={seed.settings.bevelRaised}
        backgroundColor={exportBgColor}
        backgroundImage={downloadFormat === 'image' ? exportBgImage : null}
        transparent={downloadFormat === 'transparent'}
        onContainerWidth={setPreviewWidth}
        className="border border-stone-700/60 bg-stone-900/40 w-full"
      />

      {/* Random + Voice row */}
      <div className="flex gap-3 items-stretch">
        <div className="flex gap-1 shrink-0">
          <button
            type="button"
            onClick={goBackRandom}
            disabled={!canGoBackRandom}
            aria-label="Previous random rune"
            title="Previous random rune"
            className="min-h-[52px] w-11 rounded-xl bg-stone-800 border border-stone-700 text-stone-300 hover:border-amber-500/50 hover:text-amber-400 disabled:opacity-35 disabled:pointer-events-none text-lg font-semibold transition"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goForwardRandom}
            disabled={!canGoForwardRandom}
            aria-label="Next random rune"
            title="Next random rune"
            className="min-h-[52px] w-11 rounded-xl bg-stone-800 border border-stone-700 text-stone-300 hover:border-amber-500/50 hover:text-amber-400 disabled:opacity-35 disabled:pointer-events-none text-lg font-semibold transition"
          >
            ›
          </button>
        </div>
        <button
          type="button"
          onClick={generateRandom}
          className="flex-1 min-h-[52px] py-3 rounded-xl bg-gradient-to-r from-amber-700 to-amber-600 hover:from-amber-600 hover:to-amber-500 text-white font-semibold text-sm transition shadow-lg shadow-amber-900/30"
        >
          Generate Random
        </button>
        <div className="shrink-0 w-[88px]">
          {!isRecording ? (
            <button
              type="button"
              onClick={startRecording}
              className="w-full h-full min-h-[52px] flex flex-col items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-stone-800 border border-stone-700 text-stone-300 hover:border-red-500/50 hover:text-red-400 text-xs transition"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              Record
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="w-full h-full min-h-[52px] flex flex-col items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-red-500/20 border border-red-500/50 text-red-400 text-xs animate-pulse"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
              Stop
            </button>
          )}
        </div>
      </div>

      {voiceText && (
        <p className="text-xs text-stone-500">
          Heard: &ldquo;{voiceText}&rdquo;
        </p>
      )}

      {recordingError && (
        <p className="text-xs text-red-400/90 leading-relaxed">{recordingError}</p>
      )}

      {!isRecording && !recordingError && !voiceText && (
        <p className="text-xs text-stone-600 leading-relaxed">
          Record turns speech into text for rune generation. Works in Chrome on desktop (localhost). On phone, use the installed Musita app — browser dev URLs usually cannot access the mic.
        </p>
      )}
      {/* Text input */}
      <div className="space-y-2">
        <label className="text-xs text-stone-500 uppercase tracking-wider">By Text</label>
        <textarea
          value={voiceText || textInput}
          onChange={(e) => {
            setVoiceText('');
            setTextInput(e.target.value);
          }}
          placeholder="Type text to transform into runes..."
          rows={2}
          className="w-full px-4 py-3 rounded-xl bg-stone-800/60 border border-stone-700 text-stone-100 placeholder-stone-600 text-sm resize-none focus:outline-none focus:border-amber-500/50"
        />
        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-stone-500 self-center">Mode:</span>
          {([
            ['character', 'Per Character'],
            ['word', 'Per Word'],
            ['phrase', 'Per Phrase (.)'],
          ] as const).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTextMode(mode)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                textMode === mode
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                  : 'bg-stone-800 text-stone-400 border border-stone-700 hover:border-stone-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
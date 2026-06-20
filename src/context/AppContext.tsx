import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  APP_VERSION,
  SYMBOL_TYPE_DEFAULTS,
  type RuneSeed,
  type TextMode,
} from '../types';
import {
  clampRandomHistorySize,
  createDefaultSeed,
  randomEphemeralNonce,
  updateSeedSettings,
} from '../lib/seed';
import {
  loadGenerationPrefsMode,
  saveGenerationPrefsMode,
  saveGenerationSettings,
  loadSavedGenerationSettings,
  type GenerationPrefsMode,
} from '../lib/generationPrefs';
import type { GenerationSettings } from '../types';
import {
  generateRandomSymbol,
  generateSymbolsFromInput,
} from '../lib/renderer';
import type { RuneSymbol } from '../types';

export type TabId = 'preview' | 'import-export' | 'generation';

interface RandomHistoryEntry {
  counter: number;
  nonce: string;
}

interface RandomHistoryState {
  entries: RandomHistoryEntry[];
  index: number;
}

const EMPTY_RANDOM_HISTORY: RandomHistoryState = { entries: [], index: -1 };

/** Settings that only affect rendering — not symbol geometry or random seed */
const APPEARANCE_ONLY_KEYS = new Set<keyof GenerationSettings>([
  'strokeStyle',
  'bevelLightAngle',
  'bevelRaised',
]);

function isAppearanceOnlyUpdate(settings: Partial<GenerationSettings>): boolean {
  const keys = Object.keys(settings) as (keyof GenerationSettings)[];
  return keys.length > 0 && keys.every((k) => APPEARANCE_ONLY_KEYS.has(k));
}

function isHistorySizeOnlyUpdate(settings: Partial<GenerationSettings>): boolean {
  const keys = Object.keys(settings) as (keyof GenerationSettings)[];
  return keys.length === 1 && keys[0] === 'randomHistorySize';
}

function trimRandomHistory(
  state: RandomHistoryState,
  maxSize: number
): RandomHistoryState {
  if (state.entries.length <= maxSize) return state;
  const entries = state.entries.slice(-maxSize);
  return { entries, index: Math.min(state.index, entries.length - 1) };
}

interface AppState {
  seed: RuneSeed;
  activeTab: TabId;
  textInput: string;
  textMode: TextMode;
  voiceText: string;
  symbols: RuneSymbol[];
  strokeColor: string;
  exportBgColor: string;
  exportBgImage: string | null;
  isRecording: boolean;
  showPreviewGrid: boolean;
  gridCellSize: number;
  canGoBackRandom: boolean;
  canGoForwardRandom: boolean;
  generationPrefsMode: GenerationPrefsMode;
}

interface AppContextValue extends AppState {
  setActiveTab: (tab: TabId) => void;
  setTextInput: (text: string) => void;
  setTextMode: (mode: TextMode) => void;
  setSeed: (seed: RuneSeed) => void;
  updateSettings: (settings: Partial<GenerationSettings>) => void;
  generateRandom: () => void;
  goBackRandom: () => void;
  goForwardRandom: () => void;
  setGenerationPrefsMode: (mode: GenerationPrefsMode) => void;
  setStrokeColor: (color: string) => void;
  setExportBgColor: (color: string) => void;
  setExportBgImage: (url: string | null) => void;
  setIsRecording: (v: boolean) => void;
  setVoiceText: (text: string) => void;
  setShowPreviewGrid: (v: boolean) => void;
  setGridCellSize: (v: number) => void;
  refreshSymbols: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

function computeSymbols(
  seed: RuneSeed,
  textInput: string,
  textMode: TextMode,
  useRandom: boolean,
  previewRandomNonce: string,
  randomHistory: RandomHistoryState
): RuneSymbol[] {
  if (useRandom && randomHistory.index >= 0) {
    const entry = randomHistory.entries[randomHistory.index];
    if (entry) {
      return [
        generateRandomSymbol(
          seed.masterSeed,
          seed.algorithmSalt,
          entry.counter,
          seed.settings,
          entry.nonce
        ),
      ];
    }
  }
  if (!textInput.trim()) {
    return [
      generateRandomSymbol(
        seed.masterSeed,
        seed.algorithmSalt,
        0,
        seed.settings,
        previewRandomNonce
      ),
    ];
  }
  return generateSymbolsFromInput(seed.masterSeed, textInput, textMode, seed.settings);
}

function createInitialSeed(): RuneSeed {
  const seed = createDefaultSeed();
  if (loadGenerationPrefsMode() === 'locked') {
    const saved = loadSavedGenerationSettings();
    if (saved) {
      return { ...seed, settings: saved };
    }
  }
  return seed;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [seed, setSeedState] = useState<RuneSeed>(createInitialSeed);
  const [generationPrefsMode, setGenerationPrefsModeState] =
    useState<GenerationPrefsMode>(loadGenerationPrefsMode);
  const [activeTab, setActiveTab] = useState<TabId>('preview');
  const [textInput, setTextInput] = useState('');
  const [textMode, setTextMode] = useState<TextMode>('character');
  const [useRandom, setUseRandom] = useState(false);
  const [randomHistory, setRandomHistory] = useState<RandomHistoryState>(EMPTY_RANDOM_HISTORY);
  const [previewRandomNonce, setPreviewRandomNonce] = useState(() => randomEphemeralNonce());
  const [voiceText, setVoiceText] = useState('');
  const [strokeColor, setStrokeColor] = useState('#1a1a2e');
  const [exportBgColor, setExportBgColor] = useState('#FAFAFA');
  const [exportBgImage, setExportBgImage] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [showPreviewGrid, setShowPreviewGrid] = useState(false);
  const [gridCellSize, setGridCellSize] = useState(400);

  const effectiveText = voiceText || textInput;

  const canGoBackRandom = randomHistory.index > 0;
  const canGoForwardRandom =
    randomHistory.index >= 0 &&
    randomHistory.index < randomHistory.entries.length - 1;

  const symbols = useMemo(
    () =>
      computeSymbols(
        seed,
        effectiveText,
        textMode,
        useRandom,
        previewRandomNonce,
        randomHistory
      ),
    [seed, effectiveText, textMode, useRandom, previewRandomNonce, randomHistory]
  );

  const setSeed = useCallback((s: RuneSeed) => {
    setSeedState(s);
    setUseRandom(false);
    setRandomHistory(EMPTY_RANDOM_HISTORY);
    setPreviewRandomNonce(randomEphemeralNonce());
  }, []);

  const updateSettings = useCallback((settings: Partial<GenerationSettings>) => {
    setSeedState((prev) => {
      const nextType = settings.symbolType;
      const typeChanged =
        nextType !== undefined && nextType !== prev.settings.symbolType;

      const next = typeChanged
        ? updateSeedSettings(prev, {
            ...SYMBOL_TYPE_DEFAULTS[nextType],
            ...settings,
            symbolType: nextType,
          })
        : updateSeedSettings(prev, settings);

      if (generationPrefsMode === 'locked') {
        saveGenerationSettings(next.settings);
      }

      return next;
    });

    if (settings.randomHistorySize !== undefined) {
      const maxSize = clampRandomHistorySize(settings.randomHistorySize);
      setRandomHistory((prev) => trimRandomHistory(prev, maxSize));
    }

    if (isHistorySizeOnlyUpdate(settings)) {
      return;
    }

    if (!isAppearanceOnlyUpdate(settings)) {
      setPreviewRandomNonce(randomEphemeralNonce());
      setRandomHistory(EMPTY_RANDOM_HISTORY);
      setUseRandom(false);
    }
  }, [generationPrefsMode]);

  const setGenerationPrefsMode = useCallback((mode: GenerationPrefsMode) => {
    saveGenerationPrefsMode(mode);
    setGenerationPrefsModeState(mode);
    if (mode === 'locked') {
      setSeedState((prev) => {
        saveGenerationSettings(prev.settings);
        return prev;
      });
    }
  }, []);

  const generateRandom = useCallback(() => {
    setRandomHistory((prev) => {
      const maxSize = clampRandomHistorySize(seed.settings.randomHistorySize);
      const truncated = prev.entries.slice(0, prev.index + 1);

      // First Generate after load: keep the current preview as step 0 so ‹ works immediately.
      const base =
        truncated.length === 0
          ? [{ counter: 0, nonce: previewRandomNonce }]
          : truncated;

      const lastCounter = base[base.length - 1].counter;
      const newEntry: RandomHistoryEntry = {
        counter: lastCounter + 1,
        nonce: randomEphemeralNonce(),
      };
      let entries = [...base, newEntry];
      if (entries.length > maxSize) {
        entries = entries.slice(entries.length - maxSize);
      }
      return { entries, index: entries.length - 1 };
    });
    setUseRandom(true);
    setTextInput('');
    setVoiceText('');
  }, [seed.settings.randomHistorySize, previewRandomNonce]);

  const goBackRandom = useCallback(() => {
    setRandomHistory((prev) => {
      if (prev.index <= 0) return prev;
      return { ...prev, index: prev.index - 1 };
    });
    setUseRandom(true);
    setTextInput('');
    setVoiceText('');
  }, []);

  const goForwardRandom = useCallback(() => {
    setRandomHistory((prev) => {
      if (prev.index >= prev.entries.length - 1) return prev;
      return { ...prev, index: prev.index + 1 };
    });
    setUseRandom(true);
    setTextInput('');
    setVoiceText('');
  }, []);

  const refreshSymbols = useCallback(() => {
    setUseRandom(false);
    setPreviewRandomNonce(randomEphemeralNonce());
  }, []);

  const setTextInputWrapped = useCallback((text: string) => {
    setTextInput(text);
    setUseRandom(false);
    setVoiceText('');
  }, []);

  const value: AppContextValue = {
    seed,
    activeTab,
    textInput,
    textMode,
    voiceText,
    symbols,
    strokeColor,
    exportBgColor,
    exportBgImage,
    isRecording,
    showPreviewGrid,
    gridCellSize,
    canGoBackRandom,
    canGoForwardRandom,
    generationPrefsMode,
    setActiveTab,
    setTextInput: setTextInputWrapped,
    setTextMode,
    setSeed,
    updateSettings,
    generateRandom,
    goBackRandom,
    goForwardRandom,
    setGenerationPrefsMode,
    setStrokeColor,
    setExportBgColor,
    setExportBgImage,
    setIsRecording,
    setVoiceText,
    setShowPreviewGrid,
    setGridCellSize,
    refreshSymbols,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export { APP_VERSION };

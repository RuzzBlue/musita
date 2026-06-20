import type { GenerationSettings } from '../types';
import { coalesceGenerationSettings } from './generationSettings';

export type GenerationPrefsMode = 'default' | 'locked';

const MODE_KEY = 'musita:generation-lock';
const SETTINGS_KEY = 'musita:generation-settings';

export function loadGenerationPrefsMode(): GenerationPrefsMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'locked' ? 'locked' : 'default';
  } catch {
    return 'default';
  }
}

export function saveGenerationPrefsMode(mode: GenerationPrefsMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* storage unavailable */
  }
}

export function loadSavedGenerationSettings(): GenerationSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GenerationSettings>;
    return coalesceGenerationSettings(parsed);
  } catch {
    return null;
  }
}

export function saveGenerationSettings(settings: GenerationSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    /* storage unavailable */
  }
}

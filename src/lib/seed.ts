import {
  APP_VERSION,
  DEFAULT_SETTINGS,
  type GenerationSettings,
  type RuneSeed,
} from '../types';
import { coalesceGenerationSettings, clampGridSubdivisions, clampRandomHistorySize } from './generationSettings';
import { cyrb128 } from './rng';

function generateId(): string {
  return crypto.randomUUID();
}

function randomSeedString(length = 16): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const arr = new Uint8Array(length);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

export function createDefaultSeed(name = 'Default Seed'): RuneSeed {
  return {
    version: APP_VERSION,
    id: generateId(),
    name,
    masterSeed: randomSeedString(24),
    algorithmSalt: randomSeedString(12),
    createdAt: new Date().toISOString(),
    settings: { ...DEFAULT_SETTINGS },
  };
}

/** Deterministic seed for a text segment — same segment always maps to the same rune */
export function deriveSubSeed(
  masterSeed: string,
  input: string,
  salt = ''
): string {
  const codes = Array.from(input)
    .map((c) => c.codePointAt(0) ?? 0)
    .join(',');
  const preimage = `${masterSeed}\0${salt}\0${input}\0${codes}`;
  const [h1, h2, h3, h4] = cyrb128(preimage);
  const [m1, m2, m3, m4] = cyrb128(`${masterSeed}::master`);
  return `${preimage}::${(h1 ^ m1) >>> 0}.${(h2 ^ m2) >>> 0}.${(h3 ^ m3) >>> 0}.${(h4 ^ m4) >>> 0}`;
}

/** Non-cryptographic nonce for ephemeral random previews (not stored in seed files). */
export function randomEphemeralNonce(): string {
  const arr = new Uint32Array(2);
  crypto.getRandomValues(arr);
  return `${arr[0].toString(36)}${arr[1].toString(36)}`;
}

export function deriveRandomSeed(
  masterSeed: string,
  algorithmSalt: string,
  counter: number,
  ephemeralNonce = ''
): string {
  const mix = (counter * 2654435761) >>> 0;
  return `${masterSeed}::random::${algorithmSalt}::${counter}::${mix}::${ephemeralNonce}`;
}

export { clampGridSubdivisions, clampRandomHistorySize } from './generationSettings';

export function parseSeedJson(json: string): RuneSeed {
  const parsed = JSON.parse(json) as Partial<RuneSeed>;
  if (!parsed.masterSeed || !parsed.version) {
    throw new Error('Invalid seed file: missing masterSeed or version');
  }
  return {
    version: parsed.version ?? APP_VERSION,
    id: parsed.id ?? generateId(),
    name: parsed.name ?? 'Imported Seed',
    masterSeed: parsed.masterSeed,
    algorithmSalt: parsed.algorithmSalt ?? randomSeedString(12),
    createdAt: parsed.createdAt ?? new Date().toISOString(),
    settings: coalesceGenerationSettings(parsed.settings ?? {}),
  };
}

export function serializeSeed(seed: RuneSeed): string {
  return JSON.stringify(seed, null, 2);
}

export function downloadSeedFile(seed: RuneSeed): void {
  const blob = new Blob([serializeSeed(seed)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `musita-seed-${seed.name.replace(/\s+/g, '-').toLowerCase()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function updateSeedSettings(
  seed: RuneSeed,
  settings: Partial<GenerationSettings>
): RuneSeed {
  return {
    ...seed,
    settings: {
      ...seed.settings,
      ...settings,
      ...(settings.gridSubdivisions !== undefined
        ? { gridSubdivisions: clampGridSubdivisions(settings.gridSubdivisions) }
        : {}),
      ...(settings.randomHistorySize !== undefined
        ? { randomHistorySize: clampRandomHistorySize(settings.randomHistorySize) }
        : {}),
    },
  };
}

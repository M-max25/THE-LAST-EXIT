import type { CheckpointData, GameSettings } from './types';

const CHECKPOINT_KEY = 'the_last_exit_checkpoint_v1';
const SETTINGS_KEY = 'the_last_exit_settings_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 'standard',
  sensitivity: 1.0,
  volume: 0.75,
  crtEffect: true,
  brightness: 1.05,
};

export function loadSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_SETTINGS };
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      difficulty:
        parsed.difficulty === 'story' || parsed.difficulty === 'standard' || parsed.difficulty === 'nightmare'
          ? parsed.difficulty
          : DEFAULT_SETTINGS.difficulty,
      sensitivity: typeof parsed.sensitivity === 'number' ? Math.max(0.4, Math.min(2.0, parsed.sensitivity)) : DEFAULT_SETTINGS.sensitivity,
      volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : DEFAULT_SETTINGS.volume,
      crtEffect: typeof parsed.crtEffect === 'boolean' ? parsed.crtEffect : DEFAULT_SETTINGS.crtEffect,
      brightness: typeof parsed.brightness === 'number' ? Math.max(0.8, Math.min(1.4, parsed.brightness)) : DEFAULT_SETTINGS.brightness,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export function serializeCheckpoint(data: CheckpointData): string {
  return JSON.stringify(data);
}

export function deserializeCheckpoint(raw: string | null): CheckpointData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CheckpointData;
    if (!parsed || parsed.version !== 1 || typeof parsed.playerX !== 'number' || typeof parsed.playerZ !== 'number') {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveCheckpoint(data: CheckpointData): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(CHECKPOINT_KEY, serializeCheckpoint(data));
    return true;
  } catch {
    return false;
  }
}

export function loadCheckpoint(): CheckpointData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return deserializeCheckpoint(window.localStorage.getItem(CHECKPOINT_KEY));
  } catch {
    return null;
  }
}

export function clearCheckpoint(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(CHECKPOINT_KEY);
  } catch {
    // Ignore
  }
}

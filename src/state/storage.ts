import { DEFAULT_SETTINGS, GameState, PLAYER_IDS } from '../types/game';
import { createInitialGameState } from './gameReducer';

const STORAGE_KEY = 'mtg-commander-tracker:v1';

function isValidGameState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<GameState>;
  if (!Array.isArray(candidate.players) || candidate.players.length !== 4) {
    return false;
  }
  if (!candidate.settings || typeof candidate.settings !== 'object') {
    return false;
  }
  return candidate.players.every(
    (p, idx) =>
      p &&
      typeof p === 'object' &&
      p.id === PLAYER_IDS[idx] &&
      typeof p.life === 'number' &&
      typeof p.remainingMs === 'number' &&
      p.commanderDamage !== null &&
      typeof p.commanderDamage === 'object'
  );
}

export function loadGameState(): GameState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialGameState();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isValidGameState(parsed)) {
      return createInitialGameState();
    }
    // Always restore paused so the clock never ticks unexpectedly on page reload.
    return {
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      startingPlayerIndex:
        typeof parsed.startingPlayerIndex === 'number'
          ? parsed.startingPlayerIndex
          : 0,
      isPaused: true,
    };
  } catch {
    return createInitialGameState();
  }
}

export function saveGameState(state: GameState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

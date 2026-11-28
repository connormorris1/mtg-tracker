import {
  DEFAULT_SETTINGS,
  GameState,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_IDS,
  PlayerId,
} from '../types/game';
import { createInitialGameState } from './gameReducer';

const STORAGE_KEY = 'mtg-commander-tracker:v1';

function isValidGameState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<GameState>;
  if (
    !Array.isArray(candidate.players) ||
    candidate.players.length < MIN_PLAYERS ||
    candidate.players.length > MAX_PLAYERS
  ) {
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
    const players = parsed.players.map((p) => {
      const dmg = p.commanderDamage as Partial<Record<PlayerId, number>>;
      return {
        ...p,
        commanderDamage: {
          p1: dmg.p1 ?? 0,
          p2: dmg.p2 ?? 0,
          p3: dmg.p3 ?? 0,
          p4: dmg.p4 ?? 0,
          p5: dmg.p5 ?? 0,
        },
      };
    });
    const safeIndex =
      typeof parsed.activePlayerIndex === 'number' &&
      parsed.activePlayerIndex >= 0 &&
      parsed.activePlayerIndex < players.length
        ? parsed.activePlayerIndex
        : 0;
    // Always restore paused so the clock never ticks unexpectedly on page reload.
    return {
      ...parsed,
      players,
      activePlayerIndex: safeIndex,
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      timeoutAlertSeq:
        typeof parsed.timeoutAlertSeq === 'number'
          ? parsed.timeoutAlertSeq
          : 0,
      startingPlayerIndex:
        typeof parsed.startingPlayerIndex === 'number' &&
        parsed.startingPlayerIndex >= 0 &&
        parsed.startingPlayerIndex < players.length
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

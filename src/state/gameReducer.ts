import {
  DEFAULT_PLAYER_COUNT,
  DEFAULT_SETTINGS,
  EliminationReason,
  GameSettings,
  GameState,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_IDS,
  PLAYER_THEMES,
  PlayerId,
  PlayerState,
} from '../types/game';

export interface PlayerDraft {
  id: PlayerId;
  name: string;
  themeId: string;
}

export type GameAction =
  | { type: 'ADJUST_LIFE'; playerId: PlayerId; delta: number }
  | {
      type: 'ADJUST_COMMANDER_DAMAGE';
      targetPlayerId: PlayerId;
      sourcePlayerId: PlayerId;
      delta: number;
    }
  | { type: 'ADJUST_PLAYER_TIMER'; playerId: PlayerId; deltaMs: number }
  | { type: 'SET_PLAYER_TIMER'; playerId: PlayerId; remainingMs: number }
  | { type: 'END_TURN' }
  | { type: 'TICK_TIMER'; elapsedMs: number }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_PAUSED'; isPaused: boolean }
  | { type: 'SET_ACTIVE_PLAYER'; playerId: PlayerId }
  | {
      type: 'UPDATE_PLAYER';
      playerId: PlayerId;
      name?: string;
      themeId?: string;
    }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<GameSettings> }
  | {
      type: 'RESET_GAME';
      settings?: Partial<GameSettings>;
      startingPlayerIndex?: number;
      players?: PlayerDraft[];
    };

function createEmptyCommanderDamage(): Record<PlayerId, number> {
  return { p1: 0, p2: 0, p3: 0, p4: 0, p5: 0 };
}

export function createInitialPlayers(
  settings: GameSettings,
  existingPlayers?: Array<Pick<PlayerState, 'id' | 'name' | 'themeId'>>,
  playerCount?: number
): PlayerState[] {
  const count = Math.min(
    MAX_PLAYERS,
    Math.max(
      MIN_PLAYERS,
      playerCount ?? existingPlayers?.length ?? DEFAULT_PLAYER_COUNT
    )
  );
  return PLAYER_IDS.slice(0, count).map((id, index) => {
    const prev = existingPlayers?.find((p) => p.id === id);
    return {
      id,
      name: prev?.name ?? `Player ${index + 1}`,
      seatIndex: index,
      life: settings.startingLife,
      commanderDamage: createEmptyCommanderDamage(),
      remainingMs: settings.initialTimerMs,
      timedOut: settings.resignOnTimeout && settings.initialTimerMs <= 0,
      themeId: prev?.themeId ?? PLAYER_THEMES[index].id,
    };
  });
}

export function createInitialGameState(
  customSettings?: Partial<GameSettings>
): GameState {
  const settings: GameSettings = { ...DEFAULT_SETTINGS, ...customSettings };
  return {
    players: createInitialPlayers(settings),
    activePlayerIndex: 0,
    startingPlayerIndex: 0,
    turnNumber: 1,
    isPaused: true,
    hasStarted: false,
    timeoutAlertSeq: 0,
    settings,
  };
}

export function getMaxEnemyCommanderDamage(player: PlayerState): number {
  let max = 0;
  for (const id of PLAYER_IDS) {
    if (id !== player.id) {
      const dmg = player.commanderDamage[id] ?? 0;
      if (dmg > max) {
        max = dmg;
      }
    }
  }
  return max;
}

export function getEliminationReason(
  player: PlayerState,
  settings: GameSettings
): EliminationReason {
  if (
    settings.resignOnTimeout &&
    (player.timedOut || player.remainingMs <= 0)
  ) {
    return 'timeout';
  }
  if (getMaxEnemyCommanderDamage(player) >= settings.commanderLethalThreshold) {
    return 'commander';
  }
  if (player.life <= 0) {
    return 'life';
  }
  return null;
}

export function isPlayerAlive(
  player: PlayerState,
  settings: GameSettings
): boolean {
  return getEliminationReason(player, settings) === null;
}

export function getAlivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => isPlayerAlive(p, state.settings));
}

export function getWinner(state: GameState): PlayerState | null {
  const alive = getAlivePlayers(state);
  return alive.length === 1 ? alive[0] : null;
}

function findNextAlivePlayerIndex(
  players: PlayerState[],
  fromIndex: number,
  settings: GameSettings
): number {
  const count = players.length;
  for (let offset = 1; offset <= count; offset++) {
    const candidateIdx = (fromIndex + offset) % count;
    if (isPlayerAlive(players[candidateIdx], settings)) {
      return candidateIdx;
    }
  }
  return fromIndex;
}

function didCompleteRotation(
  fromIndex: number,
  nextIndex: number,
  startingIndex: number,
  playerCount: number
): boolean {
  const fromDist = (fromIndex - startingIndex + playerCount) % playerCount;
  const nextDist = (nextIndex - startingIndex + playerCount) % playerCount;
  return nextDist <= fromDist;
}

/**
 * After any state change that may eliminate players, pause if <= 1 alive
 * and ensure activePlayerIndex points to a living player when > 1 remain.
 */
function reconcileTurnAndWinner(state: GameState): GameState {
  const alive = getAlivePlayers(state);
  if (alive.length <= 1) {
    return state.isPaused ? state : { ...state, isPaused: true };
  }
  const currentActive = state.players[state.activePlayerIndex];
  if (!isPlayerAlive(currentActive, state.settings)) {
    const nextIdx = findNextAlivePlayerIndex(
      state.players,
      state.activePlayerIndex,
      state.settings
    );
    const wrapped = didCompleteRotation(
      state.activePlayerIndex,
      nextIdx,
      state.startingPlayerIndex ?? 0,
      state.players.length
    );
    return {
      ...state,
      activePlayerIndex: nextIdx,
      turnNumber: wrapped ? state.turnNumber + 1 : state.turnNumber,
    };
  }
  return state;
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'ADJUST_LIFE': {
      const players = state.players.map((p) =>
        p.id === action.playerId ? { ...p, life: p.life + action.delta } : p
      );
      return reconcileTurnAndWinner({ ...state, players });
    }

    case 'ADJUST_COMMANDER_DAMAGE': {
      if (action.targetPlayerId === action.sourcePlayerId) {
        return state;
      }
      const players = state.players.map((p) => {
        if (p.id !== action.targetPlayerId) {
          return p;
        }
        const prevDmg = p.commanderDamage[action.sourcePlayerId] ?? 0;
        const nextDmg = Math.max(0, prevDmg + action.delta);
        const appliedDelta = nextDmg - prevDmg;
        if (appliedDelta === 0) {
          return p;
        }
        return {
          ...p,
          commanderDamage: {
            ...p.commanderDamage,
            [action.sourcePlayerId]: nextDmg,
          },
          life: p.life - appliedDelta,
        };
      });
      return reconcileTurnAndWinner({ ...state, players });
    }

    case 'ADJUST_PLAYER_TIMER': {
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) {
          return p;
        }
        const nextMs = Math.max(0, p.remainingMs + action.deltaMs);
        return {
          ...p,
          remainingMs: nextMs,
          timedOut: state.settings.resignOnTimeout && nextMs <= 0,
        };
      });
      return reconcileTurnAndWinner({ ...state, players });
    }

    case 'SET_PLAYER_TIMER': {
      const clampedMs = Math.max(0, Math.round(action.remainingMs));
      const players = state.players.map((p) =>
        p.id === action.playerId
          ? {
              ...p,
              remainingMs: clampedMs,
              timedOut: state.settings.resignOnTimeout && clampedMs <= 0,
            }
          : p
      );
      return reconcileTurnAndWinner({ ...state, players });
    }

    case 'END_TURN': {
      const alive = getAlivePlayers(state);
      if (alive.length <= 1) {
        return state.isPaused ? state : { ...state, isPaused: true };
      }

      const activePlayer = state.players[state.activePlayerIndex];
      const players = state.players.map((p, idx) => {
        if (
          idx === state.activePlayerIndex &&
          isPlayerAlive(activePlayer, state.settings)
        ) {
          return {
            ...p,
            remainingMs: p.remainingMs + state.settings.turnIncrementMs,
          };
        }
        return p;
      });

      const nextIndex = findNextAlivePlayerIndex(
        players,
        state.activePlayerIndex,
        state.settings
      );
      const wrapped = didCompleteRotation(
        state.activePlayerIndex,
        nextIndex,
        state.startingPlayerIndex ?? 0,
        players.length
      );

      return {
        ...state,
        players,
        activePlayerIndex: nextIndex,
        turnNumber: wrapped ? state.turnNumber + 1 : state.turnNumber,
      };
    }

    case 'TICK_TIMER': {
      if (state.isPaused || action.elapsedMs <= 0) {
        return state;
      }
      if (getAlivePlayers(state).length <= 1) {
        return { ...state, isPaused: true };
      }

      const activePlayer = state.players[state.activePlayerIndex];
      if (!isPlayerAlive(activePlayer, state.settings)) {
        return reconcileTurnAndWinner(state);
      }

      const prevMs = activePlayer.remainingMs;
      if (prevMs <= 0 && !state.settings.resignOnTimeout) {
        return { ...state, isPaused: true };
      }

      const nextMs = Math.max(0, prevMs - action.elapsedMs);
      const expiredNow = prevMs > 0 && nextMs <= 0;

      if (!expiredNow) {
        const players = state.players.map((p, idx) =>
          idx === state.activePlayerIndex ? { ...p, remainingMs: nextMs } : p
        );
        return { ...state, players };
      }

      const nextAlertSeq = (state.timeoutAlertSeq ?? 0) + 1;

      if (state.settings.resignOnTimeout) {
        const players = state.players.map((p, idx) =>
          idx === state.activePlayerIndex
            ? { ...p, remainingMs: 0, timedOut: true }
            : p
        );
        const updated: GameState = {
          ...state,
          players,
          timeoutAlertSeq: nextAlertSeq,
        };

        const remainingAlive = getAlivePlayers(updated);
        if (remainingAlive.length <= 1) {
          return { ...updated, isPaused: true };
        }

        const nextIndex = findNextAlivePlayerIndex(
          players,
          state.activePlayerIndex,
          state.settings
        );
        const wrapped = didCompleteRotation(
          state.activePlayerIndex,
          nextIndex,
          state.startingPlayerIndex ?? 0,
          players.length
        );
        return {
          ...updated,
          activePlayerIndex: nextIndex,
          turnNumber: wrapped ? state.turnNumber + 1 : state.turnNumber,
        };
      }

      // Resign on time expiry is OFF: end turn immediately, apply post-turn increment, pass turn
      const players = state.players.map((p, idx) =>
        idx === state.activePlayerIndex
          ? {
              ...p,
              remainingMs: state.settings.turnIncrementMs,
              timedOut: false,
            }
          : p
      );
      const nextIndex = findNextAlivePlayerIndex(
        players,
        state.activePlayerIndex,
        state.settings
      );
      const wrapped = didCompleteRotation(
        state.activePlayerIndex,
        nextIndex,
        state.startingPlayerIndex ?? 0,
        players.length
      );
      return {
        ...state,
        players,
        activePlayerIndex: nextIndex,
        turnNumber: wrapped ? state.turnNumber + 1 : state.turnNumber,
        timeoutAlertSeq: nextAlertSeq,
      };
    }

    case 'TOGGLE_PAUSE': {
      if (getAlivePlayers(state).length <= 1) {
        return { ...state, isPaused: true };
      }
      const nextPaused = !state.isPaused;
      return {
        ...state,
        isPaused: nextPaused,
        hasStarted: state.hasStarted || !nextPaused,
      };
    }

    case 'SET_PAUSED': {
      if (!action.isPaused && getAlivePlayers(state).length <= 1) {
        return { ...state, isPaused: true };
      }
      return {
        ...state,
        isPaused: action.isPaused,
        hasStarted: state.hasStarted || !action.isPaused,
      };
    }

    case 'SET_ACTIVE_PLAYER': {
      const idx = state.players.findIndex((p) => p.id === action.playerId);
      if (idx === -1 || !isPlayerAlive(state.players[idx], state.settings)) {
        return state;
      }
      const isInitialSetup = !state.hasStarted && state.turnNumber === 1;
      return {
        ...state,
        activePlayerIndex: idx,
        startingPlayerIndex: isInitialSetup
          ? idx
          : (state.startingPlayerIndex ?? 0),
      };
    }

    case 'UPDATE_PLAYER': {
      const players = state.players.map((p) => {
        if (p.id !== action.playerId) {
          return p;
        }
        return {
          ...p,
          name: action.name !== undefined ? action.name : p.name,
          themeId: action.themeId !== undefined ? action.themeId : p.themeId,
        };
      });
      return { ...state, players };
    }

    case 'UPDATE_SETTINGS': {
      const nextSettings: GameSettings = {
        ...state.settings,
        ...action.settings,
      };
      return reconcileTurnAndWinner({
        ...state,
        settings: nextSettings,
      });
    }

    case 'RESET_GAME': {
      const nextSettings: GameSettings = {
        ...state.settings,
        ...action.settings,
      };
      const sourceRoster = action.players ?? state.players;
      const players = createInitialPlayers(
        nextSettings,
        sourceRoster,
        sourceRoster.length
      );
      const startIdx =
        action.startingPlayerIndex !== undefined &&
        action.startingPlayerIndex >= 0 &&
        action.startingPlayerIndex < players.length
          ? action.startingPlayerIndex
          : 0;
      return {
        players,
        activePlayerIndex: startIdx,
        startingPlayerIndex: startIdx,
        turnNumber: 1,
        isPaused: true,
        hasStarted: false,
        timeoutAlertSeq: state.timeoutAlertSeq ?? 0,
        settings: nextSettings,
      };
    }

    default:
      return state;
  }
}

export type PlayerId = 'p1' | 'p2' | 'p3' | 'p4' | 'p5';

export const PLAYER_IDS: readonly PlayerId[] = ['p1', 'p2', 'p3', 'p4', 'p5'];

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;
export const DEFAULT_PLAYER_COUNT = 4;

export type EliminationReason = 'life' | 'commander' | 'timeout' | null;

export interface PlayerTheme {
  id: string;
  label: string;
  accentHex: string;
  bgTint: string;
  borderTint: string;
}

export const PLAYER_THEMES: readonly PlayerTheme[] = [
  {
    id: 'gold',
    label: 'Plains Gold',
    accentHex: '#eab308',
    bgTint: 'rgba(234, 179, 8, 0.08)',
    borderTint: 'rgba(234, 179, 8, 0.35)',
  },
  {
    id: 'blue',
    label: 'Island Blue',
    accentHex: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.08)',
    borderTint: 'rgba(56, 189, 248, 0.35)',
  },
  {
    id: 'red',
    label: 'Mountain Red',
    accentHex: '#f87171',
    bgTint: 'rgba(248, 113, 113, 0.08)',
    borderTint: 'rgba(248, 113, 113, 0.35)',
  },
  {
    id: 'green',
    label: 'Forest Green',
    accentHex: '#4ade80',
    bgTint: 'rgba(74, 222, 128, 0.08)',
    borderTint: 'rgba(74, 222, 128, 0.35)',
  },
  {
    id: 'purple',
    label: 'Swamp Violet',
    accentHex: '#c084fc',
    bgTint: 'rgba(192, 132, 252, 0.08)',
    borderTint: 'rgba(192, 132, 252, 0.35)',
  },
  {
    id: 'silver',
    label: 'Artifact Silver',
    accentHex: '#94a3b8',
    bgTint: 'rgba(148, 163, 184, 0.08)',
    borderTint: 'rgba(148, 163, 184, 0.35)',
  },
];

export interface PlayerState {
  id: PlayerId;
  name: string;
  /** Clockwise seat order: 0 = Top-Left, 1 = Top-Right, 2 = Bottom-Right, 3 = Bottom-Left */
  seatIndex: number;
  life: number;
  /** Commander damage received from each enemy PlayerId */
  commanderDamage: Record<PlayerId, number>;
  /** Remaining chess-clock time in milliseconds */
  remainingMs: number;
  /** True when the player's clock reached 00:00 (or was manually set to 0) */
  timedOut: boolean;
  themeId: string;
}

export interface GameSettings {
  startingLife: number;
  initialTimerMs: number;
  turnIncrementMs: number;
  commanderLethalThreshold: number;
  randomizeFirstPlayer: boolean;
  resignOnTimeout: boolean;
}

export interface GameState {
  players: PlayerState[];
  activePlayerIndex: number;
  startingPlayerIndex: number;
  turnNumber: number;
  isPaused: boolean;
  hasStarted: boolean;
  timeoutAlertSeq: number;
  settings: GameSettings;
}

export const DEFAULT_SETTINGS: GameSettings = {
  startingLife: 40,
  initialTimerMs: 10 * 60 * 1000,
  turnIncrementMs: 3 * 60 * 1000,
  commanderLethalThreshold: 21,
  randomizeFirstPlayer: false,
  resignOnTimeout: true,
};

export function getThemeById(themeId: string): PlayerTheme {
  return PLAYER_THEMES.find((t) => t.id === themeId) ?? PLAYER_THEMES[0];
}

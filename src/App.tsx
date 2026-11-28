import { useEffect, useReducer, useRef, useState } from 'react';
import { CenterHub } from './components/CenterHub';
import { PlayerQuadrant } from './components/PlayerQuadrant';
import { SettingsModal } from './components/SettingsModal';
import { gameReducer, getWinner } from './state/gameReducer';
import { loadGameState, saveGameState } from './state/storage';
import {
  playTimeoutDing,
  unlockAudio,
  vibrateOnTimeout,
} from './utils/alerts';

function getSeatRotation(playerCount: number, seatIndex: number): 0 | 90 | 180 {
  if (playerCount === 2) {
    return seatIndex === 0 ? 180 : 0;
  }
  if (playerCount === 3) {
    if (seatIndex === 0) return 180;
    if (seatIndex === 2) return 90;
    return 0;
  }
  if (playerCount === 5) {
    if (seatIndex === 0 || seatIndex === 1) return 180;
    if (seatIndex === 4) return 90;
    return 0;
  }
  // 4-player default: top row rotated 180°, bottom row upright
  return seatIndex === 0 || seatIndex === 1 ? 180 : 0;
}

export function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, loadGameState);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [timeoutFlash, setTimeoutFlash] = useState(false);

  const winner = getWinner(state);
  const lastTickRef = useRef<number | null>(null);
  const handledTimeoutSeqRef = useRef<number>(state.timeoutAlertSeq ?? 0);
  const flashTimerRef = useRef<number | null>(null);

  // Persist game state on every change
  useEffect(() => {
    saveGameState(state);
  }, [state]);

  // Trigger ding sound, phone vibration, and brief screen flash when time expires
  useEffect(() => {
    const seq = state.timeoutAlertSeq ?? 0;
    if (seq > handledTimeoutSeqRef.current) {
      handledTimeoutSeqRef.current = seq;
      playTimeoutDing();
      vibrateOnTimeout();
      setTimeoutFlash(true);
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
      flashTimerRef.current = window.setTimeout(() => {
        setTimeoutFlash(false);
      }, 650);
    } else {
      handledTimeoutSeqRef.current = seq;
    }
  }, [state.timeoutAlertSeq]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  // Attempt to lock screen orientation to landscape on supported devices/PWAs
  useEffect(() => {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
      | undefined;
    orientation?.lock?.('landscape')?.catch(() => {
      // Ignore in regular browser tabs or unsupported browsers; CSS portrait fallback handles layout.
    });
  }, []);

  // Drift-free active turn timer loop
  useEffect(() => {
    if (state.isPaused || winner !== null) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = Date.now();
    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const prev = lastTickRef.current ?? now;
      lastTickRef.current = now;
      const elapsed = now - prev;
      if (elapsed > 0) {
        dispatch({ type: 'TICK_TIMER', elapsedMs: elapsed });
      }
    }, 100);

    return () => {
      window.clearInterval(intervalId);
      lastTickRef.current = null;
    };
  }, [state.isPaused, winner]);

  // Spacebar toggles global pause unless typing in an input or modal is open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || settingsOpen || resetConfirmOpen) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'BUTTON')
      ) {
        return;
      }
      e.preventDefault();
      unlockAudio();
      dispatch({ type: 'TOGGLE_PAUSE' });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [settingsOpen, resetConfirmOpen]);

  return (
    <main
      className={`board board--players-${state.players.length}`}
      aria-label={`${state.players.length}-Player Commander Life Tracker`}
    >
      {state.players.map((player, index) => {
        const rotation = getSeatRotation(state.players.length, player.seatIndex);
        return (
          <PlayerQuadrant
            key={player.id}
            player={player}
            allPlayers={state.players}
            settings={state.settings}
            isActive={index === state.activePlayerIndex}
            winner={winner}
            rotation={rotation}
            onAdjustLife={(playerId, delta) =>
              dispatch({ type: 'ADJUST_LIFE', playerId, delta })
            }
            onAdjustCommanderDamage={(targetPlayerId, sourcePlayerId, delta) =>
              dispatch({
                type: 'ADJUST_COMMANDER_DAMAGE',
                targetPlayerId,
                sourcePlayerId,
                delta,
              })
            }
            onAdjustTimer={(playerId, deltaMs) =>
              dispatch({ type: 'ADJUST_PLAYER_TIMER', playerId, deltaMs })
            }
            onSetTimer={(playerId, remainingMs) =>
              dispatch({ type: 'SET_PLAYER_TIMER', playerId, remainingMs })
            }
            onSetActivePlayer={(playerId) =>
              dispatch({ type: 'SET_ACTIVE_PLAYER', playerId })
            }
            onEndTurn={() => {
              unlockAudio();
              dispatch({ type: 'END_TURN' });
            }}
            onRenamePlayer={(playerId, name) =>
              dispatch({ type: 'UPDATE_PLAYER', playerId, name })
            }
          />
        );
      })}

      <CenterHub
        turnNumber={state.turnNumber}
        isPaused={state.isPaused}
        hasStarted={state.hasStarted}
        winner={winner}
        onTogglePause={() => {
          unlockAudio();
          dispatch({ type: 'TOGGLE_PAUSE' });
        }}
        onOpenSettings={() => setSettingsOpen(true)}
        onRequestReset={() => setResetConfirmOpen(true)}
      />

      {timeoutFlash && (
        <div
          className="timeout-flash"
          data-testid="timeout-flash"
          aria-hidden="true"
        />
      )}

      {resetConfirmOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm reset game"
        >
          <div className="modal-card modal-card--compact">
            <div className="modal-header">
              <h2 className="modal-title">Reset Game</h2>
            </div>
            <p className="modal-message">Are you sure you want to reset?</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setResetConfirmOpen(false)}
              >
                No
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  dispatch({ type: 'RESET_GAME' });
                  setResetConfirmOpen(false);
                }}
              >
                Yes
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsModal
          state={state}
          onClose={() => setSettingsOpen(false)}
          onUpdateSettings={(settings) =>
            dispatch({ type: 'UPDATE_SETTINGS', settings })
          }
          onUpdatePlayer={(playerId, name, themeId) =>
            dispatch({ type: 'UPDATE_PLAYER', playerId, name, themeId })
          }
          onApplyAndRestart={(settings, startingPlayerIndex, players) => {
            unlockAudio();
            dispatch({
              type: 'RESET_GAME',
              settings,
              startingPlayerIndex,
              players,
            });
          }}
        />
      )}
    </main>
  );
}

export default App;

import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  GameSettings,
  GameState,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PLAYER_IDS,
  PLAYER_THEMES,
  PlayerId,
} from '../types/game';
import { PlayerDraft } from '../state/gameReducer';

interface SettingsModalProps {
  state: GameState;
  onClose: () => void;
  onUpdateSettings: (settings: Partial<GameSettings>) => void;
  onUpdatePlayer: (playerId: PlayerId, name: string, themeId: string) => void;
  onApplyAndRestart: (
    settings: Partial<GameSettings>,
    startingPlayerIndex: number,
    players: PlayerDraft[]
  ) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  state,
  onClose,
  onUpdateSettings,
  onUpdatePlayer,
  onApplyAndRestart,
}) => {
  const [startingLife, setStartingLife] = useState(
    String(state.settings.startingLife)
  );
  const [initialMinutes, setInitialMinutes] = useState(
    String(Math.round(state.settings.initialTimerMs / 60_000))
  );
  const [incrementMinutes, setIncrementMinutes] = useState(
    String(Math.round(state.settings.turnIncrementMs / 60_000))
  );
  const [startingSeat, setStartingSeat] = useState(state.activePlayerIndex);

  const [playerDrafts, setPlayerDrafts] = useState(
    state.players.map((p) => ({
      id: p.id,
      name: p.name,
      themeId: p.themeId,
    }))
  );

  const normalizedDrafts = (): PlayerDraft[] =>
    playerDrafts.map((draft, idx) => ({
      id: draft.id,
      name: draft.name.trim() || `Player ${idx + 1}`,
      themeId: draft.themeId,
    }));

  const commitPlayerDrafts = () => {
    normalizedDrafts().forEach((draft) => {
      onUpdatePlayer(draft.id, draft.name, draft.themeId);
    });
  };

  const handleAddPlayer = () => {
    if (playerDrafts.length >= MAX_PLAYERS) {
      return;
    }
    const nextIndex = playerDrafts.length;
    setPlayerDrafts((prev) => [
      ...prev,
      {
        id: PLAYER_IDS[nextIndex],
        name: `Player ${nextIndex + 1}`,
        themeId: PLAYER_THEMES[nextIndex].id,
      },
    ]);
  };

  const handleRemovePlayer = () => {
    if (playerDrafts.length <= MIN_PLAYERS) {
      return;
    }
    const nextLength = playerDrafts.length - 1;
    setPlayerDrafts((prev) => prev.slice(0, nextLength));
    setStartingSeat((prev) => Math.min(prev, nextLength - 1));
  };

  const handleSaveLive = () => {
    commitPlayerDrafts();
    onClose();
  };

  const handleApplyAndRestart = (e: React.FormEvent) => {
    e.preventDefault();
    const roster = normalizedDrafts();

    const parsedLife = Math.max(1, Number(startingLife) || 40);
    const parsedInitialMins = Math.max(1, Number(initialMinutes) || 10);
    const parsedIncrementMins = Math.max(0, Number(incrementMinutes) || 0);
    const chosenStartingSeat = state.settings.randomizeFirstPlayer
      ? Math.floor(Math.random() * roster.length)
      : Math.min(startingSeat, roster.length - 1);

    onApplyAndRestart(
      {
        startingLife: parsedLife,
        initialTimerMs: parsedInitialMins * 60_000,
        turnIncrementMs: parsedIncrementMins * 60_000,
      },
      chosenStartingSeat,
      roster
    );
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Match settings"
    >
      <form className="modal-card" onSubmit={handleApplyAndRestart}>
        <div className="modal-header">
          <h2 className="modal-title">Commander Match Settings</h2>
          <button
            type="button"
            className="timer-popover__close"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-actions modal-actions--top">
          <button type="submit" className="btn-primary">
            Save &amp; New Game
          </button>
        </div>

        <div className="modal-section">
          <h3 className="modal-section-title">Timer Rules</h3>
          <label className="toggle-row">
            <span>
              Resign on time expiry
              <small>
                {state.settings.resignOnTimeout
                  ? 'Running out of time eliminates the player from the game.'
                  : "Running out of time immediately ends the player's turn without eliminating them."}
              </small>
            </span>
            <input
              type="checkbox"
              checked={state.settings.resignOnTimeout}
              onChange={(e) =>
                onUpdateSettings({ resignOnTimeout: e.target.checked })
              }
            />
          </label>
        </div>

        <div className="modal-section">
          <h3 className="modal-section-title">
            New Match Defaults (Applied on Restart)
          </h3>
          <div className="field-grid">
            <label className="field-label">
              Starting Life
              <input
                type="number"
                min={1}
                max={999}
                className="field-input"
                value={startingLife}
                onChange={(e) => setStartingLife(e.target.value)}
              />
            </label>
            <label className="field-label">
              Clock (Minutes)
              <input
                type="number"
                min={1}
                max={180}
                className="field-input"
                value={initialMinutes}
                onChange={(e) => setInitialMinutes(e.target.value)}
              />
            </label>
            <label className="field-label">
              +Turn (Minutes)
              <input
                type="number"
                min={0}
                max={60}
                className="field-input"
                value={incrementMinutes}
                onChange={(e) => setIncrementMinutes(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="modal-section">
          <h3 className="modal-section-title">Players &amp; Starting Seat</h3>
          <label className="toggle-row">
            <span>
              Randomize 1st Player
              <small>
                Randomly pick who goes first when starting a new game
              </small>
            </span>
            <input
              type="checkbox"
              checked={state.settings.randomizeFirstPlayer}
              onChange={(e) =>
                onUpdateSettings({ randomizeFirstPlayer: e.target.checked })
              }
            />
          </label>
          {playerDrafts.map((draft, idx) => (
            <div
              key={draft.id}
              className={`player-config-row ${
                state.settings.randomizeFirstPlayer
                  ? 'player-config-row--no-seat'
                  : ''
              }`}
            >
              <input
                type="text"
                className="field-input"
                maxLength={24}
                aria-label={`Player ${idx + 1} name`}
                value={draft.name}
                onChange={(e) => {
                  const val = e.target.value;
                  setPlayerDrafts((prev) =>
                    prev.map((p) => (p.id === draft.id ? { ...p, name: val } : p))
                  );
                }}
              />

              <div className="theme-swatches" role="group" aria-label={`Color for ${draft.name}`}>
                {PLAYER_THEMES.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    className={`theme-swatch ${
                      draft.themeId === theme.id ? 'theme-swatch--selected' : ''
                    }`}
                    style={{ backgroundColor: theme.accentHex }}
                    title={theme.label}
                    aria-label={`${theme.label} theme`}
                    onClick={() => {
                      setPlayerDrafts((prev) =>
                        prev.map((p) =>
                          p.id === draft.id ? { ...p, themeId: theme.id } : p
                        )
                      );
                    }}
                  />
                ))}
              </div>

              {!state.settings.randomizeFirstPlayer && (
                <label style={{ fontSize: '0.78rem', display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <input
                    type="radio"
                    name="startingSeat"
                    checked={startingSeat === idx}
                    onChange={() => setStartingSeat(idx)}
                  />
                  1st
                </label>
              )}
            </div>
          ))}

          <div className="player-count-controls">
            <button
              type="button"
              className="player-count-btn"
              onClick={handleRemovePlayer}
              disabled={playerDrafts.length <= MIN_PLAYERS}
              aria-label="Remove player"
            >
              -
            </button>
            <button
              type="button"
              className="player-count-btn"
              onClick={handleAddPlayer}
              disabled={playerDrafts.length >= MAX_PLAYERS}
              aria-label="Add player"
            >
              +
            </button>
          </div>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn-secondary"
            disabled={playerDrafts.length !== state.players.length}
            title={
              playerDrafts.length !== state.players.length
                ? 'Use Save & New Game to apply player count changes'
                : undefined
            }
            onClick={handleSaveLive}
          >
            Save Names &amp; Colors
          </button>
          <button type="submit" className="btn-primary">
            Save &amp; New Game
          </button>
        </div>
      </form>
    </div>
  );
};

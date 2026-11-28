import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Pencil,
  RotateCcw,
  ShieldAlert,
  Skull,
  SkipForward,
  X,
} from 'lucide-react';
import {
  GameSettings,
  PlayerId,
  PlayerState,
  getThemeById,
} from '../types/game';
import { getEliminationReason } from '../state/gameReducer';
import { formatTime, parseTimeInput } from '../utils/time';

interface PlayerQuadrantProps {
  player: PlayerState;
  allPlayers: PlayerState[];
  settings: GameSettings;
  isActive: boolean;
  winner: PlayerState | null;
  rotated: boolean;
  onAdjustLife: (playerId: PlayerId, delta: number) => void;
  onAdjustCommanderDamage: (
    targetPlayerId: PlayerId,
    sourcePlayerId: PlayerId,
    delta: number
  ) => void;
  onAdjustTimer: (playerId: PlayerId, deltaMs: number) => void;
  onSetTimer: (playerId: PlayerId, remainingMs: number) => void;
  onSetActivePlayer: (playerId: PlayerId) => void;
  onEndTurn: () => void;
  onRenamePlayer: (playerId: PlayerId, name: string) => void;
}

const ELIMINATION_LABELS: Record<'life' | 'commander' | 'timeout', string> = {
  life: 'Defeated: 0 Life',
  commander: 'Defeated: 21 Commander Damage',
  timeout: 'Defeated: Time Expired',
};

export const PlayerQuadrant: React.FC<PlayerQuadrantProps> = ({
  player,
  allPlayers,
  settings,
  isActive,
  winner,
  rotated,
  onAdjustLife,
  onAdjustCommanderDamage,
  onAdjustTimer,
  onSetTimer,
  onSetActivePlayer,
  onEndTurn,
  onRenamePlayer,
}) => {
  const theme = getThemeById(player.themeId);
  const eliminationReason = getEliminationReason(player, settings);
  const isEliminated = eliminationReason !== null;
  const isWinner = winner?.id === player.id;

  // Name editing
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(player.name);

  // Manual timer adjustment popover
  const [timerPopoverOpen, setTimerPopoverOpen] = useState(false);
  const [timeDraft, setTimeDraft] = useState(formatTime(player.remainingMs));
  const [timeError, setTimeError] = useState<string | null>(null);

  // Transient life delta indicator
  const [lifeDelta, setLifeDelta] = useState(0);
  const prevLifeRef = useRef(player.life);
  const deltaTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    const diff = player.life - prevLifeRef.current;
    if (diff !== 0) {
      prevLifeRef.current = player.life;
      setLifeDelta((curr) => curr + diff);
      if (deltaTimeoutRef.current !== null) {
        window.clearTimeout(deltaTimeoutRef.current);
      }
      deltaTimeoutRef.current = window.setTimeout(() => {
        setLifeDelta(0);
      }, 1400);
    }
  }, [player.life]);

  useEffect(() => {
    return () => {
      if (deltaTimeoutRef.current !== null) {
        window.clearTimeout(deltaTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setNameDraft(player.name);
  }, [player.name]);

  const handleOpenTimerPopover = () => {
    setTimeDraft(formatTime(player.remainingMs));
    setTimeError(null);
    setTimerPopoverOpen((open) => !open);
  };

  const handleApplyExactTime = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedMs = parseTimeInput(timeDraft);
    if (parsedMs === null) {
      setTimeError('Use MM:SS (e.g. 09:30)');
      return;
    }
    onSetTimer(player.id, parsedMs);
    setTimeError(null);
    setTimerPopoverOpen(false);
  };

  const handleStepTimer = (deltaMs: number) => {
    onAdjustTimer(player.id, deltaMs);
    const nextMs = Math.max(0, player.remainingMs + deltaMs);
    setTimeDraft(formatTime(nextMs));
    setTimeError(null);
  };

  const commitName = () => {
    const trimmed = nameDraft.trim();
    if (trimmed) {
      onRenamePlayer(player.id, trimmed);
    } else {
      setNameDraft(player.name);
    }
    setEditingName(false);
  };

  // Order opponents clockwise starting after this player's seat
  const opponents = [1, 2, 3].map(
    (offset) => allPlayers[(player.seatIndex + offset) % allPlayers.length]
  );

  const timerClass = [
    'timer-btn',
    isActive && !isEliminated ? 'timer-btn--active' : '',
    player.remainingMs <= 15_000
      ? 'timer-btn--critical'
      : player.remainingMs <= 60_000
        ? 'timer-btn--warning'
        : '',
  ]
    .filter(Boolean)
    .join(' ');

  const quadrantClass = [
    'quadrant',
    `quadrant--seat-${player.seatIndex}`,
    rotated ? 'quadrant--rotated' : '',
    isActive && !isEliminated && !winner ? 'quadrant--active' : '',
    isEliminated ? 'quadrant--eliminated' : '',
    isWinner ? 'quadrant--winner' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const incrementMins = Math.round(settings.turnIncrementMs / 60_000);
  const incrementLabel =
    settings.turnIncrementMs % 60_000 === 0
      ? `+${incrementMins}:00`
      : `+${formatTime(settings.turnIncrementMs)}`;

  return (
    <section
      className={quadrantClass}
      data-testid={`quadrant-${player.id}`}
      data-rotated={rotated ? 'true' : 'false'}
      style={
        {
          '--player-accent': theme.accentHex,
          '--player-tint': theme.bgTint,
        } as React.CSSProperties
      }
      aria-label={`${player.name} quadrant`}
    >
      {/* Header: Name + Active Turn badge + Chess Clock */}
      <header className="quadrant__header">
        <div className="player-identity">
          <span className="player-dot" aria-hidden="true" />
          {editingName ? (
            <input
              type="text"
              className="player-name-input"
              aria-label={`Edit name for ${player.name}`}
              value={nameDraft}
              autoFocus
              maxLength={24}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitName();
                if (e.key === 'Escape') {
                  setNameDraft(player.name);
                  setEditingName(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="player-name-btn"
              title="Click to rename player"
              onClick={() => setEditingName(true)}
            >
              {player.name}
            </button>
          )}
          {isActive && !isEliminated && !winner && (
            <span className="active-pill">Active Turn</span>
          )}
        </div>

        <button
          type="button"
          className={timerClass}
          onClick={handleOpenTimerPopover}
          aria-label={`Adjust timer for ${player.name}, ${formatTime(player.remainingMs)}`}
          title="Click to manually adjust clock"
        >
          <Clock size={14} aria-hidden="true" />
          <span data-testid={`timer-${player.id}`}>
            {formatTime(player.remainingMs)}
          </span>
          <Pencil size={12} className="timer-edit-icon" aria-hidden="true" />
        </button>
      </header>

      {/* Inline Manual Timer Adjust Popover */}
      {timerPopoverOpen && (
        <div
          className="timer-popover"
          role="dialog"
          aria-label={`Edit timer for ${player.name}`}
        >
          <div className="timer-popover__head">
            <span>Adjust {player.name}&apos;s Clock</span>
            <button
              type="button"
              className="timer-popover__close"
              onClick={() => setTimerPopoverOpen(false)}
              aria-label="Close timer editor"
            >
              <X size={14} />
            </button>
          </div>

          <div className="timer-popover__grid">
            <button
              type="button"
              className="timer-step-btn"
              onClick={() => handleStepTimer(-180_000)}
            >
              -3m
            </button>
            <button
              type="button"
              className="timer-step-btn"
              onClick={() => handleStepTimer(-60_000)}
            >
              -1m
            </button>
            <button
              type="button"
              className="timer-step-btn"
              onClick={() => handleStepTimer(-10_000)}
            >
              -10s
            </button>
            <button
              type="button"
              className="timer-step-btn"
              onClick={() => handleStepTimer(180_000)}
            >
              +3m
            </button>
            <button
              type="button"
              className="timer-step-btn"
              onClick={() => handleStepTimer(60_000)}
            >
              +1m
            </button>
            <button
              type="button"
              className="timer-step-btn"
              onClick={() => handleStepTimer(10_000)}
            >
              +10s
            </button>
          </div>

          <form className="timer-popover__form" onSubmit={handleApplyExactTime}>
            <input
              type="text"
              className="timer-popover__input"
              aria-label={`Set exact time for ${player.name} (MM:SS)`}
              value={timeDraft}
              onChange={(e) => setTimeDraft(e.target.value)}
              placeholder="MM:SS"
            />
            <button type="submit" className="timer-popover__apply">
              Set
            </button>
          </form>

          {timeError && <div className="timer-popover__error">{timeError}</div>}

          {!isActive && !isEliminated && !winner && (
            <button
              type="button"
              className="timer-popover__make-active"
              onClick={() => {
                onSetActivePlayer(player.id);
                setTimerPopoverOpen(false);
              }}
            >
              Make Active Turn
            </button>
          )}
        </div>
      )}

      {/* Center: Life Total & +/- Controls */}
      <div className="life-section">
        <div className="life-btn-group">
          <button
            type="button"
            className="life-btn life-btn--step5"
            aria-label={`Decrease life by 5 for ${player.name}`}
            onClick={() => onAdjustLife(player.id, -5)}
          >
            -5
          </button>
          <button
            type="button"
            className="life-btn"
            aria-label={`Decrease life for ${player.name}`}
            onClick={() => onAdjustLife(player.id, -1)}
          >
            -
          </button>
        </div>

        <div className="life-readout">
          {lifeDelta !== 0 && (
            <span
              className={`life-delta-badge ${
                lifeDelta > 0 ? 'life-delta-badge--pos' : 'life-delta-badge--neg'
              }`}
            >
              {lifeDelta > 0 ? `+${lifeDelta}` : lifeDelta}
            </span>
          )}
          <span
            className={`life-value ${player.life <= 0 ? 'life-value--dead' : ''}`}
            data-testid={`life-${player.id}`}
          >
            {player.life}
          </span>
        </div>

        <div className="life-btn-group">
          <button
            type="button"
            className="life-btn"
            aria-label={`Increase life for ${player.name}`}
            onClick={() => onAdjustLife(player.id, 1)}
          >
            +
          </button>
          <button
            type="button"
            className="life-btn life-btn--step5"
            aria-label={`Increase life by 5 for ${player.name}`}
            onClick={() => onAdjustLife(player.id, 5)}
          >
            +5
          </button>
        </div>
      </div>

      {/* Commander Damage Received from Each Enemy Commander */}
      <div className="cmdr-section">
        <div className="cmdr-label">
          <span>Commander Damage ({settings.commanderLethalThreshold} Lethal)</span>
          <span>Also Reduces Life</span>
        </div>
        <div className="cmdr-grid">
          {opponents.map((enemy) => {
            const enemyTheme = getThemeById(enemy.themeId);
            const dmg = player.commanderDamage[enemy.id] ?? 0;
            const isLethal = dmg >= settings.commanderLethalThreshold;
            const isWarning =
              !isLethal && dmg >= settings.commanderLethalThreshold - 6;

            return (
              <div
                key={enemy.id}
                className={`cmdr-card ${
                  isLethal
                    ? 'cmdr-card--lethal'
                    : isWarning
                      ? 'cmdr-card--warning'
                      : ''
                }`}
              >
                <div className="cmdr-card__top">
                  <span
                    className="cmdr-source-dot"
                    style={{ backgroundColor: enemyTheme.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="cmdr-source-name" title={enemy.name}>
                    {enemy.name}
                  </span>
                </div>

                <div className="cmdr-card__controls">
                  <button
                    type="button"
                    className="cmdr-step-btn"
                    disabled={dmg <= 0}
                    aria-label={`Decrease commander damage from ${enemy.name} to ${player.name}`}
                    onClick={() =>
                      onAdjustCommanderDamage(player.id, enemy.id, -1)
                    }
                  >
                    -
                  </button>
                  <span
                    className={`cmdr-dmg-value ${
                      isLethal ? 'cmdr-dmg-value--lethal' : ''
                    }`}
                    data-testid={`cmdr-${player.id}-from-${enemy.id}`}
                  >
                    {dmg}
                  </span>
                  <button
                    type="button"
                    className="cmdr-step-btn"
                    aria-label={`Increase commander damage from ${enemy.name} to ${player.name}`}
                    onClick={() =>
                      onAdjustCommanderDamage(player.id, enemy.id, 1)
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer: End Turn or Elimination / Victory Banner */}
      <footer className="quadrant__footer">
        {isWinner ? (
          <div className="status-banner status-banner--winner">
            <Crown size={16} aria-hidden="true" />
            <span>Victory — Last Player Standing</span>
          </div>
        ) : isEliminated && eliminationReason ? (
          <div
            className="status-banner status-banner--eliminated"
            role="status"
          >
            {eliminationReason === 'commander' ? (
              <ShieldAlert size={16} aria-hidden="true" />
            ) : eliminationReason === 'timeout' ? (
              <RotateCcw size={16} aria-hidden="true" />
            ) : (
              <Skull size={16} aria-hidden="true" />
            )}
            <span>{ELIMINATION_LABELS[eliminationReason]}</span>
          </div>
        ) : isActive && !winner ? (
          <button
            type="button"
            className="end-turn-btn"
            onClick={onEndTurn}
            data-testid={`end-turn-${player.id}`}
          >
            <SkipForward size={16} aria-hidden="true" />
            <span>End Turn ({incrementLabel})</span>
          </button>
        ) : (
          <div className="status-banner status-banner--waiting">
            <span>Waiting for turn</span>
          </div>
        )}
      </footer>
    </section>
  );
};

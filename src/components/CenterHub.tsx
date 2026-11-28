import React, { useEffect, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Settings,
  Smartphone,
} from 'lucide-react';
import { PlayerState } from '../types/game';

interface CenterHubProps {
  turnNumber: number;
  isPaused: boolean;
  hasStarted: boolean;
  tabletopMode: boolean;
  winner: PlayerState | null;
  onTogglePause: () => void;
  onToggleTabletop: () => void;
  onOpenSettings: () => void;
  onResetGame: () => void;
}

export const CenterHub: React.FC<CenterHubProps> = ({
  turnNumber,
  isPaused,
  hasStarted,
  tabletopMode,
  winner,
  onTogglePause,
  onToggleTabletop,
  onOpenSettings,
  onResetGame,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  const handleResetClick = () => {
    if (!hasStarted || confirmReset) {
      setConfirmReset(false);
      onResetGame();
    } else {
      setConfirmReset(true);
    }
  };

  return (
    <div className="center-hub" role="toolbar" aria-label="Global game controls">
      <span className="hub-turn-badge" data-testid="turn-counter">
        Turn {turnNumber}
      </span>

      <button
        type="button"
        className={`hub-btn ${
          isPaused ? 'hub-btn--primary' : 'hub-btn--running'
        }`}
        onClick={onTogglePause}
        disabled={winner !== null}
        data-testid="global-pause-btn"
        aria-label={isPaused ? 'Resume timer' : 'Pause timer'}
      >
        {isPaused ? (
          <>
            <Play size={15} aria-hidden="true" />
            <span>{hasStarted ? 'Resume' : 'Start'}</span>
          </>
        ) : (
          <>
            <Pause size={15} aria-hidden="true" />
            <span>Pause</span>
          </>
        )}
      </button>

      <button
        type="button"
        className={`hub-btn hub-btn--icon ${
          tabletopMode ? 'hub-btn--active-toggle' : ''
        }`}
        onClick={onToggleTabletop}
        aria-pressed={tabletopMode}
        aria-label="Toggle tabletop orientation"
        title="Tabletop mode (rotates top 2 quadrants 180°)"
        data-testid="tabletop-toggle-btn"
      >
        <Smartphone size={16} aria-hidden="true" />
      </button>

      <button
        type="button"
        className="hub-btn hub-btn--icon"
        onClick={onOpenSettings}
        aria-label="Open match settings"
        title="Match settings"
        data-testid="open-settings-btn"
      >
        <Settings size={16} aria-hidden="true" />
      </button>

      <button
        type="button"
        className={`hub-btn ${
          confirmReset ? 'hub-btn--confirm' : 'hub-btn--icon'
        }`}
        onClick={handleResetClick}
        aria-label={confirmReset ? 'Confirm reset game' : 'Reset game'}
        title={confirmReset ? 'Click again to confirm reset' : 'New game'}
        data-testid="reset-game-btn"
      >
        <RotateCcw size={15} aria-hidden="true" />
        {confirmReset && <span>Reset?</span>}
      </button>
    </div>
  );
};

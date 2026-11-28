import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Settings,
} from 'lucide-react';
import { PlayerState } from '../types/game';

interface CenterHubProps {
  turnNumber: number;
  isPaused: boolean;
  hasStarted: boolean;
  winner: PlayerState | null;
  onTogglePause: () => void;
  onOpenSettings: () => void;
  onRequestReset: () => void;
}

export const CenterHub: React.FC<CenterHubProps> = ({
  turnNumber,
  isPaused,
  hasStarted,
  winner,
  onTogglePause,
  onOpenSettings,
  onRequestReset,
}) => {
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
        className="hub-btn hub-btn--icon"
        onClick={onRequestReset}
        aria-label="Reset game"
        title="New game"
        data-testid="reset-game-btn"
      >
        <RotateCcw size={15} aria-hidden="true" />
      </button>
    </div>
  );
};

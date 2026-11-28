import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import * as alerts from './utils/alerts';

describe('4-Player Commander Tracker App', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useRealTimers();
  });

  it('opens to settings on initial load with Save & New Game at top and bottom', () => {
    render(<App />);

    const dialog = screen.getByRole('dialog', { name: 'Match settings' });
    expect(dialog).toBeInTheDocument();

    const saveNewGameButtons = screen.getAllByRole('button', {
      name: 'Save & New Game',
    });
    expect(saveNewGameButtons).toHaveLength(2);

    // Submitting via the top Save & New Game button closes settings
    fireEvent.click(saveNewGameButtons[0]);
    expect(
      screen.queryByRole('dialog', { name: 'Match settings' })
    ).not.toBeInTheDocument();
  });

  it('renders 4 player quadrants starting at 40 life and 10:00 timers', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Close settings'));

    for (const id of ['p1', 'p2', 'p3', 'p4']) {
      expect(screen.getByTestId(`life-${id}`)).toHaveTextContent('40');
      expect(screen.getByTestId(`timer-${id}`)).toHaveTextContent('10:00');
    }
  });

  it('updates life totals with +/- buttons and triggers lethal commander damage at 21', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Close settings'));

    fireEvent.click(screen.getByLabelText('Increase life for Player 1'));
    expect(screen.getByTestId('life-p1')).toHaveTextContent('41');

    fireEvent.click(screen.getByLabelText('Decrease life for Player 1'));
    fireEvent.click(screen.getByLabelText('Decrease life for Player 1'));
    expect(screen.getByTestId('life-p1')).toHaveTextContent('39');

    const cmdrPlus = screen.getByLabelText(
      'Increase commander damage from Player 2 to Player 1'
    );
    for (let i = 0; i < 21; i++) {
      fireEvent.click(cmdrPlus);
    }

    expect(screen.getByTestId('cmdr-p1-from-p2')).toHaveTextContent('21');
    // Linked life: 39 - 21 = 18
    expect(screen.getByTestId('life-p1')).toHaveTextContent('18');
    expect(screen.getByText('Defeated: 21 Commander Damage')).toBeInTheDocument();
  });

  it('runs active clock on Start, freezes on Pause, and adds +3:00 on End Turn', () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.click(screen.getByLabelText('Close settings'));

    const pauseBtn = screen.getByTestId('global-pause-btn');
    expect(pauseBtn).toHaveTextContent('Start');

    // Start clock
    fireEvent.click(pauseBtn);
    expect(pauseBtn).toHaveTextContent('Pause');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('timer-p1')).toHaveTextContent('09:55');

    // Pause clock
    fireEvent.click(pauseBtn);
    expect(pauseBtn).toHaveTextContent('Resume');

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('timer-p1')).toHaveTextContent('09:55');

    // End turn adds +3:00 to p1 (12:55) and moves active turn to p2 (still Turn 1)
    fireEvent.click(screen.getByTestId('end-turn-p1'));
    expect(screen.getByTestId('timer-p1')).toHaveTextContent('12:55');
    expect(screen.getByTestId('end-turn-p2')).toBeInTheDocument();
    expect(screen.getByTestId('turn-counter')).toHaveTextContent('Turn 1');

    // Complete rotation through p2, p3, p4 back to p1 -> Turn 2
    fireEvent.click(screen.getByTestId('end-turn-p2'));
    fireEvent.click(screen.getByTestId('end-turn-p3'));
    expect(screen.getByTestId('turn-counter')).toHaveTextContent('Turn 1');
    fireEvent.click(screen.getByTestId('end-turn-p4'));
    expect(screen.getByTestId('end-turn-p1')).toBeInTheDocument();
    expect(screen.getByTestId('turn-counter')).toHaveTextContent('Turn 2');
  });

  it('allows manual timer adjustment and active-turn reassignment for misclicks', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Close settings'));

    // Open Player 2's manual timer popover
    fireEvent.click(screen.getByLabelText(/Adjust timer for Player 2/i));
    fireEvent.click(screen.getByRole('button', { name: '+1m' }));
    expect(screen.getByTestId('timer-p2')).toHaveTextContent('11:00');

    const exactInput = screen.getByLabelText(
      'Set exact time for Player 2 (MM:SS)'
    );
    fireEvent.change(exactInput, { target: { value: '08:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set' }));
    expect(screen.getByTestId('timer-p2')).toHaveTextContent('08:30');

    // Reopen and make Player 2 active
    fireEvent.click(screen.getByLabelText(/Adjust timer for Player 2/i));
    fireEvent.click(screen.getByRole('button', { name: 'Make Active Turn' }));
    expect(screen.getByTestId('end-turn-p2')).toBeInTheDocument();
  });

  it('applies tabletop rotations by default for 2, 3, 4, and 5 players without a toggle', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Close settings'));

    // No tabletop toggle button in center hub
    expect(screen.queryByTestId('tabletop-toggle-btn')).not.toBeInTheDocument();

    // 4-player default: p1 & p2 rotated 180°, p3 & p4 upright (0°)
    expect(screen.getByTestId('quadrant-p1')).toHaveAttribute('data-rotation', '180');
    expect(screen.getByTestId('quadrant-p2')).toHaveAttribute('data-rotation', '180');
    expect(screen.getByTestId('quadrant-p3')).toHaveAttribute('data-rotation', '0');
    expect(screen.getByTestId('quadrant-p4')).toHaveAttribute('data-rotation', '0');

    // 5-player: p1 & p2 180°, p3 & p4 0°, p5 90° on the side
    fireEvent.click(screen.getByTestId('open-settings-btn'));
    expect(screen.queryByText(/Tabletop Mode/i)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add player' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save & New Game' })[0]);
    expect(screen.getByTestId('quadrant-p1')).toHaveAttribute('data-rotation', '180');
    expect(screen.getByTestId('quadrant-p2')).toHaveAttribute('data-rotation', '180');
    expect(screen.getByTestId('quadrant-p3')).toHaveAttribute('data-rotation', '0');
    expect(screen.getByTestId('quadrant-p4')).toHaveAttribute('data-rotation', '0');
    expect(screen.getByTestId('quadrant-p5')).toHaveAttribute('data-rotation', '90');

    // 3-player: p1 180°, p2 0°, p3 90° on the side
    fireEvent.click(screen.getByTestId('open-settings-btn'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove player' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove player' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save & New Game' })[0]);
    expect(screen.getByTestId('quadrant-p1')).toHaveAttribute('data-rotation', '180');
    expect(screen.getByTestId('quadrant-p2')).toHaveAttribute('data-rotation', '0');
    expect(screen.getByTestId('quadrant-p3')).toHaveAttribute('data-rotation', '90');

    // 2-player: p1 180° (top), p2 0° (bottom)
    fireEvent.click(screen.getByTestId('open-settings-btn'));
    fireEvent.click(screen.getByRole('button', { name: 'Remove player' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Save & New Game' })[0]);
    expect(screen.getByTestId('quadrant-p1')).toHaveAttribute('data-rotation', '180');
    expect(screen.getByTestId('quadrant-p2')).toHaveAttribute('data-rotation', '0');
  });

  it('does not expose a toggle for linking commander damage to life in settings', () => {
    render(<App />);

    expect(
      screen.getByRole('dialog', { name: 'Match settings' })
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Link Commander Damage to Life/i)
    ).not.toBeInTheDocument();
  });

  it('asks for confirmation before resetting the game', () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText('Close settings'));

    fireEvent.click(screen.getByLabelText('Decrease life by 5 for Player 1'));
    expect(screen.getByTestId('life-p1')).toHaveTextContent('35');

    fireEvent.click(screen.getByTestId('reset-game-btn'));
    expect(
      screen.getByRole('dialog', { name: 'Confirm reset game' })
    ).toBeInTheDocument();
    expect(
      screen.getByText('Are you sure you want to reset?')
    ).toBeInTheDocument();

    // Clicking No cancels without resetting
    fireEvent.click(screen.getByRole('button', { name: 'No' }));
    expect(
      screen.queryByRole('dialog', { name: 'Confirm reset game' })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('life-p1')).toHaveTextContent('35');

    // Clicking Yes resets the game
    fireEvent.click(screen.getByTestId('reset-game-btn'));
    fireEvent.click(screen.getByRole('button', { name: 'Yes' }));
    expect(
      screen.queryByRole('dialog', { name: 'Confirm reset game' })
    ).not.toBeInTheDocument();
    expect(screen.getByTestId('life-p1')).toHaveTextContent('40');
    expect(screen.getByTestId('timer-p1')).toHaveTextContent('10:00');
  });

  it('toggles Randomize 1st Player to hide 1st radios and randomly pick starting seat', () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0.6); // floor(0.6 * 4) = 2 (Player 3)
    try {
      render(<App />);

      // Initially unchecked: 4 "1st" radio buttons are visible
      expect(screen.getAllByRole('radio')).toHaveLength(4);

      const randomizeToggle = screen.getByLabelText(/Randomize 1st Player/i);
      expect(randomizeToggle).not.toBeChecked();

      // Enable Randomize 1st Player -> hides "1st" radio buttons
      fireEvent.click(randomizeToggle);
      expect(randomizeToggle).toBeChecked();
      expect(screen.queryAllByRole('radio')).toHaveLength(0);

      // Starting a new game picks Player 3 (index 2)
      fireEvent.click(
        screen.getAllByRole('button', { name: 'Save & New Game' })[0]
      );
      expect(screen.getByTestId('end-turn-p3')).toBeInTheDocument();

      // Reopen settings, uncheck Randomize 1st Player, and manually pick Player 2
      fireEvent.click(screen.getByTestId('open-settings-btn'));
      fireEvent.click(screen.getByLabelText(/Randomize 1st Player/i));
      const radios = screen.getAllByRole('radio');
      expect(radios).toHaveLength(4);
      fireEvent.click(radios[1]);
      fireEvent.click(
        screen.getAllByRole('button', { name: 'Save & New Game' })[1]
      );
      expect(screen.getByTestId('end-turn-p2')).toBeInTheDocument();
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('adds and removes players in settings between 2 and 5 players', () => {
    render(<App />);

    const addBtn = screen.getByRole('button', { name: 'Add player' });

    // Start at 4 players -> add 5th -> add button disables at max 5
    expect(screen.getByLabelText('Player 4 name')).toBeInTheDocument();
    fireEvent.click(addBtn);
    expect(screen.getByLabelText('Player 5 name')).toBeInTheDocument();
    expect(addBtn).toBeDisabled();

    // Start game with 5 players -> 5 quadrants and 4 enemy commander cards for p1
    fireEvent.click(
      screen.getAllByRole('button', { name: 'Save & New Game' })[0]
    );
    expect(screen.getByTestId('quadrant-p5')).toBeInTheDocument();
    expect(screen.getByTestId('cmdr-p1-from-p5')).toBeInTheDocument();

    // Reopen settings and remove down to minimum 2 players
    fireEvent.click(screen.getByTestId('open-settings-btn'));
    const removeBtn2 = screen.getByRole('button', { name: 'Remove player' });
    fireEvent.click(removeBtn2);
    fireEvent.click(removeBtn2);
    fireEvent.click(removeBtn2);
    expect(screen.queryByLabelText('Player 3 name')).not.toBeInTheDocument();
    expect(removeBtn2).toBeDisabled();

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Save & New Game' })[0]
    );
    expect(screen.getByTestId('quadrant-p1')).toBeInTheDocument();
    expect(screen.getByTestId('quadrant-p2')).toBeInTheDocument();
    expect(screen.queryByTestId('quadrant-p3')).not.toBeInTheDocument();
    expect(screen.getByTestId('cmdr-p1-from-p2')).toBeInTheDocument();
  });

  it('toggles Resign on time expiry with dynamic flavor text and dings, vibrates, and flashes on expiry', () => {
    vi.useFakeTimers();
    const dingSpy = vi.spyOn(alerts, 'playTimeoutDing').mockImplementation(() => {});
    const vibrateSpy = vi.spyOn(alerts, 'vibrateOnTimeout').mockImplementation(() => {});

    try {
      render(<App />);

      const toggle = screen.getByLabelText(/Resign on time expiry/i);
      expect(toggle).toBeChecked();
      expect(
        screen.getByText(/eliminates the player from the game/i)
      ).toBeInTheDocument();

      // Toggle off -> flavor text updates
      fireEvent.click(toggle);
      expect(toggle).not.toBeChecked();
      expect(
        screen.getByText(/immediately ends the player's turn without eliminating them/i)
      ).toBeInTheDocument();

      // Set clock to 1 minute and start game
      fireEvent.change(screen.getByLabelText(/Clock \(Minutes\)/i), {
        target: { value: '1' },
      });
      fireEvent.click(
        screen.getAllByRole('button', { name: 'Save & New Game' })[0]
      );

      // Start clock and expire Player 1's 1:00 timer
      fireEvent.click(screen.getByTestId('global-pause-btn'));
      act(() => {
        vi.advanceTimersByTime(60_100);
      });

      expect(dingSpy).toHaveBeenCalledTimes(1);
      expect(vibrateSpy).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('timeout-flash')).toBeInTheDocument();

      // Player 1 did NOT resign and turn passed to Player 2
      expect(
        screen.queryByText('Defeated: Time Expired')
      ).not.toBeInTheDocument();
      expect(screen.getByTestId('end-turn-p2')).toBeInTheDocument();

      // Flash disappears after brief timeout
      act(() => {
        vi.advanceTimersByTime(700);
      });
      expect(screen.queryByTestId('timeout-flash')).not.toBeInTheDocument();
    } finally {
      dingSpy.mockRestore();
      vibrateSpy.mockRestore();
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  gameReducer,
  getEliminationReason,
  getWinner,
  isPlayerAlive,
} from './gameReducer';

describe('gameReducer', () => {
  it('initializes 4 players with 40 life, 10:00 timer, 0 commander damage, paused', () => {
    const state = createInitialGameState();
    expect(state.players).toHaveLength(4);
    expect(state.isPaused).toBe(true);
    expect(state.turnNumber).toBe(1);
    expect(state.activePlayerIndex).toBe(0);

    for (const player of state.players) {
      expect(player.life).toBe(40);
      expect(player.remainingMs).toBe(600_000);
      expect(player.commanderDamage).toEqual({
        p1: 0,
        p2: 0,
        p3: 0,
        p4: 0,
        p5: 0,
      });
      expect(isPlayerAlive(player, state.settings)).toBe(true);
    }
  });

  it('adjusts life totals and eliminates/revives at 0 life', () => {
    let state = createInitialGameState();
    state = gameReducer(state, { type: 'ADJUST_LIFE', playerId: 'p1', delta: -40 });
    expect(state.players[0].life).toBe(0);
    expect(getEliminationReason(state.players[0], state.settings)).toBe('life');
    // Active player was p1, so turn shifts to p2
    expect(state.activePlayerIndex).toBe(1);

    // Undo misclick
    state = gameReducer(state, { type: 'ADJUST_LIFE', playerId: 'p1', delta: 1 });
    expect(state.players[0].life).toBe(1);
    expect(isPlayerAlive(state.players[0], state.settings)).toBe(true);
  });

  it('tracks commander damage per enemy commander with 21 lethal threshold', () => {
    // Give p1 extra life so 20+20 linked damage leaves them above 0 life
    let state = createInitialGameState({ startingLife: 50 });

    // 20 from p2 + 20 from p3 is NOT lethal (must be 21 from a single commander)
    state = gameReducer(state, {
      type: 'ADJUST_COMMANDER_DAMAGE',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p2',
      delta: 20,
    });
    state = gameReducer(state, {
      type: 'ADJUST_COMMANDER_DAMAGE',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p3',
      delta: 20,
    });
    expect(state.players[0].life).toBe(10);
    expect(isPlayerAlive(state.players[0], state.settings)).toBe(true);

    // 21st damage from p2 is lethal even though life is still > 0
    state = gameReducer(state, {
      type: 'ADJUST_COMMANDER_DAMAGE',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p2',
      delta: 1,
    });
    expect(state.players[0].life).toBe(9);
    expect(getEliminationReason(state.players[0], state.settings)).toBe('commander');
  });

  it('links commander damage to life total by default and clamps at 0', () => {
    let state = createInitialGameState();

    // Decrementing from 0 should not change life
    state = gameReducer(state, {
      type: 'ADJUST_COMMANDER_DAMAGE',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p2',
      delta: -1,
    });
    expect(state.players[0].life).toBe(40);
    expect(state.players[0].commanderDamage.p2).toBe(0);

    // +5 commander damage reduces life by 5
    state = gameReducer(state, {
      type: 'ADJUST_COMMANDER_DAMAGE',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p2',
      delta: 5,
    });
    expect(state.players[0].commanderDamage.p2).toBe(5);
    expect(state.players[0].life).toBe(35);

    // -2 commander damage restores 2 life
    state = gameReducer(state, {
      type: 'ADJUST_COMMANDER_DAMAGE',
      targetPlayerId: 'p1',
      sourcePlayerId: 'p2',
      delta: -2,
    });
    expect(state.players[0].commanderDamage.p2).toBe(3);
    expect(state.players[0].life).toBe(37);
  });

  it('adds +3:00 on End Turn, skips eliminated players, and increments turn only after a full rotation', () => {
    let state = createInitialGameState();
    // Eliminate p2
    state = gameReducer(state, { type: 'ADJUST_LIFE', playerId: 'p2', delta: -40 });
    expect(state.activePlayerIndex).toBe(0);
    expect(state.turnNumber).toBe(1);

    // p1 -> p3 (still Turn 1)
    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.players[0].remainingMs).toBe(780_000);
    expect(state.activePlayerIndex).toBe(2);
    expect(state.turnNumber).toBe(1);

    // p3 -> p4 (still Turn 1)
    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.activePlayerIndex).toBe(3);
    expect(state.turnNumber).toBe(1);

    // p4 -> p1 (full rotation completed -> Turn 2)
    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.activePlayerIndex).toBe(0);
    expect(state.turnNumber).toBe(2);
  });

  it('tracks full table rotations with custom starting seat and even if starting player is eliminated', () => {
    let state = createInitialGameState();
    // Reset with Seat 3 (index 2, p3) starting first
    state = gameReducer(state, { type: 'RESET_GAME', startingPlayerIndex: 2 });
    expect(state.activePlayerIndex).toBe(2);
    expect(state.turnNumber).toBe(1);

    // p3 -> p4 -> p1 -> p2: all Turn 1
    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.activePlayerIndex).toBe(3);
    expect(state.turnNumber).toBe(1);

    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.activePlayerIndex).toBe(0);
    expect(state.turnNumber).toBe(1);

    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.activePlayerIndex).toBe(1);
    expect(state.turnNumber).toBe(1);

    // Eliminate the original starting player (p3) during p2's turn
    state = gameReducer(state, { type: 'ADJUST_LIFE', playerId: 'p3', delta: -40 });

    // p2 -> p4 crosses the starting seat (p3), completing the round -> Turn 2
    state = gameReducer(state, { type: 'END_TURN' });
    expect(state.activePlayerIndex).toBe(3);
    expect(state.turnNumber).toBe(2);
  });

  it('pauses timer ticks, eliminates on timeout, and detects last player standing', () => {
    let state = createInitialGameState();

    // Paused: tick does nothing
    state = gameReducer(state, { type: 'TICK_TIMER', elapsedMs: 5000 });
    expect(state.players[0].remainingMs).toBe(600_000);

    // Unpause and tick down
    state = gameReducer(state, { type: 'TOGGLE_PAUSE' });
    expect(state.isPaused).toBe(false);
    state = gameReducer(state, { type: 'TICK_TIMER', elapsedMs: 5000 });
    expect(state.players[0].remainingMs).toBe(595_000);

    // Tick p1 to timeout
    state = gameReducer(state, { type: 'TICK_TIMER', elapsedMs: 595_000 });
    expect(state.players[0].remainingMs).toBe(0);
    expect(getEliminationReason(state.players[0], state.settings)).toBe('timeout');
    expect(state.activePlayerIndex).toBe(1);

    // Eliminate p2 and p3 -> p4 wins and clock pauses
    state = gameReducer(state, { type: 'ADJUST_LIFE', playerId: 'p2', delta: -40 });
    state = gameReducer(state, { type: 'ADJUST_LIFE', playerId: 'p3', delta: -40 });
    expect(getWinner(state)?.id).toBe('p4');
    expect(state.isPaused).toBe(true);
  });

  it('supports manual timer adjustments and revives from accidental timeout', () => {
    let state = createInitialGameState();
    state = gameReducer(state, { type: 'TOGGLE_PAUSE' });
    state = gameReducer(state, { type: 'TICK_TIMER', elapsedMs: 600_000 });
    expect(getEliminationReason(state.players[0], state.settings)).toBe('timeout');

    // Add 1 minute back to p1
    state = gameReducer(state, {
      type: 'ADJUST_PLAYER_TIMER',
      playerId: 'p1',
      deltaMs: 60_000,
    });
    expect(state.players[0].remainingMs).toBe(60_000);
    expect(isPlayerAlive(state.players[0], state.settings)).toBe(true);

    // Set exact time and reassign active turn back to p1
    state = gameReducer(state, {
      type: 'SET_PLAYER_TIMER',
      playerId: 'p1',
      remainingMs: 300_000,
    });
    state = gameReducer(state, { type: 'SET_ACTIVE_PLAYER', playerId: 'p1' });
    expect(state.players[0].remainingMs).toBe(300_000);
    expect(state.activePlayerIndex).toBe(0);
  });

  it('ends turn without resigning when resignOnTimeout is false and bumps timeoutAlertSeq', () => {
    let state = createInitialGameState({ resignOnTimeout: false });
    state = gameReducer(state, { type: 'TOGGLE_PAUSE' });

    // Tick p1 down to 0
    state = gameReducer(state, { type: 'TICK_TIMER', elapsedMs: 600_000 });
    expect(state.timeoutAlertSeq).toBe(1);
    expect(isPlayerAlive(state.players[0], state.settings)).toBe(true);
    expect(getEliminationReason(state.players[0], state.settings)).toBeNull();
    // Turn passed to p2 and p1 got post-turn +3:00 increment
    expect(state.activePlayerIndex).toBe(1);
    expect(state.players[0].remainingMs).toBe(180_000);
  });
});

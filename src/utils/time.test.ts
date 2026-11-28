import { describe, expect, it } from 'vitest';
import { formatTime, parseTimeInput } from './time';

describe('time utilities', () => {
  it('formats milliseconds as MM:SS with ceiling seconds', () => {
    expect(formatTime(0)).toBe('00:00');
    expect(formatTime(-500)).toBe('00:00');
    expect(formatTime(1)).toBe('00:01');
    expect(formatTime(1000)).toBe('00:01');
    expect(formatTime(59_001)).toBe('01:00');
    expect(formatTime(600_000)).toBe('10:00');
    expect(formatTime(780_000)).toBe('13:00');
  });

  it('parses valid MM:SS strings and rejects invalid inputs', () => {
    expect(parseTimeInput('10:00')).toBe(600_000);
    expect(parseTimeInput('0:45')).toBe(45_000);
    expect(parseTimeInput('12:05')).toBe(725_000);
    expect(parseTimeInput('00:00')).toBe(0);

    expect(parseTimeInput('10:60')).toBeNull();
    expect(parseTimeInput('abc')).toBeNull();
    expect(parseTimeInput('10')).toBeNull();
    expect(parseTimeInput('-1:00')).toBeNull();
  });
});

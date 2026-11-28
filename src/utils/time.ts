/**
 * Format milliseconds as MM:SS (ceiling seconds so 00:01 holds until 0ms).
 */
export function formatTime(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped === 0) {
    return '00:00';
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Parse a "MM:SS" string into milliseconds. Returns null if invalid.
 */
export function parseTimeInput(raw: string): number | null {
  const trimmed = raw.trim();
  const match = /^(\d{1,3}):([0-5]\d)$/.exec(trimmed);
  if (!match) {
    return null;
  }
  const minutes = Number(match[1]);
  const seconds = Number(match[2]);
  if (!Number.isFinite(minutes) || !Number.isFinite(seconds)) {
    return null;
  }
  return (minutes * 60 + seconds) * 1000;
}

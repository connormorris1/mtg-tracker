let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const Ctor =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) {
    return null;
  }
  if (!sharedAudioContext) {
    sharedAudioContext = new Ctor();
  }
  return sharedAudioContext;
}

/**
 * Unlock/resume Web Audio on a user gesture so async timer alerts can play on mobile.
 */
export function unlockAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  } catch {
    // Ignore in environments without Web Audio support.
  }
}

/**
 * Play a crisp bell "ding" using the Web Audio API (no external audio assets).
 */
export function playTimeoutDing(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) {
      return;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.35, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    gain.connect(ctx.destination);

    const fundamental = ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(880, now);
    fundamental.connect(gain);
    fundamental.start(now);
    fundamental.stop(now + 0.75);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(0.0001, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.14, now + 0.01);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    overtoneGain.connect(ctx.destination);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(1760, now);
    overtone.connect(overtoneGain);
    overtone.start(now);
    overtone.stop(now + 0.45);
  } catch {
    // Ignore audio errors in unsupported environments.
  }
}

export function vibrateOnTimeout(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([220, 100, 220]);
    }
  } catch {
    // Ignore vibration errors in unsupported browsers.
  }
}

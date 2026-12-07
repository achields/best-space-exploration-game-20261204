// Sound, synthesized live with WebAudio: no audio files, nothing fetched. A few short
// blips and sweeps for scanning, discovery, shots, hits and the warp. Sound starts only
// after the player's first gesture, and M mutes it.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, ctx.currentTime);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + duration);
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + duration);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  function play(name) {
    if (muted) return;
    if (name === 'scan') tone(880, 0.12, 'sine', 0.08, 1320);
    else if (name === 'discover') { tone(523, 0.14, 'triangle', 0.12); setTimeout(() => tone(784, 0.2, 'triangle', 0.12), 110); }
    else if (name === 'shoot') tone(720, 0.07, 'square', 0.045, 320);
    else if (name === 'hit') tone(160, 0.18, 'sawtooth', 0.1, 60);
    else if (name === 'pickup') tone(1046, 0.1, 'sine', 0.09, 1568);
    else if (name === 'dock') { tone(392, 0.12, 'sine', 0.09); setTimeout(() => tone(523, 0.16, 'sine', 0.09), 120); }
    else if (name === 'warn') tone(220, 0.25, 'square', 0.07, 180);
    else if (name === 'warp') { tone(220, 0.7, 'sine', 0.12, 1760); }
    else if (name === 'gameover') { tone(330, 0.5, 'triangle', 0.12, 82); }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { play, unlock, toggleMute, get muted() { return muted; } };
}

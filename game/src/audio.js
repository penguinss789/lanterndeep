// Every sound is synthesised with WebAudio — no audio files, no network.
// A soft step, a key chime, a star sparkle, a warden thud, a clear fanfare.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const start = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(amp).connect(ac.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  const sounds = {
    step: () => tone(150 + Math.random() * 40, 0.05, 'triangle', 0.018),
    star: () => { tone(1318, 0.14, 'sine', 0.09); tone(1975, 0.2, 'sine', 0.07, 0.06); },
    key: () => { tone(880, 0.16, 'triangle', 0.12); tone(1174, 0.22, 'triangle', 0.11, 0.09); tone(1568, 0.3, 'sine', 0.09, 0.18); },
    compass: () => tone(659, 0.35, 'sine', 0.08, 0, 990),
    flare: () => tone(392, 0.4, 'sawtooth', 0.035, 0, 1568),
    sealed: () => tone(196, 0.25, 'square', 0.05),
    turnstone: () => { tone(98, 0.5, 'sawtooth', 0.07, 0, 147); tone(294, 0.35, 'triangle', 0.08, 0.18); },
    caught: () => { tone(110, 0.45, 'sawtooth', 0.14, 0, 55); tone(220, 0.3, 'triangle', 0.1, 0.05, 110); },
    clear: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, 'triangle', 0.11, i * 0.11)),
    click: () => tone(740, 0.07, 'triangle', 0.06),
  };

  return {
    play(name) {
      if (sounds[name]) sounds[name]();
    },
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}

// VOID SWARM — audio.js
// Synthesised WebAudio sound effects — no audio files, everything is built
// from oscillators and noise buffers at runtime. M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  // A quiet pulsing bass line that keeps the arena humming.
  const BASS_LINE = [55, 0, 65.4, 0, 49, 0, 58.3, 73.4];
  function startMusic() {
    if (musicTimer || muted) return;
    ensure();
    musicTimer = setInterval(() => {
      if (muted) return;
      const f = BASS_LINE[musicStep % BASS_LINE.length];
      musicStep++;
      if (f) tone(f, 0.22, 'triangle', 0.05);
    }, 190);
  }
  function stopMusic() {
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }

  return {
    unlock() { ensure(); startMusic(); },
    toggleMute() {
      muted = !muted;
      if (muted) stopMusic(); else startMusic();
      return muted;
    },
    get muted() { return muted; },
    laser() { tone(880 + Math.random() * 220, 0.09, 'square', 0.045, 220); },
    explosion(big) {
      noise(big ? 0.55 : 0.3, big ? 0.32 : 0.2, big ? 900 : 1600);
      tone(big ? 160 : 220, big ? 0.5 : 0.28, 'sawtooth', 0.12, 40);
    },
    hit() { tone(200, 0.12, 'sawtooth', 0.14, 60); noise(0.12, 0.12, 2400); },
    pickup() { tone(660, 0.1, 'sine', 0.12, 990); tone(990, 0.14, 'sine', 0.1, 1320); },
    comboUp(mult) {
      // Rising arpeggio step each time the multiplier climbs.
      const base = 520 + mult * 60;
      tone(base, 0.08, 'square', 0.06, base * 1.5);
    },
    graze() { tone(1560, 0.06, 'sine', 0.05, 2100); },
    waveHorn() {
      tone(220, 0.35, 'sawtooth', 0.09, 330);
      tone(330, 0.35, 'sawtooth', 0.07, 440);
    },
    gameOver() {
      tone(392, 0.3, 'triangle', 0.14, 370);
      setTimeout(() => tone(311, 0.3, 'triangle', 0.14, 290), 280);
      setTimeout(() => tone(233, 0.7, 'triangle', 0.16, 110), 560);
    },
    bomb() { noise(0.8, 0.35, 500); tone(90, 0.8, 'sine', 0.2, 28); },
  };
}

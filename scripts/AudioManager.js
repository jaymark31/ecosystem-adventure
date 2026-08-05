/* =====================================================================
   AudioManager
   Synthesises all sound effects, ambient loops and background music using
   the Web Audio API — no external audio files required.

   The manager is a singleton module. It must be initialised after a user
   gesture (browser autoplay policy), which the UI ensures on first click.
   ===================================================================== */

import GameState from "./GameState.js";

// Note frequencies (Hz)
const N = {
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0,
  B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99,
  A5: 880.0, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.5,
  G3: 196.0, A3: 220.0, B3: 246.94, C3: 130.81, E3: 164.81, F3: 174.61, D3: 146.83,
  R: 0, // rest
};

// Melody definitions: [bass, bass, ...] and melody note arrays.
// 'R' is a rest. Both are stepped in parallel.
const MUSIC = {
  menu: {
    bpm: 84,
    swing: 0.02,
    bass: [N.C3, N.G3, N.A3, N.E3],
    melody: [N.C4, N.E4, N.G4, N.A4, N.G4, N.E4, N.D4, N.R, N.C4, N.E4, N.G4, N.C5, N.A4, N.G4, N.E4, N.R],
  },
  forest: {
    bpm: 88,
    bass: [N.C3, N.G3, N.A3, N.E3],
    melody: [N.E4, N.G4, N.A4, N.C5, N.A4, N.G4, N.E4, N.R, N.G4, N.A4, N.C5, N.D5, N.C5, N.A4, N.G4, N.R],
  },
  ocean: {
    bpm: 76,
    bass: [N.A3, N.E3, N.F3, N.C3],
    melody: [N.A4, N.C5, N.E5, N.F5, N.E5, N.C5, N.A4, N.R, N.C5, N.A4, N.F4, N.G4, N.A4, N.R, N.R, N.R],
  },
  grassland: {
    bpm: 96,
    bass: [N.G3, N.D3, N.E3, N.C3],
    melody: [N.G4, N.B4, N.D5, N.E5, N.D5, N.B4, N.G4, N.R, N.E4, N.G4, N.B4, N.D5, N.E5, N.D5, N.B4, N.R],
  },
  wetland: {
    bpm: 80,
    bass: [N.D3, N.A3, N.F3, N.C3],
    melody: [N.F4, N.A4, N.D5, N.F5, N.D5, N.A4, N.F4, N.R, N.E4, N.G4, N.B4, N.D5, N.C5, N.A4, N.F4, N.R],
  },
  mountain: {
    bpm: 72,
    bass: [N.E3, N.C3, N.G3, N.D3],
    melody: [N.E5, N.C5, N.A4, N.C5, N.E5, N.G5, N.E5, N.R, N.D5, N.B4, N.G4, N.B4, N.D5, N.F5, N.D5, N.R],
  },
  victory: {
    bpm: 108,
    bass: [N.C3, N.G3, N.A3, N.F3],
    melody: [N.C4, N.E4, N.G4, N.C5, N.G4, N.C5, N.E5, N.G5, N.E5, N.C5, N.A4, N.F4, N.G4, N.R, N.R, N.R],
  },
  gameover: {
    bpm: 60,
    bass: [N.A3, N.F3, N.D3, N.A2],
    melody: [N.A4, N.G4, N.F4, N.E4, N.D4, N.C4, N.R, N.R, N.A4, N.G4, N.F4, N.E4, N.D4, N.C4, N.R, N.R],
  },
};

export default class AudioManager {
  static ctx = null;
  static master = null;
  static musicGain = null;
  static sfxGain = null;
  static ambGain = null;
  static noiseBuf = null;
  static musicTimer = null;
  static musicTheme = null;
  static ambNodes = [];
  static _fadeTimeouts = [];

  /** Initialise the audio graph. Safe to call multiple times. */
  static init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambGain = this.ctx.createGain();
    this.musicGain.connect(this.master);
    this.sfxGain.connect(this.master);
    this.ambGain.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.applyVolumes();
    // cache a white-noise buffer
    const len = this.ctx.sampleRate * 2;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  /** Resume context if suspended (needed on some browsers). */
  static unlock() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }

  /** Re-read volume settings from GameState (master · channel). */
  static applyVolumes() {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const s = GameState.settings;
    const master = typeof s.masterVolume === "number" ? s.masterVolume : 1;
    this.master.gain.setTargetAtTime(master, now, 0.05);
    // Leave the music bus alone while it is crossfading between themes.
    if (this.musicTheme) this.musicGain.gain.setTargetAtTime(this._musicVol(), now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this._sfxVol(), now, 0.05);
    this.ambGain.gain.setTargetAtTime((s.music || 0.55) * 0.5 * master, now, 0.05);
  }

  /** Target volume for the music bus (master × music). */
  static _musicVol() {
    const s = GameState.settings;
    const master = typeof s.masterVolume === "number" ? s.masterVolume : 1;
    return (s.music || 0.55) * 0.6 * master;
  }

  /** Target volume for the sfx bus (master × sfx). */
  static _sfxVol() {
    const s = GameState.settings;
    const master = typeof s.masterVolume === "number" ? s.masterVolume : 1;
    return (s.sfx || 0.8) * master;
  }

  // ------------------------------------------------------------------
  // Low-level tone / noise helpers
  // ------------------------------------------------------------------
  static tone(freq, dur, type = "sine", vol = 0.3, freqEnd = null, delay = 0, dest = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  static noise(dur, vol = 0.3, filterType = "lowpass", freq = 1000, delay = 0, dest = null) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g);
    g.connect(dest || this.sfxGain);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // ------------------------------------------------------------------
  // Sound effects
  // ------------------------------------------------------------------
  static sfx(name) {
    if (!this.ctx) return;
    switch (name) {
      case "click":
        this.tone(500, 0.08, "square", 0.12, 400);
        break;
      case "hover":
        this.tone(700, 0.06, "sine", 0.08, 900);
        break;
      case "collect":
        this.tone(880, 0.1, "sine", 0.25, 1100);
        this.tone(1320, 0.14, "sine", 0.2, 1650, 0.07);
        break;
      case "plant":
        this.tone(523, 0.12, "triangle", 0.25, 660);
        this.tone(660, 0.12, "triangle", 0.22, 784, 0.09);
        this.tone(784, 0.2, "triangle", 0.2, 1046, 0.18);
        break;
      case "rescue":
        this.tone(523, 0.1, "sine", 0.24);
        this.tone(659, 0.1, "sine", 0.24, null, 0.08);
        this.tone(784, 0.1, "sine", 0.24, null, 0.16);
        this.tone(1046, 0.22, "sine", 0.24, null, 0.24);
        break;
      case "clean":
        this.noise(0.5, 0.2, "highpass", 900);
        this.tone(300, 0.4, "sine", 0.12, 900, 0.05);
        break;
      case "damage":
        this.tone(220, 0.3, "sawtooth", 0.3, 90);
        this.noise(0.2, 0.2, "lowpass", 400);
        break;
      case "step":
        this.noise(0.06, 0.05, "lowpass", 300);
        break;
      case "fanfare":
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, "triangle", 0.25, null, i * 0.14));
        break;
      case "quiz_ok":
        this.tone(659, 0.12, "triangle", 0.28);
        this.tone(880, 0.18, "triangle", 0.28, null, 0.1);
        break;
      case "quiz_bad":
        this.tone(330, 0.25, "square", 0.18, 220);
        this.tone(220, 0.3, "square", 0.16, 165, 0.12);
        break;
      case "levelup":
        [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.26, null, i * 0.09));
        this.noise(0.4, 0.1, "highpass", 2000, 0.35);
        break;
      case "gameover":
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.4, "sawtooth", 0.2, null, i * 0.3));
        break;
      case "achievement":
        this.tone(784, 0.1, "sine", 0.25);
        this.tone(988, 0.1, "sine", 0.25, null, 0.08);
        this.tone(1175, 0.25, "sine", 0.25, null, 0.16);
        break;
      case "mission_ok":
        this.tone(659, 0.12, "triangle", 0.26);
        this.tone(988, 0.18, "triangle", 0.26, null, 0.09);
        break;
      case "talk":
        this.noise(0.06, 0.03, "bandpass", 900);
        this.tone(440, 0.05, "square", 0.06, 300);
        break;
      case "read":
        this.tone(600, 0.09, "triangle", 0.16, 700);
        this.tone(800, 0.11, "triangle", 0.14, 900, 0.08);
        this.noise(0.06, 0.05, "highpass", 1800, 0.04);
        break;
      case "bin":
        this.noise(0.18, 0.12, "lowpass", 500);
        this.tone(180, 0.2, "sine", 0.2, 120);
        break;
      case "chest":
        this.tone(392, 0.08, "square", 0.2, 260);
        this.tone(523, 0.1, "square", 0.2, 330, 0.08);
        this.tone(784, 0.3, "triangle", 0.22, 1046, 0.16);
        break;
      case "radio":
        this.tone(1200, 0.08, "square", 0.1, 900);
        this.tone(1500, 0.08, "square", 0.1, 1100, 0.12);
        this.tone(1800, 0.1, "square", 0.1, 1400, 0.24);
        this.noise(0.25, 0.05, "highpass", 2200, 0.28);
        break;
      case "splash":
        this.noise(0.35, 0.25, "lowpass", 700);
        this.tone(220, 0.25, "sine", 0.12, 90, 0.03);
        break;
      case "wind":
        this.noise(0.9, 0.08, "bandpass", 400);
        this.noise(1.4, 0.05, "highpass", 1200, 0.2);
        break;
      case "bird":
        this.tone(2400, 0.06, "sine", 0.12, 3000);
        this.tone(2000, 0.05, "sine", 0.1, 2600, 0.08);
        this.tone(2800, 0.09, "sine", 0.1, 3400, 0.15);
        break;
      case "insect":
        this.tone(4400, 0.3, "square", 0.035, 4400);
        this.tone(4800, 0.3, "square", 0.025, 4800, 0.06);
        break;
      case "animal":
        this.tone(330, 0.25, "triangle", 0.16, 260);
        this.tone(220, 0.3, "triangle", 0.12, 180, 0.2);
        break;
      case "frog":
        this.tone(220, 0.14, "square", 0.14, 150);
        this.tone(260, 0.12, "square", 0.12, 170, 0.18);
        this.tone(200, 0.16, "square", 0.1, 140, 0.34);
        break;
      case "duck":
        this.tone(480, 0.07, "square", 0.14, 320);
        this.tone(420, 0.09, "square", 0.12, 260, 0.09);
        break;
      case "waterfall":
        this.noise(1.2, 0.35, "bandpass", 650);
        this.noise(1.8, 0.18, "lowpass", 900, 0.1);
        break;
      case "rockfall":
        this.tone(120, 0.35, "sawtooth", 0.28, 60);
        this.noise(0.5, 0.3, "lowpass", 300);
        this.noise(0.6, 0.2, "bandpass", 900, 0.15);
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------------
  // Ambient loops
  // ------------------------------------------------------------------
  /**
   * Start a looping ambient bed. @param {string} kind
   * 'forest' | 'ocean' | 'rain' | 'wind' | null (stop)
   */
  static ambience(kind) {
    this.stopAmbience();
    if (!this.ctx || !kind) return;
    const dur = 6;
    const src = this.ctx.createBufferSource();
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const data = buf.getChannelData(0);

    if (kind === "rain") {
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    } else if (kind === "water") {
      // gently burbling marsh water
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.995 + white * 0.02;
        data[i] = (last + Math.sin(i / 1600) * 0.5) * 4;
      }
    } else if (kind === "mountain") {
      // airy high-peak wind with occasional gusts
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.965 + white * 0.02;
        data[i] = (last * 6 + Math.sin(i / 700) * 2) * 0.7;
      }
    } else {
      // pink-ish noise for wind / water
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.97 + white * 0.03;
        data[i] = last * 6;
      }
    }
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = kind === "water" ? 900 : kind === "rain" ? 2500 : kind === "mountain" ? 750 : 600;

    const g = this.ctx.createGain();
    g.gain.value = kind === "rain" ? 0.22 : kind === "water" ? 0.18 : 0.3;

    // Slow swells for ocean / water / wind
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = kind === "ocean" ? 0.12 : kind === "mountain" ? 0.16 : 0.05;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = kind === "rain" ? 0 : 0.15;
    lfo.connect(lfoGain).connect(g.gain);

    src.connect(filter).connect(g).connect(this.ambGain);
    src.start();
    lfo.start();

    this.ambNodes = [src, lfo, filter, g, lfoGain];
  }

  static stopAmbience() {
    this.ambNodes.forEach((n) => {
      try { n.stop && n.stop(); } catch (e) { /* already stopped */ }
      try { n.disconnect && n.disconnect(); } catch (e) { /* ok */ }
    });
    this.ambNodes = [];
  }

  // ------------------------------------------------------------------
  // Music
  // ------------------------------------------------------------------
  /** Start a looping music theme, crossfading out of the previous one. */
  static music(theme) {
    if (!this.ctx || !theme || !MUSIC[theme]) return;
    if (this.musicTheme === theme) return;
    if (this.musicTimer) {
      // Fade the outgoing theme down, then swap the melody in shortly after.
      this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
      clearInterval(this.musicTimer);
      this.musicTimer = null;
      this.musicTheme = null;
      const swap = () => {
        this._fadeTimeouts = this._fadeTimeouts.filter((t) => t !== swap);
        if (!this.musicTheme) this._startTheme(theme);
      };
      this._fadeTimeouts.push(setTimeout(swap, 160));
    } else {
      this._startTheme(theme);
    }
  }

  static _startTheme(theme) {
    const def = MUSIC[theme];
    if (!def) return;
    this.musicTheme = theme;
    this.musicGain.gain.setTargetAtTime(this._musicVol(), this.ctx.currentTime, 0.15);
    const stepSec = 60 / def.bpm / 2; // eighth notes
    let index = 0;

    const playBeat = () => {
      if (this.musicTheme !== theme) return;
      const bass = def.bass[index % def.bass.length];
      const mel = def.melody[index % def.melody.length];
      if (bass) this.tone(bass, stepSec * 1.6, "triangle", 0.2, null, 0, this.musicGain);
      if (mel) this.tone(mel, stepSec * 1.4, "sine", 0.16, null, 0, this.musicGain);
      index++;
    };
    playBeat();
    this.musicTimer = setInterval(playBeat, stepSec * 1000);
  }

  static stopMusic() {
    this._clearFades();
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) this.musicGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
    this.musicTheme = null;
  }

  static _clearFades() {
    this._fadeTimeouts.forEach((t) => clearTimeout(t));
    this._fadeTimeouts = [];
  }

  static stopAll() {
    this.stopMusic();
    this.stopAmbience();
  }
}

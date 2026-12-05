/**
 * Procedural Web Audio synthesizer for Cozy Cat sound effects and soft ambient room tunes.
 * Avoids external audio file dependencies while respecting Settings volume sliders (0-100).
 */
class CozyAudio {
  constructor() {
    this.ctx = null;
    this.sfxVolume = 0.5;
    this.bgmVolume = 0.5;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.roomVisible = true;
    this.meowSrc = '../../../assets/audio/cat_meow.mp3';
    this.purrSrc = '../../../assets/audio/cat_purr.mp3';
    this._activeClips = {};
    this._clipTimers = {};
  }

  _stopAudioClip(slot, expectedAudio = null) {
    const active = this._activeClips[slot];
    if (!active || (expectedAudio && active !== expectedAudio)) return;
    clearTimeout(this._clipTimers[slot]);
    delete this._clipTimers[slot];
    active.pause();
    delete this._activeClips[slot];
  }

  _playAudioClip(src, { startTime = 0, durationMs = 1500, volumeScale = 0.8, rate = 1.0, slot = 'meow' } = {}) {
    if (this.sfxVolume <= 0.01) return false;
    try {
      this._stopAudioClip(slot);
      const audio = new Audio(src);
      audio.volume = Math.max(0, Math.min(1, this.sfxVolume * volumeScale));
      audio.playbackRate = rate;
      this._activeClips[slot] = audio;

      const startPlayback = () => {
        if (this._activeClips[slot] !== audio) return;
        try {
          audio.currentTime = startTime;
        } catch {}
        audio.play().catch(() => {});
      };

      if (audio.readyState >= 1) {
        startPlayback();
      } else {
        audio.addEventListener('loadedmetadata', startPlayback, { once: true });
        audio.load();
      }

      this._clipTimers[slot] = setTimeout(() => {
        this._stopAudioClip(slot, audio);
      }, durationMs);
      return true;
    } catch {
      return false;
    }
  }

  playCatMeow(rate = 1.0) {
    // Trim leading/trailing silence from the ~5s meow clip; play only the meow (~1.55s-3.3s)
    return this._playAudioClip(this.meowSrc, {
      startTime: 1.55,
      durationMs: 1750,
      volumeScale: 0.85,
      rate,
      slot: 'meow',
    });
  }

  playCatPurr(durationMs = 2600) {
    // Sample a short purr slice from the ~53s track to match the 2.8s sleep cycle
    const startTime = 1.0 + Math.random() * 12.0;
    return this._playAudioClip(this.purrSrc, {
      startTime,
      durationMs,
      volumeScale: 0.65,
      rate: 1.0,
      slot: 'purr',
    });
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolumes(sfx, bgm) {
    this.sfxVolume = Math.max(0, Math.min(1, Number(sfx) / 100));
    this.bgmVolume = Math.max(0, Math.min(1, Number(bgm) / 100));
    if (this.bgmVolume <= 0.01) {
      this.stopMusic();
    } else if (this.roomVisible && !this.bgmTimer) {
      this.startMusic();
    }
  }

  playTone(freq, duration = 0.12, type = 'triangle', volume = 0.2, delay = 0) {
    if (this.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.002, volume * this.sfxVolume), start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playAction(actionId) {
    switch (actionId) {
      case 'feed':
      case 'fish':
        this.playTone(523.25, 0.1, 'triangle', 0.25, 0);
        this.playTone(659.25, 0.12, 'triangle', 0.25, 0.1);
        this.playTone(783.99, 0.15, 'triangle', 0.22, 0.2);
        this.playCatMeow(1.06);
        break;
      case 'pet':
        // Real cat meow SFX (falls back to soft synth if unavailable)
        if (!this.playCatMeow(0.96 + Math.random() * 0.1)) {
          this.playTone(620, 0.12, 'sine', 0.22, 0);
          this.playTone(740, 0.16, 'sine', 0.20, 0.1);
        }
        break;
      case 'play':
        this.playTone(587.33, 0.09, 'square', 0.12, 0);
        this.playTone(783.99, 0.09, 'square', 0.12, 0.09);
        this.playTone(987.77, 0.14, 'square', 0.12, 0.18);
        break;
      case 'sleep':
        this.playTone(392.0, 0.22, 'sine', 0.14, 0);
        this.playTone(329.63, 0.28, 'sine', 0.12, 0.2);
        this.playCatPurr(2600);
        break;
      case 'bath':
      case 'wash_hands':
        this.playTone(698.46, 0.08, 'sine', 0.18, 0);
        this.playTone(880.0, 0.08, 'sine', 0.18, 0.08);
        this.playTone(1046.5, 0.12, 'sine', 0.15, 0.16);
        break;
      case 'toilet':
        this.playTone(440, 0.1, 'triangle', 0.2, 0);
        this.playTone(554.37, 0.15, 'triangle', 0.2, 0.11);
        break;
      case 'purchase':
        this.playTone(659.25, 0.09, 'triangle', 0.24, 0);
        this.playTone(880.0, 0.1, 'triangle', 0.24, 0.09);
        this.playTone(1046.5, 0.18, 'triangle', 0.26, 0.18);
        break;
      case 'blocked':
        this.playTone(220, 0.12, 'sawtooth', 0.12, 0);
        this.playTone(185, 0.16, 'sawtooth', 0.12, 0.11);
        break;
      default:
        this.playTone(520, 0.08, 'triangle', 0.15, 0);
    }
  }

  playWarmNote(ctx, freq, start, duration, peakGain, attack = 0.2, cutoff = 700) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, start);
    filter.Q.setValueAtTime(0.5, start);

    const safePeak = Math.max(0.001, peakGain);
    const atkEnd = start + Math.min(attack, duration * 0.35);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(safePeak, atkEnd);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + duration + 0.08);
  }

  startMusic() {
    if (this.bgmTimer || this.bgmVolume <= 0.01) return;
    // Ultra-smooth ambient lo-fi pad progression: Cmaj7 -> Am7 -> Fmaj7 -> G6
    const chords = [
      [261.63, 329.63, 392.0, 493.88],  // Cmaj7
      [220.0, 261.63, 329.63, 392.0],   // Am7
      [174.61, 220.0, 261.63, 329.63],  // Fmaj7
      [196.0, 246.94, 293.66, 329.63],  // G6
    ];
    // Soft, lower-register melody with generous rests
    const melody = [
      523.25, null, null, 493.88,
      null, 440.0, null, null,
      493.88, null, 440.0, null,
      392.0, null, null, null,
    ];

    this.bgmTimer = setInterval(() => {
      if (!this.roomVisible || this.bgmVolume <= 0.01 || document.hidden) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const step = this.bgmStep % 16;
      this.bgmStep += 1;
      const now = ctx.currentTime;

      // Soft blooming sine chord pad on every 4th beat
      if (step % 4 === 0) {
        const chord = chords[Math.floor(step / 4) % chords.length];
        const chordVol = 0.02 * this.bgmVolume;
        chord.forEach((f, idx) => {
          this.playWarmNote(ctx, f, now + idx * 0.06, 2.7, chordVol, 0.35, 650);
        });
      }

      // Gentle floating melody note
      const note = melody[step];
      if (note) {
        this.playWarmNote(ctx, note, now, 1.15, 0.024 * this.bgmVolume, 0.14, 950);
      }
    }, 620);
  }

  stopMusic() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

window.CozyAudio = CozyAudio;

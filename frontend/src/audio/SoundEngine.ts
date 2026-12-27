/**
 * Zero-MB procedural Web Audio API sound & holiday music engine.
 * Safe across desktop & mobile Safari/Chrome (unlocks on first user gesture).
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private musicVolume = 0.75;
  private sfxVolume = 0.85;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicIntensity: 'calm' | 'action' | 'krampus' = 'calm';

  get isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.startMusicLoop();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  setMusicVolume(percent: number): void {
    this.musicVolume = Math.max(0, Math.min(1, percent / 100));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.03);
    }
  }

  setSfxVolume(percent: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, percent / 100));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMusicIntensity(mode: 'calm' | 'action' | 'krampus'): void {
    this.musicIntensity = mode;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Festive winter arpeggio in D minor / F major (mysterious + Christmas bell feel)
    const calmNotes = [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 392.0];
    const actionNotes = [293.66, 440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 440.0];
    const krampusNotes = [146.83, 220.0, 233.08, 293.66, 277.18, 220.0, 174.61, 155.56];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || this.musicVolume <= 0.005 || !this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (document.hidden) return;
      const seq =
        this.musicIntensity === 'krampus'
          ? krampusNotes
          : this.musicIntensity === 'action'
            ? actionNotes
            : calmNotes;
      const freq = seq[this.musicStep % seq.length];
      this.musicStep++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.musicIntensity === 'krampus' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const peak = this.musicIntensity === 'calm' ? 0.05 : 0.072;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.36);

      // Gentle sleigh-bell sparkle on every 4th beat
      if (this.musicStep % 4 === 0 && this.musicIntensity !== 'krampus') {
        this.playBellSparkle(0.032);
      }
    }, 260);
  }

  private playBellSparkle(volume: number): void {
    if (!this.ctx || !this.musicGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2637, now); // E7 bell shimmer
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private sfxDest(): GainNode | null {
    return this.sfxGain ?? this.masterGain;
  }

  playDropGift(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playGiftPickup(isParol: boolean): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const notes = isParol ? [587.33, 739.99, 880, 1174.66] : [523.25, 659.25, 783.99];
    const now = this.ctx.currentTime;
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  playDeliverySuccess(combo: number, isPerfect: boolean, isParol: boolean): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const semitoneShift = Math.min(combo, 10);
    const root = 440 * Math.pow(2, semitoneShift / 12);
    const chord = isParol ? [1, 1.25, 1.5, 2] : isPerfect ? [1, 1.25, 1.5] : [1, 1.25];
    const now = this.ctx.currentTime;

    chord.forEach((ratio, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isPerfect || isParol ? 'triangle' : 'sine';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(root * ratio, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playWrongOrMiss(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(115, now + 0.22);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playHitDamage(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playBoost(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.22);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playShieldPulse(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    [392, 587.33, 987.77].forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 1.4, now + 0.35);
      gain.gain.setValueAtTime(0.2, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.44);
    });
  }

  playKrampusHorn(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    [92.5, 98.0].forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.88, now + 0.75);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.17, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.82);
    });
  }

  playKrampusBanished(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33, 783.99, 1046.5];
    notes.forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.37);
    });
  }

  playUiClick(): void {
    const dest = this.sfxDest();
    if (!this.ctx || !dest || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.05);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}

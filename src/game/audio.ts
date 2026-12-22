export class SchoolAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private acGain: GainNode | null = null;
  private heartbeatTimer = 0;
  private footstepTimer = 0;
  private sfxVolume = 0.78;
  private musicVolume = 0.45;
  private initialized = false;
  private muted = false;

  public init(): void {
    if (this.initialized) {
      this.ctx?.resume?.().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      // Low atmospheric school horror drone
      this.droneOsc = this.ctx.createOscillator();
      this.droneOsc.type = 'sawtooth';
      this.droneOsc.frequency.value = 46;
      const droneFilter = this.ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.value = 115;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.08;
      this.droneOsc.connect(droneFilter);
      droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.musicGain);
      this.droneOsc.start();

      // Subtle window AC / ceiling fan white-noise hum
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const out = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) out[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 180;
      filter.Q.value = 1.6;
      this.acGain = this.ctx.createGain();
      this.acGain.gain.value = 0.045;
      noise.connect(filter);
      filter.connect(this.acGain);
      this.acGain.connect(this.musicGain);
      noise.start();

      this.initialized = true;
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  public setVolumes(sfx: number, music: number): void {
    this.sfxVolume = sfx;
    this.musicVolume = music;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
    if (this.musicGain) this.musicGain.gain.value = music;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain) this.masterGain.gain.value = muted ? 0 : 1;
  }

  public updateAmbient(dt: number, panic: number, moving: boolean, sprinting: boolean, crouching: boolean, outdoor: boolean): void {
    if (!this.initialized || !this.ctx || !this.droneGain || !this.droneOsc || !this.acGain) return;
    const now = this.ctx.currentTime;
    const targetDrone = 0.05 + panic * 0.14;
    this.droneGain.gain.setTargetAtTime(targetDrone, now, 0.25);
    this.droneOsc.frequency.setTargetAtTime(44 + panic * 24, now, 0.3);
    this.acGain.gain.setTargetAtTime(outdoor ? 0.07 : 0.035, now, 0.4);

    // Heartbeat when Entity is close
    if (panic > 0.22) {
      const interval = Math.max(0.42, 1.05 - panic * 0.58);
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= interval) {
        this.heartbeatTimer = 0;
        this.playHeartbeat(panic);
      }
    }

    // Footsteps synced to stride cadence
    if (moving) {
      const stepPeriod = sprinting ? 0.29 : crouching ? 0.62 : 0.45;
      this.footstepTimer += dt;
      if (this.footstepTimer >= stepPeriod) {
        this.footstepTimer = 0;
        this.playFootstep(sprinting ? 0.36 : crouching ? 0.09 : 0.2, outdoor);
      }
    } else {
      this.footstepTimer = 0.25;
    }
  }

  private playHeartbeat(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [0, 0.17].forEach((offset, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.frequency.setValueAtTime(idx === 0 ? 58 : 48, t + offset);
      osc.frequency.exponentialRampToValueAtTime(28, t + offset + 0.12);
      gain.gain.setValueAtTime(0.001, t + offset);
      gain.gain.linearRampToValueAtTime(intensity * (idx === 0 ? 0.34 : 0.2), t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t + offset);
      osc.stop(t + offset + 0.18);
    });
  }

  public playFootstep(volume = 0.2, outdoor = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = outdoor ? 'triangle' : 'sine';
    const pitchVar = 0.92 + Math.random() * 0.16;
    osc.frequency.setValueAtTime((outdoor ? 92 : 145) * pitchVar, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.065);
    gain.gain.setValueAtTime(volume * 0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  public playSchoolBell(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Authentic metallic ringing Saudi school bell chime
    for (let ring = 0; ring < 14; ring++) {
      const start = t + ring * 0.11;
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'square';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(840 + (ring % 2) * 28, start);
      osc2.frequency.setValueAtTime(1690, start);
      g.gain.setValueAtTime(0.08, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.1);
      osc1.connect(g);
      osc2.connect(g);
      g.connect(this.sfxGain);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + 0.11);
      osc2.stop(start + 0.11);
    }
  }

  public playPAChime(speakArabic?: string): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 659.25];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.24);
      g.gain.setValueAtTime(0.001, t + i * 0.24);
      g.gain.linearRampToValueAtTime(0.16, t + i * 0.24 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.24 + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t + i * 0.24);
      osc.stop(t + i * 0.24 + 0.45);
    });
    if (speakArabic && !this.muted && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(speakArabic);
        u.lang = 'ar-SA';
        u.rate = 0.88;
        u.pitch = 0.82;
        u.volume = Math.min(1, this.sfxVolume);
        setTimeout(() => window.speechSynthesis.speak(u), 900);
      } catch {
        // Ignore TTS restrictions
      }
    }
  }

  public playClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(320, t + 0.035);
    g.gain.setValueAtTime(0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [420, 630].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.07);
      g.gain.setValueAtTime(0.14, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.16);
    });
  }

  public playDoor(slam = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = slam ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(slam ? 110 : 190, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + (slam ? 0.28 : 0.22));
    g.gain.setValueAtTime(slam ? 0.35 : 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (slam ? 0.32 : 0.25));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.35);
  }

  public playHorrorSting(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    [138, 146, 207].forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 0.88, t + 1.1);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
      const lp = this.ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950;
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  public playCue(cue: string, speakText?: string): void {
    if (cue === 'bell') this.playSchoolBell();
    else if (cue === 'pa') this.playPAChime(speakText);
    else if (cue === 'door_slam') this.playDoor(true);
    else if (cue === 'sting' || cue === 'power_cut') this.playHorrorSting();
    else if (cue === 'footsteps') {
      for (let i = 0; i < 4; i++) {
        setTimeout(() => this.playFootstep(0.26, false), i * 280);
      }
    } else if (cue === 'thud' || cue === 'chair' || cue === 'chalk') {
      this.playDoor(false);
    } else {
      this.playHorrorSting();
    }
  }

  public dispose(): void {
    try {
      this.droneOsc?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
  }
}

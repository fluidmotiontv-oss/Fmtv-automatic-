/**
 * Web Audio API synthesizer & WAV exporter for DawnEngine Ambient 90 BPM Track
 */

export class DawnEngineAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private isPlaying: boolean = false;
  private timer: any = null;

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.35, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
    }
  }

  public play90BPMAmbient(durationSec: number = 300) {
    this.init();
    if (!this.ctx || !this.masterGain) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.stop();
    this.isPlaying = true;

    // Frequencies for D Minor / F Major Ambient drone (D2=73.42, F2=87.31, A2=110.0, C3=130.81, E3=164.81)
    const freqs = [73.42, 87.31, 110.0, 130.81, 164.81];

    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      // 90 BPM = 1.5 Hz pulse rate (swell period ~ 2.667s)
      const swellPeriod = 2.667;
      
      const now = this.ctx.currentTime;
      gain.gain.setValueAtTime(0.05, now);

      // Create subtle LFO volume pulsing
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(1 / (swellPeriod * (idx + 1)), now);
      lfoGain.gain.setValueAtTime(0.12, now);

      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start();
      lfo.start();

      // Store reference to stop
      (osc as any)._lfo = lfo;
    });
  }

  public stop() {
    this.isPlaying = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Generates a 16-bit PCM WAV File Blob for download (synthesizes 90 BPM ambient drone)
   */
  public static generateWavBlob(durationSec: number = 300, bpm: number = 90): Blob {
    const sampleRate = 44100;
    const numChannels = 2;
    const totalSamples = Math.floor(sampleRate * durationSec);
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = totalSamples * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // RIFF header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
    view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true); // BitsPerSample
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    // Generate 90 BPM Ambient Swell PCM samples
    const freqs = [73.42, 87.31, 110.00, 130.81, 220.00];
    const swellPeriod = 4.0 / (bpm / 60.0); // 2.667s

    let offset = 44;
    for (let i = 0; i < totalSamples; i++) {
      const t = i / sampleRate;
      const swell = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t / swellPeriod) - Math.PI / 2);

      let sampleL = Math.sin(2 * Math.PI * freqs[0] * t) * 0.35;
      let sampleR = Math.sin(2 * Math.PI * freqs[0] * t * 1.002) * 0.35;

      sampleL += Math.sin(2 * Math.PI * freqs[1] * t) * 0.20 * swell;
      sampleR += Math.sin(2 * Math.PI * freqs[2] * t) * 0.20 * swell;
      sampleL += Math.sin(2 * Math.PI * freqs[3] * t) * 0.15 * (1.0 - swell);
      sampleR += Math.sin(2 * Math.PI * freqs[4] * t) * 0.10 * swell;

      const masterGain = 0.6;
      const valL = Math.max(-1.0, Math.min(1.0, sampleL * masterGain));
      const valR = Math.max(-1.0, Math.min(1.0, sampleR * masterGain));

      view.setInt16(offset, valL < 0 ? valL * 0x8000 : valL * 0x7FFF, true);
      view.setInt16(offset + 2, valR < 0 ? valR * 0x8000 : valR * 0x7FFF, true);

      offset += 4;
    }

    return new Blob([buffer], { type: 'audio/wav' });
  }
}

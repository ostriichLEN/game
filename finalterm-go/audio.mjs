export class GoAudio {
  constructor() { this.musicOn = true; this.effectsOn = true; this.context = null; this.timer = null; this.running = false; this.note = 0; }
  async unlock() {
    try {
      if (!this.context) {
        const Context = window.AudioContext || window.webkitAudioContext; if (!Context) return;
        this.context = new Context(); this.musicGain = this.context.createGain(); this.musicGain.gain.value = .12; this.musicGain.connect(this.context.destination);
        this.effectsGain = this.context.createGain(); this.effectsGain.gain.value = .35; this.effectsGain.connect(this.context.destination);
      }
      if (this.context.state === 'suspended') await this.context.resume();
    } catch { /* Browsers without audio may still play the full game. */ }
  }
  async start() { await this.unlock(); this.running = true; if (this.context) { this.nextNote = this.context.currentTime + .08; this.pump(); } }
  tone(frequency, start, duration, volume, output, type = 'sine') {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    oscillator.type = type; oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(volume, start + .008); gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain); gain.connect(output); oscillator.start(start); oscillator.stop(start + duration + .02);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
  pump() {
    clearTimeout(this.timer); if (!this.context || !this.running) return;
    if (this.musicOn && this.context.state === 'running') {
      const notes = [62, 69, 72, 74, 77, 74, 72, 69, 60, 67, 72, 74, 79, 74, 72, 67, 62, 69, 74, 77, 81, 77, 74, 69, 60, 67, 72, 76, 74, 72, 67, 60];
      this.nextNote = Math.max(this.nextNote, this.context.currentTime);
      while (this.nextNote < this.context.currentTime + .2) {
        const frequency = 440 * 2 ** ((notes[this.note++ % notes.length] - 69) / 12);
        this.tone(frequency, this.nextNote, .9, .22, this.musicGain);
        this.tone(frequency * 2, this.nextNote, .45, .04, this.musicGain); this.nextNote += .64;
      }
    }
    this.timer = setTimeout(() => this.pump(), 100);
  }
  setMusic(on) {
    this.musicOn = on;
    if (this.context) { this.musicGain.gain.setTargetAtTime(on ? .12 : 0, this.context.currentTime, .05); this.nextNote = this.context.currentTime + .05; }
    this.pump();
  }
  play(kind, count = 1) {
    if (!this.context || !this.effectsOn || this.context.state !== 'running') return;
    const time = this.context.currentTime;
    if (kind === 'stone') {
      const osc = this.context.createOscillator(), gain = this.context.createGain();
      osc.frequency.setValueAtTime(980, time); osc.frequency.exponentialRampToValueAtTime(430, time + .07);
      gain.gain.setValueAtTime(.6, time); gain.gain.exponentialRampToValueAtTime(.0001, time + .12);
      osc.connect(gain); gain.connect(this.effectsGain); osc.start(time); osc.stop(time + .14);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    } else if (kind === 'capture') {
      for (let i = 0; i < Math.min(count + 1, 5); i++) this.tone(1100 + i * 150, time + i * .04, .22, .24, this.effectsGain);
    } else if (kind === 'finish') {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, time + i * .13, .45, .24, this.effectsGain));
    } else this.tone(kind === 'illegal' ? 180 : 410, time, .13, .18, this.effectsGain);
  }
  destroy() { this.running = false; clearTimeout(this.timer); if (this.context) this.context.close().catch(() => {}); }
}

export class OthelloAudio {
  constructor() { this.musicOn = true; this.effectsOn = true; this.context = null; this.timer = null; this.running = false; this.note = 0; this.urgentTimer = null; this.urgentDeadline = 0; this.urgentNodes = new Set(); this.nodes = new Set(); }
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
  async start() {
    await this.unlock(); this.running = true;
    if (this.context) {
      this.effectsGain.gain.setTargetAtTime(.35, this.context.currentTime, .02);
      this.musicGain.gain.setTargetAtTime(this.musicOn ? .12 : 0, this.context.currentTime, .02);
      this.nextNote = this.context.currentTime + .08; this.pump();
    }
  }
  tone(frequency, start, duration, volume, output, type = 'sine') {
    const oscillator = this.context.createOscillator(), gain = this.context.createGain();
    oscillator.type = type; oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start); gain.gain.linearRampToValueAtTime(volume, start + .008); gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(gain); gain.connect(output); oscillator.start(start); oscillator.stop(start + duration + .02);
    this.nodes.add(oscillator);
    oscillator.onended = () => { this.nodes.delete(oscillator); this.urgentNodes.delete(oscillator); oscillator.disconnect(); gain.disconnect(); };
    return oscillator;
  }
  pump() {
    clearTimeout(this.timer); if (!this.context || !this.running) return;
    if (this.musicOn && this.context.state === 'running') {
      const notes = [60, 64, 67, 72, 69, 67, 64, 62, 59, 62, 67, 71, 74, 71, 67, 62, 60, 64, 69, 72, 76, 72, 69, 64, 62, 65, 69, 74, 72, 69, 65, 62];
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
  stopUrgency() {
    clearTimeout(this.urgentTimer); this.urgentTimer = null; this.urgentDeadline = 0;
    for (const node of this.urgentNodes) { try { node.stop(); } catch {} } this.urgentNodes.clear();
  }
  setUrgency(deadline) {
    if (deadline === this.urgentDeadline) return;
    this.stopUrgency();
    if (!deadline || !this.context || !this.effectsOn) return;
    this.urgentDeadline = deadline;
    const tick = () => {
      if (this.urgentDeadline !== deadline || !this.effectsOn || !this.context) return;
      const left = (deadline - performance.now()) / 1000;
      if (left <= 0) { this.stopUrgency(); return; }
      if (this.context.state === 'running') this.urgentNodes.add(this.tone(left <= 1 ? 2150 : 1800, this.context.currentTime, .045, .19, this.effectsGain));
      this.urgentTimer = setTimeout(tick, left > 2 ? 500 : left > 1 ? 320 : 180);
    };
    this.urgentTimer = setTimeout(tick, Math.max(0, deadline - performance.now() - 3000));
  }
  play(kind, count = 1) {
    if (!this.context || !this.effectsOn || this.context.state !== 'running') return;
    const time = this.context.currentTime;
    if (kind === 'stone') {
      const osc = this.context.createOscillator(), gain = this.context.createGain();
      osc.frequency.setValueAtTime(980, time); osc.frequency.exponentialRampToValueAtTime(430, time + .07);
      gain.gain.setValueAtTime(.6, time); gain.gain.exponentialRampToValueAtTime(.0001, time + .12);
      osc.connect(gain); gain.connect(this.effectsGain); osc.start(time); osc.stop(time + .14);
      this.nodes.add(osc); osc.onended = () => { this.nodes.delete(osc); osc.disconnect(); gain.disconnect(); };
    } else if (kind === 'flip') {
      for (let i = 0; i < Math.min(count, 4); i++) this.tone(560 + i * 70, time + i * .045, .08, .11, this.effectsGain);
    } else if (kind === 'win' || kind === 'lose') {
      (kind === 'win' ? [523, 659, 784, 1046] : [659, 587, 494, 392]).forEach((f, i) => this.tone(f, time + i * .14, .42, .24, this.effectsGain));
    } else this.tone(kind === 'illegal' ? 180 : 410, time, .13, .18, this.effectsGain);
  }
  stop() {
    this.running = false; clearTimeout(this.timer); this.stopUrgency();
    for (const node of this.nodes) { try { node.stop(); } catch {} } this.nodes.clear();
    if (this.context) { this.musicGain.gain.setTargetAtTime(0, this.context.currentTime, .02); this.effectsGain.gain.setTargetAtTime(0, this.context.currentTime, .02); }
  }
  destroy() { this.stop(); if (this.context) this.context.close().catch(() => {}); }
}


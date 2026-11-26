import { X, O, place, result, chooseMove } from './engine.mjs';

export class GameController {
  constructor({ now = () => performance.now(), schedule = (fn, delay) => setTimeout(fn, delay), cancel = handle => clearTimeout(handle), onChange = () => {} } = {}) {
    this.now = now; this.schedule = schedule; this.cancel = cancel; this.onChange = onChange;
    this.version = 0; this.pending = null;
    this.state = { board: Array(9).fill(0), phase: 'idle', deadline: 0, winner: 0, line: [], lastMove: -1, timedOut: false };
  }
  clearPending() { if (this.pending !== null) this.cancel(this.pending); this.pending = null; }
  emit() { this.onChange(this.state); }
  start() {
    this.clearPending(); this.version++;
    this.state = { board: Array(9).fill(0), phase: 'human', deadline: 0, winner: 0, line: [], lastMove: -1, timedOut: false };
    this.beginHuman();
  }
  beginHuman() {
    this.clearPending(); this.state.phase = 'human'; this.state.deadline = this.now() + 3000;
    const version = this.version;
    this.pending = this.schedule(() => { if (version === this.version) this.checkDeadline(); }, 3000);
    this.emit();
  }
  checkDeadline() {
    if (this.state.phase !== 'human' || this.now() < this.state.deadline) return false;
    this.state.timedOut = true; this.beginComputer(); return true;
  }
  humanMove(cell) {
    if (this.state.phase !== 'human' || this.checkDeadline()) return false;
    const next = place(this.state.board, cell, X); if (!next) return false;
    this.state.board = next; this.state.lastMove = cell; this.state.timedOut = false;
    if (!this.finishIfOver()) this.beginComputer(); return true;
  }
  finishIfOver() {
    const end = result(this.state.board); if (!end.over) return false;
    this.clearPending(); this.state.phase = end.winner ? 'won' : 'draw';
    this.state.winner = end.winner; this.state.line = [...end.line]; this.state.deadline = 0; this.emit(); return true;
  }
  beginComputer() {
    this.clearPending(); this.state.phase = 'computer'; this.state.deadline = 0; this.emit();
    const version = this.version;
    this.pending = this.schedule(() => {
      if (version !== this.version || this.state.phase !== 'computer') return;
      const move = chooseMove(this.state.board);
      if (move === null) { this.finishIfOver(); return; }
      this.state.board = place(this.state.board, move, O); this.state.lastMove = move;
      if (!this.finishIfOver()) { this.state.timedOut = false; this.beginHuman(); }
    }, 280);
  }
  destroy() { this.version++; this.clearPending(); }
}

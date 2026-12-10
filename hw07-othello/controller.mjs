import { BLACK, WHITE, openingBoard, legalMoves, place, finalResult } from './engine.mjs';
export const TURN_MILLISECONDS = 10000, FLIP_MILLISECONDS = 600;
export class OthelloController {
  constructor({ now = () => performance.now(), schedule = (fn, ms) => setTimeout(fn, ms), cancel = id => clearTimeout(id), ai, onChange = () => {} } = {}) {
    this.now = now; this.schedule = schedule; this.cancel = cancel; this.ai = ai; this.onChange = onChange; this.pending = null; this.abort = null; this.version = 0; this.level = 1;
    this.state = this.fresh('idle');
  }
  fresh(phase) { return { board: openingBoard(), phase, side: BLACK, deadline: 0, lastMove: -1, flips: [], legal: [], result: null, notice: '', moveNumber: 0, moveSide: 0 }; }
  emit() { this.onChange(this.state); }
  cancelWork() { if (this.pending !== null) this.cancel(this.pending); this.pending = null; if (this.abort) this.abort.abort(); this.abort = null; }
  start(level = this.level) {
    this.cancelWork(); this.version++; this.level = level; this.state = this.fresh('human'); this.advance();
  }
  advance(notice = '') {
    this.cancelWork(); this.state.deadline = 0; this.state.legal = []; this.state.notice = notice;
    const result = finalResult(this.state.board);
    if (result) { this.state.phase = 'finished'; this.state.result = result; this.emit(); return; }
    if (!legalMoves(this.state.board, this.state.side).length) {
      this.state.notice = this.state.side === BLACK ? '你無棋可下，電腦繼續' : '電腦無棋可下，輪到你'; this.state.side = -this.state.side;
    }
    if (this.state.side === BLACK) {
      this.state.phase = 'human'; this.state.legal = legalMoves(this.state.board, BLACK); this.state.deadline = this.now() + TURN_MILLISECONDS;
      const version = this.version;
      const expire = () => {
        if (version !== this.version || this.state.phase !== 'human') return;
        if (!this.checkDeadline()) this.pending = this.schedule(expire, Math.max(1, this.state.deadline - this.now()));
      };
      this.pending = this.schedule(expire, TURN_MILLISECONDS);
      this.emit(); return;
    }
    this.state.phase = 'computer'; const version = this.version; this.abort = new AbortController(); const signal = this.abort.signal;
    this.emit();
    this.pending = this.schedule(async () => {
      try {
        const board = [...this.state.board]; const cell = await this.ai(board, this.level, signal);
        if (signal.aborted || version !== this.version || this.state.phase !== 'computer') return;
        const moves = legalMoves(this.state.board, WHITE); this.apply(moves.includes(cell) ? cell : moves[0]);
      } catch (error) {
        if (signal.aborted || version !== this.version) return;
        const moves = legalMoves(this.state.board, WHITE); if (moves.length) this.apply(moves[0]); else this.advance();
      }
    }, 180);
  }
  humanMove(cell) {
    if (this.state.phase !== 'human' || this.checkDeadline()) return false;
    if (!this.state.legal.includes(cell)) return false;
    this.apply(cell); return true;
  }
  apply(cell) {
    const move = place(this.state.board, cell, this.state.side); if (!move) return false;
    this.cancelWork(); this.state.board = move.board; this.state.lastMove = cell; this.state.flips = move.flips;
    this.state.moveSide = this.state.side; this.state.moveNumber++; this.state.side = -this.state.side;
    this.state.phase = 'animating'; this.state.deadline = 0; this.state.legal = []; this.state.notice = '';
    this.emit(); const version = this.version;
    this.pending = this.schedule(() => { if (version === this.version) this.advance(); }, FLIP_MILLISECONDS); return true;
  }
  checkDeadline() {
    if (this.state.phase !== 'human' || this.now() < this.state.deadline) return false;
    this.state.side = WHITE; this.state.flips = []; this.state.moveSide = 0; this.advance('你已超時，換電腦落子'); return true;
  }
  end() {
    this.cancelWork(); this.version++; this.state.phase = 'ended'; this.state.deadline = 0; this.state.legal = []; this.emit();
  }
  destroy() { this.cancelWork(); this.version++; }
}

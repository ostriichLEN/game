export const SIZE = 9, BLACK = 1, WHITE = -1, KOMI = 7.5;
export const coordinates = index => 'ABCDEFGHJ'[index % SIZE] + (SIZE - Math.floor(index / SIZE));
export function neighbors(index) {
  const row = Math.floor(index / SIZE), col = index % SIZE, list = [];
  if (row > 0) list.push(index - SIZE); if (row < SIZE - 1) list.push(index + SIZE);
  if (col > 0) list.push(index - 1); if (col < SIZE - 1) list.push(index + 1);
  return list;
}
export const boardKey = board => board.map(value => value + 1).join('');
export function groupAt(board, start) {
  const color = board[start], stones = new Set(), liberties = new Set();
  if (!color) return { color: 0, stones, liberties };
  const stack = [start]; stones.add(start);
  while (stack.length) {
    for (const next of neighbors(stack.pop())) {
      if (board[next] === 0) liberties.add(next);
      else if (board[next] === color && !stones.has(next)) { stones.add(next); stack.push(next); }
    }
  }
  return { color, stones, liberties };
}
export function analyzeMove(board, index, color, history = null) {
  if (!Number.isInteger(index) || index < 0 || index >= SIZE * SIZE) return { ok: false, reason: '請落在棋盤交叉點' };
  if (board[index] !== 0) return { ok: false, reason: '此處已有棋子' };
  const next = [...board], captured = [], seen = new Set(); next[index] = color;
  for (const adjacent of neighbors(index)) {
    if (next[adjacent] !== -color || seen.has(adjacent)) continue;
    const enemy = groupAt(next, adjacent); enemy.stones.forEach(p => seen.add(p));
    if (enemy.liberties.size === 0) enemy.stones.forEach(p => { captured.push(p); next[p] = 0; });
  }
  const own = groupAt(next, index);
  if (own.liberties.size === 0) return { ok: false, reason: '禁入點：落子後沒有氣' };
  const key = boardKey(next);
  if (history?.has(key)) return { ok: false, reason: '劫爭：不能重現先前盤面' };
  return { ok: true, board: next, captured, group: own, key };
}
export function areaScore(board, dead = new Set(), komi = KOMI) {
  const clean = [...board]; dead.forEach(index => clean[index] = 0);
  const ownership = Array(81).fill(0), seen = new Set();
  let blackStones = 0, whiteStones = 0, blackTerritory = 0, whiteTerritory = 0, neutral = 0;
  for (let index = 0; index < 81; index++) {
    if (clean[index] === BLACK) { blackStones++; ownership[index] = BLACK; continue; }
    if (clean[index] === WHITE) { whiteStones++; ownership[index] = WHITE; continue; }
    if (seen.has(index)) continue;
    const region = [index], stack = [index], borders = new Set(); seen.add(index);
    while (stack.length) for (const p of neighbors(stack.pop())) {
      if (clean[p]) borders.add(clean[p]);
      else if (!seen.has(p)) { seen.add(p); region.push(p); stack.push(p); }
    }
    const owner = borders.size === 1 ? [...borders][0] : 0;
    region.forEach(p => ownership[p] = owner);
    if (owner === BLACK) blackTerritory += region.length;
    else if (owner === WHITE) whiteTerritory += region.length;
    else neutral += region.length;
  }
  const black = blackStones + blackTerritory, white = whiteStones + whiteTerritory + komi;
  return { black, white, blackStones, whiteStones, blackTerritory, whiteTerritory, neutral, komi,
    ownership, board: clean, winner: black === white ? 0 : black > white ? BLACK : WHITE, margin: Math.abs(black - white) };
}
export class GoGame {
  constructor() {
    this.board = Array(81).fill(0); this.turn = BLACK; this.phase = 'idle';
    this.history = new Set([boardKey(this.board)]); this.captures = { black: 0, white: 0 };
    this.passes = 0; this.moveNumber = 0; this.lastMove = -1; this.lastCaptured = [];
    this.dead = new Set(); this.result = null; this.resigned = 0;
  }
  start() { if (this.phase === 'idle') this.phase = 'playing'; }
  play(index) {
    if (this.phase !== 'playing') return { ok: false, reason: '目前不能落子' };
    const move = analyzeMove(this.board, index, this.turn, this.history); if (!move.ok) return move;
    this.board = move.board; this.history.add(move.key);
    this.captures[this.turn === BLACK ? 'black' : 'white'] += move.captured.length;
    this.lastCaptured = move.captured; this.lastMove = index; this.moveNumber++; this.passes = 0; this.turn = -this.turn;
    return move;
  }
  pass() {
    if (this.phase !== 'playing') return false;
    this.passes++; this.moveNumber++; this.lastMove = -1; this.lastCaptured = []; this.turn = -this.turn;
    if (this.passes === 2) this.phase = 'scoring';
    return true;
  }
  markDead(index) {
    if (this.phase !== 'scoring' || !this.board[index]) return false;
    const group = groupAt(this.board, index), remove = this.dead.has(index);
    group.stones.forEach(p => remove ? this.dead.delete(p) : this.dead.add(p)); return true;
  }
  previewScore() { return areaScore(this.board, this.dead); }
  confirmScore() {
    if (this.phase !== 'scoring') return false;
    this.result = this.previewScore(); this.phase = 'finished'; return true;
  }
  resume() {
    if (this.phase !== 'scoring') return false;
    this.phase = 'playing'; this.passes = 0; this.dead.clear(); this.result = null; return true;
  }
  resign(color = this.turn) {
    if (this.phase !== 'playing') return false;
    this.resigned = color; this.phase = 'finished'; this.lastCaptured = [];
    this.result = { winner: -color, margin: null }; return true;
  }
  snapshot() {
    return { board: [...this.board], turn: this.turn, history: [...this.history], moveNumber: this.moveNumber, passes: this.passes };
  }
}

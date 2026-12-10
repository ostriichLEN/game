import { BLACK, WHITE, counts, legalMoves, place } from './engine.mjs';
const WEIGHTS = [120,-30,20,5,5,20,-30,120,-30,-50,-5,-5,-5,-5,-50,-30,20,-5,15,3,3,15,-5,20,5,-5,3,3,3,3,-5,5,5,-5,3,3,3,3,-5,5,20,-5,15,3,3,15,-5,20,-30,-50,-5,-5,-5,-5,-50,-30,120,-30,20,5,5,20,-30,120];
function ordered(moves) { return moves.sort((a,b) => WEIGHTS[b] - WEIGHTS[a] || a - b); }
function evaluate(board, side, ownMobility) {
  let value = 0, frontier = 0, difference = 0;
  for (let cell = 0; cell < 64; cell++) {
    if (!board[cell]) continue;
    const owner = board[cell] === side ? 1 : -1; difference += owner; value += owner * WEIGHTS[cell] * 3;
    const row = Math.floor(cell / 8), col = cell % 8; let exposed = false;
    for (let dy = -1; dy <= 1 && !exposed; dy++) for (let dx = -1; dx <= 1; dx++) {
      const y = row + dy, x = col + dx;
      if (y >= 0 && y < 8 && x >= 0 && x < 8 && board[y * 8 + x] === 0) { exposed = true; break; }
    }
    if (exposed) frontier += owner;
  }
  for (const corner of [0,7,56,63]) {
    if (!board[corner]) continue;
    const vertical = corner < 8 ? 8 : -8, horizontal = corner % 8 === 0 ? 1 : -1;
    for (const cell of [corner + vertical, corner + horizontal, corner + vertical + horizontal])
      if (board[cell] === board[corner]) value += (board[cell] === side ? 1 : -1) * 100;
  }
  return value + 18 * (ownMobility - legalMoves(board, -side).length) - 10 * frontier + difference * (counts(board).empty < 16 ? 12 : 1);
}
export function chooseMove(board, side = WHITE, level = 1, options = {}) {
  const moves = ordered(legalMoves(board, side)); if (!moves.length) return -1;
  if (level === 0) {
    let best = moves[0], gain = -1;
    for (const cell of moves) { const n = place(board, cell, side).flips.length; if (n > gain) { gain = n; best = cell; } }
    return best;
  }
  const now = options.now || (() => performance.now()), start = now();
  const budget = options.budget ?? (level === 1 ? 400 : 1500);
  const deadline = Symbol('search deadline'); let nodes = 0;
  function checkTime() { if (now() - start >= budget) throw deadline; }
  function search(position, current, depth, alpha, beta) {
    if ((nodes++ & 31) === 0) checkTime();
    const choices = legalMoves(position, current);
    if (!choices.length) {
      if (!legalMoves(position, -current).length) {
        const score = counts(position), difference = current === BLACK ? score.black - score.white : score.white - score.black;
        return difference === 0 ? 0 : Math.sign(difference) * 100000 + difference;
      }
      return -search(position, -current, depth, -beta, -alpha);
    }
    if (depth === 0) return evaluate(position, current, choices.length);
    let best = -1000000;
    for (const cell of ordered(choices)) {
      const value = -search(place(position, cell, current).board, -current, depth - 1, -beta, -alpha);
      best = Math.max(best, value); alpha = Math.max(alpha, value); if (alpha >= beta) break;
    }
    return best;
  }
  let completed = moves[0];
  const maximum = level === 1 ? 3 : counts(board).empty <= 12 ? counts(board).empty : 7;
  for (let depth = 1; depth <= maximum; depth++) {
    let best = -1000000, candidate = completed, alpha = -1000000;
    const orderedRoot = [completed, ...moves.filter(p => p !== completed)];
    try {
      for (const cell of orderedRoot) {
        checkTime(); const value = -search(place(board, cell, side).board, -side, depth - 1, -1000000, -alpha);
        if (value > best) { best = value; candidate = cell; } alpha = Math.max(alpha, value);
      }
      completed = candidate;
    } catch (error) { if (error !== deadline) throw error; break; }
  }
  return completed;
}

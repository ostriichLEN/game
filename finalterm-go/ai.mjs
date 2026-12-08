import { BLACK, WHITE, groupAt, neighbors, analyzeMove, areaScore } from './engine.mjs';

function ownEye(board, index, side) {
  const around = neighbors(index); if (!around.every(p => board[p] === side)) return false;
  const row = Math.floor(index / 9), col = index % 9, diagonals = [];
  for (const dy of [-1, 1]) for (const dx of [-1, 1]) {
    const y = row + dy, x = col + dx; if (x >= 0 && x < 9 && y >= 0 && y < 9) diagonals.push(y * 9 + x);
  }
  const enemies = diagonals.filter(p => board[p] === -side).length;
  return around.length < 4 ? enemies === 0 : enemies <= 1;
}
function tactical(board, index, side, moveNumber, history) {
  const move = analyzeMove(board, index, side, history); if (!move.ok) return null;
  let value = move.captured.length * 28;
  if (ownEye(board, index, side) && !move.captured.length) value -= 130;
  if (move.group.liberties.size === 1) value -= 45 + move.group.stones.size * 9;
  else value += Math.min(5, move.group.liberties.size) * 1.8;
  const seen = new Set();
  for (const adjacent of neighbors(index)) {
    if (!board[adjacent] || seen.has(adjacent)) continue;
    const group = groupAt(board, adjacent); group.stones.forEach(p => seen.add(p));
    if (group.color === side && group.liberties.size === 1 && move.group.liberties.size > 1) value += 22 + group.stones.size * 7;
    if (group.color === -side && group.liberties.size === 2 && !move.captured.length) value += 8 + group.stones.size;
  }
  const row = Math.floor(index / 9), col = index % 9, edge = Math.min(row, col, 8 - row, 8 - col);
  value += edge === 2 ? 3 : edge === 3 ? 2 : edge === 0 ? -3 : 0;
  if (moveNumber < 12) {
    let nearest = 12;
    for (let p = 0; p < 81; p++) if (board[p]) nearest = Math.min(nearest, Math.abs(Math.floor(p / 9) - row) + Math.abs(p % 9 - col));
    value += Math.min(nearest, 4) * 1.1;
    if (index === 40 && moveNumber === 0) value += 1;
  }
  return { index, value, move };
}
export function chooseMove(snapshot) {
  const { board, turn: side, moveNumber, passes } = snapshot, history = new Set(snapshot.history);
  const candidates = [];
  for (let index = 0; index < 81; index++) if (!board[index]) {
    const candidate = tactical(board, index, side, moveNumber, history); if (candidate) candidates.push(candidate);
  }
  if (!candidates.length) return -1;
  candidates.sort((a, b) => b.value - a.value || a.index - b.index);
  const empty = board.filter(p => p === 0).length;
  // Accept a completed, safe position instead of filling one's own eyes.
  if (candidates[0].value < -15) return -1;
  if (passes > 0 && empty < 30 && candidates[0].move.captured.length === 0) {
    const score = areaScore(board), lead = side === BLACK ? score.black - score.white : score.white - score.black;
    if (lead > 0 && candidates[0].value < 13) return -1;
  }
  let chosen = candidates[0], best = -Infinity;
  for (const candidate of candidates.slice(0, 10)) {
    const nextHistory = new Set(history); nextHistory.add(candidate.move.key);
    let danger = 0;
    for (let reply = 0; reply < 81; reply++) if (!candidate.move.board[reply]) {
      const answer = analyzeMove(candidate.move.board, reply, -side, nextHistory);
      if (answer.ok) danger = Math.max(danger, answer.captured.length * 26);
    }
    const value = candidate.value - danger;
    if (value > best) { best = value; chosen = candidate; }
  }
  return chosen.index;
}

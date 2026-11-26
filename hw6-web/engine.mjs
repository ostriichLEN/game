export const X = 1, O = -1;
export const WIN_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const MOVE_ORDER = [4,0,2,6,8,1,3,5,7];
const values = new Map();
export function result(board) {
  for (const line of WIN_LINES) {
    if (board[line[0]] && line.every(cell => board[cell] === board[line[0]])) return { winner: board[line[0]], line, over: true };
  }
  return { winner: 0, line: [], over: board.every(Boolean) };
}
export function legalMoves(board) { return MOVE_ORDER.filter(cell => board[cell] === 0); }
export function place(board, cell, side) {
  if (!Number.isInteger(cell) || cell < 0 || cell > 8 || board[cell] !== 0 || result(board).over) return null;
  const next = [...board]; next[cell] = side; return next;
}
function positionKey(board, turn) { return board.reduce((key, cell) => key * 3 + cell + 1, turn === O ? 1 : 0); }
// Exact minimax to terminal states, including the human's timeout/pass action.
// Scores are from O's perspective. O never passes and always places a legal mark.
export function evaluate(board, turn) {
  const end = result(board), empty = board.filter(cell => cell === 0).length;
  if (end.over) return end.winner === O ? 10 + empty : end.winner === X ? -10 - empty : 0;
  const key = positionKey(board, turn);
  if (values.has(key)) return values.get(key);
  const scores = legalMoves(board).map(cell => evaluate(place(board, cell, turn), -turn));
  if (turn === X) scores.push(evaluate(board, O));
  const score = turn === O ? Math.max(...scores) : Math.min(...scores);
  values.set(key, score); return score;
}
export function chooseMove(board) {
  if (result(board).over) return null;
  let best = null, score = -Infinity;
  for (const cell of legalMoves(board)) {
    const candidate = evaluate(place(board, cell, O), X);
    if (candidate > score) { score = candidate; best = cell; }
  }
  return best;
}

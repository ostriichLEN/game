export const BLACK = 1, WHITE = -1, BOARD_SIZE = 8;
export const cellName = index => 'ABCDEFGH'[index % 8] + (Math.floor(index / 8) + 1);
const DIRECTIONS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
export function openingBoard() {
  const board = Array(64).fill(0); board[27] = WHITE; board[28] = BLACK; board[35] = BLACK; board[36] = WHITE; return board;
}
export function flipsFor(board, cell, side) {
  if ((side !== BLACK && side !== WHITE) || !Number.isInteger(cell) || cell < 0 || cell >= 64 || board[cell] !== 0) return [];
  const row = Math.floor(cell / 8), col = cell % 8, flips = [];
  for (const [dy, dx] of DIRECTIONS) {
    let y = row + dy, x = col + dx; const ray = [];
    while (y >= 0 && y < 8 && x >= 0 && x < 8 && board[y * 8 + x] === -side) { ray.push(y * 8 + x); y += dy; x += dx; }
    if (ray.length && y >= 0 && y < 8 && x >= 0 && x < 8 && board[y * 8 + x] === side) flips.push(...ray);
  }
  return flips;
}
export function legalMoves(board, side) {
  const result = []; for (let cell = 0; cell < 64; cell++) if (flipsFor(board, cell, side).length) result.push(cell); return result;
}
export function place(board, cell, side) {
  const flips = flipsFor(board, cell, side); if (!flips.length) return null;
  const next = [...board]; next[cell] = side; flips.forEach(p => next[p] = side); return { board: next, flips, cell, side };
}
export function counts(board) {
  let black = 0, white = 0; for (const side of board) { if (side === BLACK) black++; else if (side === WHITE) white++; }
  return { black, white, empty: 64 - black - white };
}
export function finalResult(board) {
  if (legalMoves(board, BLACK).length || legalMoves(board, WHITE).length) return null;
  const score = counts(board); return { ...score, winner: score.black === score.white ? 0 : score.black > score.white ? BLACK : WHITE };
}

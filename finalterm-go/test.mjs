import assert from 'node:assert/strict';
import { SIZE, BLACK, WHITE, neighbors, coordinates, groupAt, analyzeMove, areaScore, boardKey, GoGame } from './engine.mjs';
import { chooseMove } from './ai.mjs';
let checks = 0;
function check(value, label) { assert.ok(value, label); checks++; }
const empty = () => Array(81).fill(0);
function fixture(black, white, turn = BLACK) {
  const game = new GoGame(); game.start(); game.turn = turn;
  black.forEach(p => game.board[p] = BLACK); white.forEach(p => game.board[p] = WHITE);
  game.history = new Set([boardKey(game.board)]); return game;
}
check(SIZE === 9 && new GoGame().board.length === 81, '9 x 9 board');
check(coordinates(0) === 'A9' && coordinates(80) === 'J1' && coordinates(8) === 'J9', 'Go coordinates skip I');
assert.deepEqual(neighbors(0), [9, 1]); checks++;
check(neighbors(8).length === 2 && neighbors(40).length === 4 && !neighbors(8).includes(9), 'Orthogonal neighbors do not wrap rows');
let game = new GoGame(); check(!game.play(40).ok && game.phase === 'idle', 'No moves before start'); game.start();
check(game.turn === BLACK && game.play(40).ok && game.turn === WHITE && game.moveNumber === 1, 'Black first and alternating turns');
let key = boardKey(game.board), historySize = game.history.size;
check(!game.play(40).ok && !game.play(-1).ok && !game.play(81).ok && boardKey(game.board) === key && game.history.size === historySize && game.turn === WHITE, 'Illegal moves never change board or turn');
game = fixture([1], [0]); let move = game.play(9);
check(move.ok && move.captured.length === 1 && game.board[0] === 0 && game.captures.black === 1, 'Corner capture and prisoner count');
game = fixture([31,39,49,32,50], [40,41]);
let group = groupAt(game.board, 40);
check(group.stones.size === 2 && group.liberties.size === 1 && group.liberties.has(42), 'Connected groups share unique liberties');
move = game.play(42);
check(move.ok && move.captured.length === 2 && game.board[40] === 0 && game.board[41] === 0 && game.captures.black === 2, 'Capture whole group once');
game = fixture([], [31,39,41,49]); key = boardKey(game.board);
check(!game.play(40).ok && boardKey(game.board) === key && game.turn === BLACK, 'Suicide is rejected without mutation');
game = fixture([22,30,32,38,48,42,50,58], [31,39,41,49]); move = game.play(40);
check(move.ok && move.captured.length === 4 && groupAt(game.board, 40).liberties.size > 0, 'Capture is resolved before suicide check, including four adjacent groups');
game = fixture([31,39,49], [40,32,42,50]); const beforeKo = boardKey(game.board);
check(game.play(41).ok && game.board[40] === 0, 'Ko capture'); key = boardKey(game.board);
move = game.play(40);
check(!move.ok && move.reason.includes('劫爭') && boardKey(game.board) === key && game.turn === WHITE, 'Immediate ko recapture forbidden');
check(game.play(0).ok && game.play(8).ok && game.play(40).ok && game.board[41] === 0 && boardKey(game.board) !== beforeKo, 'Ko may be recaptured after intervening board changes');
game = new GoGame(); game.start();
const banned = analyzeMove(game.board, 40, BLACK); game.history.add(banned.key);
check(!game.play(40).ok, 'Positional superko checks every prior position');
game = new GoGame(); game.start(); check(game.pass() && game.turn === WHITE && game.passes === 1, 'Pass changes turn');
check(game.play(40).ok && game.passes === 0, 'Move resets consecutive passes');
check(game.pass() && game.pass() && game.phase === 'scoring', 'Two consecutive passes enter dead-stone review');
check(!game.play(1).ok && !game.pass(), 'Cannot place during scoring');
const scoreTurn = game.turn, scoreBoard = boardKey(game.board), scoreHistory = game.history.size;
check(game.markDead(40) && game.dead.has(40), 'Mark a dead group');
check(game.markDead(40) && !game.dead.has(40), 'Restore a marked group');
game.markDead(40); check(game.resume() && game.phase === 'playing' && game.turn === scoreTurn && game.dead.size === 0 && game.history.size === scoreHistory && boardKey(game.board) === scoreBoard, 'Resume preserves board, history and next player');
game = fixture([], [40,41]); game.pass(); game.pass(); game.markDead(40);
check(game.dead.size === 2 && game.dead.has(41), 'Dead-stone toggle affects the complete string');
game = new GoGame(); game.start(); game.pass(); game.pass();
check(game.confirmScore() && game.phase === 'finished' && game.result.white === 7.5 && game.result.winner === WHITE, 'Komi and final scoring');
check(!game.play(0).ok && !game.pass() && !game.resume(), 'Completed game is immutable');
game = new GoGame(); game.start(); check(game.resign(BLACK) && game.result.winner === WHITE && game.resigned === BLACK, 'Resignation ends game');
let board = empty(), score = areaScore(board);
check(score.neutral === 81 && score.black === 0 && score.white === 7.5, 'Empty board is neutral, not automatic territory');
board[0] = BLACK; board[80] = WHITE; score = areaScore(board);
check(score.blackStones === 1 && score.whiteStones === 1 && score.neutral === 79 && score.blackTerritory === 0 && score.whiteTerritory === 0, 'Mixed-border regions are neutral');
board = Array(81).fill(BLACK); board[40] = 0; score = areaScore(board);
check(score.blackStones === 80 && score.blackTerritory === 1 && score.black === 81 && score.white === 7.5, 'Area equals live stones plus surrounded empty points');
board[40] = WHITE; score = areaScore(board, new Set([40]));
check(score.black === 81 && score.white === 7.5 && board[40] === WHITE, 'Dead-stone removal affects score without mutating played board');
game = fixture([1], [0]);
check(chooseMove(game.snapshot()) === 9, 'AI finds a direct capture');
const snapshot = game.snapshot(); snapshot.board[5] = WHITE; snapshot.history.push('sample');
check(game.board[5] === 0 && !game.history.has('sample'), 'Worker snapshots are independent');
// Deterministic random legal games stress capture accounting, repetition, and liberties.
let seed = 1122926;
function random(n) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; }
let stressMoves = 0;
for (let round = 0; round < 12; round++) {
  game = new GoGame(); game.start(); let placed = 0, captured = 0;
  for (let turn = 0; turn < 100; turn++) {
    const candidates = [];
    for (let p = 0; p < 81; p++) if (analyzeMove(game.board, p, game.turn, game.history).ok) candidates.push(p);
    if (!candidates.length) break;
    const result = game.play(candidates[random(candidates.length)]); placed++; stressMoves++; captured += result.captured.length;
    check(result.ok && game.board.filter(Boolean).length === placed - captured, 'Every placed/captured stone is accounted for');
    check(game.history.size === placed + 1, 'Legal placements never repeat a board');
    for (let p = 0; p < 81; p++) if (game.board[p]) check(groupAt(game.board, p).liberties.size > 0, 'No zero-liberty string survives a move');
    const area = areaScore(game.board);
    check(area.black + area.white - area.komi + area.neutral === 81, 'Area partition conserves all 81 points');
  }
}
game = new GoGame(); game.start();
for (let turn = 0; turn < 28 && game.phase === 'playing'; turn++) {
  const index = chooseMove(game.snapshot());
  if (index < 0) game.pass(); else check(game.play(index).ok, 'AI self-play always chooses a legal non-repeating move');
}
console.log(JSON.stringify({ status: 'PASS', checks, stressMoves, aiMoves: game.moveNumber, tested: ['capture','groups/liberties','suicide','capture-before-suicide','ko/superko','passes','dead review','area/komi','resume','resign','random games','AI legality'] }, null, 2));

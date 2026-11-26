import assert from 'node:assert/strict';
import { X, O, WIN_LINES, place, result, chooseMove, evaluate, legalMoves } from './engine.mjs';
import { GameController } from './controller.mjs';

let assertions = 0;
function check(condition, label) { assert.ok(condition, label); assertions++; }
const empty = () => Array(9).fill(0);
check(evaluate(empty(), X) === 0, 'Optimal play from empty board is a draw');
for (const side of [X, O]) for (const line of WIN_LINES) {
  const board = empty(); line.forEach(cell => board[cell] = side);
  check(result(board).winner === side && result(board).over, 'All eight winning lines, both sides');
}
check(chooseMove([O,O,0,X,X,0,X,0,0]) === 2, 'Take immediate winning move');
check(chooseMove([X,X,0,O,0,0,0,0,0]) === 2, 'Block immediate threat');
check(chooseMove([X,0,0,0,O,0,0,0,X]) % 2 === 1, 'Block opposite-corner fork');
check(result([X,O,X,X,O,O,O,X,X]).over && !result([X,O,X,X,O,O,O,X,X]).winner, 'Recognize draw');
check(place(empty(), -1, X) === null && place(empty(), 9, X) === null && place(empty(), 1.5, X) === null, 'Reject invalid coordinates');
const occupied = [X,0,0,0,0,0,0,0,0];
check(place(occupied, 0, O) === null && occupied[0] === X, 'Occupied squares cannot be overwritten');
check(place([X,X,X,0,0,0,0,0,0], 4, O) === null, 'Reject moves after victory');

// Explore every human move, every human timeout, and EVERY equally optimal O response.
// Verify reachability instead of relying on a sample of games or a depth-limited AI.
const seen = new Set(); let computerWins = 0, draws = 0, computerDecisions = 0;
function prove(board, turn) {
  const key = board.join(',') + ':' + turn; if (seen.has(key)) return; seen.add(key);
  const end = result(board);
  check(end.winner !== X, 'No player-winning state is reachable against optimal computer');
  if (end.over) { if (end.winner === O) computerWins++; else draws++; return; }
  if (turn === X) {
    for (const cell of legalMoves(board)) prove(place(board, cell, X), O);
    prove(board, O); // Expiration at any player turn, including the opening.
  } else {
    computerDecisions++;
    const chosen = chooseMove(board);
    check(chosen !== null && board[chosen] === 0, 'Computer selects a legal square');
    const best = evaluate(board, O);
    check(best >= 0 && evaluate(place(board, chosen, O), X) === best, 'Actual computer strategy is non-losing and optimal');
    for (const cell of legalMoves(board)) {
      const next = place(board, cell, O);
      if (evaluate(next, X) === best) prove(next, X);
    }
  }
}
prove(empty(), X);
check(draws > 0 && computerWins > 0, 'Both draws and computer wins are reachable');

class Clock {
  time = 0; id = 0; jobs = new Map();
  now = () => this.time;
  schedule = (fn, delay) => { const id = ++this.id; this.jobs.set(id, { fn, at: this.time + delay }); return id; };
  cancel = id => this.jobs.delete(id);
  advance(ms) {
    const target = this.time + ms;
    while (true) {
      const next = [...this.jobs.entries()].filter(([,v]) => v.at <= target).sort((a,b) => a[1].at-b[1].at)[0];
      if (!next) break;
      this.time = next[1].at; this.jobs.delete(next[0]); next[1].fn();
    }
    this.time = target;
  }
}
const clock = new Clock(), game = new GameController(clock);
check(game.state.phase === 'idle', 'No countdown before player starts');
game.start(); check(game.state.phase === 'human' && game.state.deadline === 3000 && game.state.board.every(c => c === 0), 'Player always starts with three seconds');
clock.advance(2999); check(game.state.phase === 'human', 'No premature expiration');
clock.advance(1); check(game.state.phase === 'computer' && game.state.board.every(c => c === 0) && game.state.timedOut, 'Timeout skips turn without inventing X move');
check(!game.humanMove(0), 'Player cannot move during computer turn');
clock.advance(280); check(game.state.phase === 'human' && game.state.board.filter(c => c === O).length === 1 && game.state.deadline === clock.time + 3000, 'Computer responds then restores full countdown');
game.start(); game.humanMove(0); check(game.state.phase === 'computer' && game.state.board[0] === X, 'Human moves first');
game.start(); clock.advance(280); check(game.state.board.every(c => c === 0), 'Restart cancels pending computer move');
clock.time += 4000;
check(!game.humanMove(0) && game.state.phase === 'computer' && game.state.board.every(c => c === 0), 'Late input is rejected even if browser timers were throttled');
game.start(); game.humanMove(0); clock.advance(280);
const deadline = game.state.deadline;
check(!game.humanMove(0) && game.state.deadline === deadline, 'Illegal move does not reset clock');
game.start(); game.humanMove(0); game.destroy(); clock.advance(4000);
check(game.state.board.filter(Boolean).length === 1 && clock.jobs.size === 0, 'Destroy cancels timers and stale moves');
console.log(JSON.stringify({ status: 'PASS', assertions, reachableVerifiedStates: seen.size, computerDecisions, computerWinStates: computerWins, drawStates: draws, humanWinStates: 0 }, null, 2));

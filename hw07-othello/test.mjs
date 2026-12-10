import assert from 'node:assert/strict';
import { BLACK, WHITE, openingBoard, flipsFor, legalMoves, place, counts, finalResult } from './engine.mjs';
import { chooseMove } from './ai.mjs';
import { OthelloController, FLIP_MILLISECONDS, TURN_MILLISECONDS } from './controller.mjs';
let checks = 0;
function check(value, label) { assert.ok(value, label); checks++; }
const rows = (...lines) => lines.join('').split('').map(c => c === 'B' ? BLACK : c === 'W' ? WHITE : 0);
let board = openingBoard();
assert.deepEqual(counts(board), { black:2, white:2, empty:60 }); checks++;
assert.deepEqual(legalMoves(board, BLACK), [19,26,37,44]); checks++;
check(place(board, 0, BLACK) === null && place(board, 27, BLACK) === null && !flipsFor(board, -1, BLACK).length && !flipsFor(board, 64, BLACK).length, 'Reject invalid and occupied moves');
check(!flipsFor(board, 19, 0).length, 'Reject invalid side');
let move = place(board, 19, BLACK);
check(move.flips.length === 1 && move.flips[0] === 27 && counts(move.board).black === 4 && counts(move.board).white === 1, 'Opening move and score');
check(counts(board).black === 2 && board[19] === 0, 'Pure rules do not mutate snapshots');
board = rows('--------','-B-B-B--','--WWW---','-BW-WB--','--WWW---','-B-B-B--','--------','--------');
move = place(board, 27, BLACK); check(move.flips.length === 8 && counts(move.board).white === 0, 'Flip all eight directions');
board = rows('-------B','W-------','--------','--------','--------','--------','--------','--------');
check(flipsFor(board, 9, BLACK).length === 0, 'No row wrapping');
const blackPass = rows('-BWWWWWW','WWWWWWWW','WWWWWWWW','WWWWWWWW','WWWWWWWW','WWWWWWWW','WWWWWWWW','WWWWWWWW');
check(!legalMoves(blackPass, BLACK).length && legalMoves(blackPass, WHITE)[0] === 0 && finalResult(blackPass) === null, 'Forced pass is not premature game over');
check(finalResult(place(blackPass, 0, WHITE).board).winner === WHITE, 'Full-board win');
check(finalResult(Array(64).fill(BLACK)).winner === BLACK, 'Black win');
check(finalResult(rows('BBBBBBBB','BBBBBBBB','BBBBBBBB','BBBBBBBB','WWWWWWWW','WWWWWWWW','WWWWWWWW','WWWWWWWW')).winner === 0, 'Draw');
const corner = rows('-BW-----','--------','--------','---WB---','---BW---','--------','--------','--------');
for (let level = 0; level <= 2; level++) {
  board = place(openingBoard(), 19, BLACK).board;
  check(legalMoves(board, WHITE).includes(chooseMove(board, WHITE, level)), 'AI returns legal move at level '+level);
  check(chooseMove(blackPass, BLACK, level) === -1, 'AI handles pass at level '+level);
  if (level > 0) check(chooseMove(corner, WHITE, level) === 0, 'Positional AI takes corner at level '+level);
}
check(legalMoves(board, WHITE).includes(chooseMove(board, WHITE, 2, { budget:0 })), 'Deadline preserves a legal fallback');
let seed = 1122926; const random = n => { seed = (Math.imul(seed,1664525)+1013904223)>>>0; return seed%n; };
let completeGames = 0;
for (let round = 0; round < 24; round++) {
  board = openingBoard(); let side = BLACK, moves = 0, passes = 0;
  while (!finalResult(board)) {
    const legal = legalMoves(board, side);
    if (!legal.length) { passes++; side = -side; continue; }
    const before = counts(board), cell = round < 3 && side === WHITE ? chooseMove(board, side, 0) : legal[random(legal.length)];
    move = place(board, cell, side); const after = counts(move.board);
    check(after.empty === before.empty - 1 && move.flips.length > 0, 'One placement uses one empty cell');
    check((side === BLACK ? after.black - before.black : after.white - before.white) === move.flips.length + 1, 'Flips and own score are conserved');
    board = move.board; side = -side; moves++;
    check(moves <= 60 && passes <= 60, 'Complete games terminate');
  }
  check(counts(board).black + counts(board).white + counts(board).empty === 64, 'Final accounting'); completeGames++;
}
class Clock {
  time = 0; next = 0; jobs = new Map();
  now = () => this.time;
  schedule = (fn, delay) => { const id = ++this.next; this.jobs.set(id, { fn, at:this.time+delay }); return id; };
  cancel = id => this.jobs.delete(id);
  async advance(milliseconds) {
    const target = this.time + milliseconds;
    while (true) {
      const job = [...this.jobs.entries()].filter(([,v])=>v.at<=target).sort((a,b)=>a[1].at-b[1].at)[0]; if (!job) break;
      this.time = job[1].at; this.jobs.delete(job[0]); await job[1].fn();
    }
    this.time = target;
  }
}
let clock = new Clock();
let game = new OthelloController({ now:clock.now, schedule:clock.schedule, cancel:clock.cancel, ai:async position => legalMoves(position, WHITE)[0] ?? -1 });
check(game.state.phase === 'idle', 'Wait for user gesture to start');
game.start(); check(game.state.phase === 'human' && game.state.deadline === 10000 && game.state.legal.length === 4, 'Human starts with four moves and ten seconds');
check(!game.humanMove(0) && game.state.deadline === 10000, 'Invalid input cannot extend deadline');
check(game.humanMove(19) && game.state.phase === 'animating' && game.state.deadline === 0, 'Placement suspends clock during flips');
check(!game.humanMove(26), 'Input is locked while flipping');
await clock.advance(FLIP_MILLISECONDS); check(game.state.phase === 'computer', 'Computer starts after animation');
await clock.advance(180); check(game.state.phase === 'animating' && game.state.moveSide === WHITE, 'Computer move animates');
await clock.advance(FLIP_MILLISECONDS); check(game.state.phase === 'human' && game.state.deadline === clock.time + TURN_MILLISECONDS, 'Player receives fresh ten seconds after computer flip');
game.start(); const initial = [...game.state.board];
await clock.advance(9999); check(game.state.phase === 'human', 'No premature timeout');
await clock.advance(1); check(game.state.phase === 'computer' && game.state.notice.includes('超時') && game.state.board.join() === initial.join(), 'Timeout skips player without inventing a move');
await clock.advance(180 + FLIP_MILLISECONDS); check(game.state.phase === 'human' && counts(game.state.board).empty === 59, 'Computer responds after timeout');
game.start(); clock.time += 10001; check(!game.humanMove(19) && counts(game.state.board).empty === 60, 'Late click rejected even when timer is delayed');
game.start(); game.humanMove(19); game.start(); await clock.advance(1000);
check(game.state.phase === 'human' && counts(game.state.board).black === 2 && game.state.moveNumber === 0, 'Restart cancels flip callbacks');
game.start(); game.state.board = blackPass; game.state.side = BLACK; game.advance();
check(game.state.phase === 'computer' && game.state.notice.includes('無棋可下'), 'Player forced pass schedules computer');
await clock.advance(180 + FLIP_MILLISECONDS);
check(game.state.phase === 'finished' && game.state.result.winner === WHITE && clock.jobs.size === 0, 'Finish stops all timers');
game.start(); game.state.board = blackPass.map(c => -c); game.state.side = WHITE; game.advance();
check(game.state.phase === 'human' && game.state.legal[0] === 0 && game.state.deadline === clock.time + 10000, 'Computer forced pass grants a full human turn');
let release;
game.destroy(); clock = new Clock();
game = new OthelloController({ now:clock.now, schedule:clock.schedule, cancel:clock.cancel, ai:()=>new Promise(resolve=>release=resolve) });
game.start(); game.humanMove(19); await clock.advance(FLIP_MILLISECONDS);
const pending = clock.advance(180); await Promise.resolve();
game.start(2); release(20); await pending;
check(game.level === 2 && game.state.moveNumber === 0 && counts(game.state.board).empty === 60, 'Difficulty/restart ignores stale AI replies');
game.humanMove(19); game.end(); await clock.advance(5000);
check(game.state.phase === 'ended' && game.state.deadline === 0 && clock.jobs.size === 0, 'End cancels animation and AI work');
game.start(0); check(game.state.phase === 'human' && game.state.deadline === clock.time+10000, 'Restart after end works');
game.destroy();
console.log(JSON.stringify({ status:'PASS', checks, completeGames, tested:['eight-direction flips','invalid moves','scores','forced passes','win/lose/draw','three AI levels','AI deadline','ten-second timeout','late input','animation timing','stale callbacks','restart','end'] }, null, 2));

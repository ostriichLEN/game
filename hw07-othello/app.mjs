import { BLACK, WHITE, cellName, openingBoard, legalMoves, counts } from './engine.mjs';
import { chooseMove } from './ai.mjs';
import { OthelloController } from './controller.mjs';
import { OthelloAudio } from './audio.mjs';

const $ = selector => document.querySelector(selector), cells = [];
const cellLayer = $('#cells'), levelSelect = $('#difficulty'), workerSource = $('#othello-worker').textContent;
const workerURL = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
let audio = new OthelloAudio(), frame = null, previousBoard = openingBoard(), animatedKey = '', resultKey = '', seenVersion = -1;
const controller = new OthelloController({ ai: computerMove, onChange: render });

function computerMove(board, level, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Canceled', 'AbortError')); return; }
    let worker;
    const cleanup = () => { signal.removeEventListener('abort', abort); if (worker) worker.terminate(); };
    const abort = () => { cleanup(); reject(new DOMException('Canceled', 'AbortError')); };
    const fallback = () => {
      cleanup(); if (signal.aborted) { reject(new DOMException('Canceled', 'AbortError')); return; }
      try { resolve(chooseMove(board, WHITE, level, { budget: 120 })); } catch (error) { reject(error); }
    };
    signal.addEventListener('abort', abort, { once: true });
    try {
      worker = new Worker(workerURL);
      worker.onmessage = event => { cleanup(); resolve(event.data.cell); };
      worker.onerror = fallback; worker.postMessage({ board, level });
    } catch { fallback(); }
  });
}
function createBoard() {
  let art = '<defs><linearGradient id="timber" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b49261"/><stop offset="1" stop-color="#84613d"/></linearGradient></defs><rect width="600" height="600" fill="url(#timber)"/>';
  for (let x = 4; x < 600; x += 8) art += `<path d="M${x} 0 Q${x-9} 280 ${x+4} 600" fill="none" stroke="#e4d1a3" stroke-opacity=".065"/>`;
  art += '<rect x="40" y="40" width="520" height="520" fill="#263e2d"/>';
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) art += `<rect x="${44+col*64}" y="${44+row*64}" width="64" height="64" fill="${(row+col)%2?'#3a624b':'#3d664e'}" stroke="#284732" stroke-width="1"/>`;
  for (let i = 0; i < 8; i++) {
    const p = 76 + i * 64;
    art += `<g font-family="system-ui" font-size="13" fill="#ecdfbc" text-anchor="middle"><text x="${p}" y="27">${'ABCDEFGH'[i]}</text><text x="${p}" y="583">${'ABCDEFGH'[i]}</text><text x="23" y="${p+5}">${i+1}</text><text x="577" y="${p+5}">${i+1}</text></g>`;
  }
  for (const [row,col] of [[2,2],[2,6],[6,2],[6,6]]) art += `<circle cx="${44+col*64}" cy="${44+row*64}" r="3.3" fill="#213c29"/>`;
  $('#board-art').innerHTML = art;
  for (let index = 0; index < 64; index++) {
    const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'cell'; cell.dataset.index = index;
    cell.style.left = `${(44+index%8*64)/6}%`; cell.style.top = `${(44+Math.floor(index/8)*64)/6}%`;
    cellLayer.append(cell); cells.push(cell);
  }
}
function render(state) {
  if (!cells.length) return;
  if (frame !== null) cancelAnimationFrame(frame); frame = null;
  const newVersion = seenVersion !== controller.version;
  if (newVersion) { cells.forEach(cell => cell.getAnimations({ subtree: true }).forEach(animation => animation.cancel())); seenVersion = controller.version; animatedKey = ''; resultKey = ''; }
  const moveKey = `${controller.version}:${state.moveNumber}`;
  const animate = state.phase === 'animating' && animatedKey !== moveKey;
  if (animate) animatedKey = moveKey;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hints = new Set(state.phase === 'human' ? state.legal : state.phase === 'idle' ? legalMoves(state.board, BLACK) : []);
  cells.forEach((cell, index) => {
    const side = state.board[index], old = previousBoard[index];
    cell.disabled = state.phase !== 'human' || !hints.has(index); cell.classList.toggle('hint', hints.has(index));
    cell.setAttribute('aria-label', cellName(index) + '，' + (side === BLACK ? '黑棋' : side === WHITE ? '白棋' : hints.has(index) ? '可落子' : '空格'));
    let disc = cell.querySelector('.disc');
    if (!side) { cell.replaceChildren(); return; }
    if (!disc) {
      disc = document.createElement('span'); disc.className = 'disc'; disc.innerHTML = '<span class="face black"></span><span class="face white"></span>'; cell.append(disc);
    }
    const angle = side === BLACK ? 0 : 180; disc.style.transform = `rotateY(${angle}deg)`;
    disc.dataset.side = side;
    if (animate && !reducedMotion && state.flips.includes(index)) {
      const distance = Math.hypot(index%8-state.lastMove%8, Math.floor(index/8)-Math.floor(state.lastMove/8));
      const from = old === BLACK ? 0 : 180, to = side === BLACK ? 360 : 180;
      disc.animate([{ transform:`rotateY(${from}deg)` }, { transform:`rotateY(${to}deg)` }], { duration:330, delay:distance*24, easing:'cubic-bezier(.4,0,.2,1)', fill:'backwards' });
    } else if (animate && !reducedMotion && index === state.lastMove) {
      disc.animate([{ transform:`translateY(-10px) scale(.65) rotateY(${angle}deg)`, opacity:.3 }, { transform:`scale(1) rotateY(${angle}deg)`, opacity:1 }], { duration:240, easing:'cubic-bezier(.2,.8,.3,1.1)' });
    }
    const marker = cell.querySelector('.last-mark');
    if (index === state.lastMove && !marker) { const dot = document.createElement('span'); dot.className = 'last-mark'; cell.append(dot); }
    else if (index !== state.lastMove && marker) marker.remove();
  });
  previousBoard = [...state.board];
  const score = counts(state.board);
  $('#black-score').textContent = score.black; $('#white-score').textContent = score.white;
  $('#black-share').style.width = `${score.black / Math.max(1, score.black + score.white) * 100}%`;
  $('#move-number').textContent = `第 ${state.moveNumber} 手`;
  const messages = {
    idle:['準備開局','玩家先手，黑白輪流落子。'], human:['輪到你','選擇金色圓圈落子。'], computer:['電腦思考中…','正在尋找下一步。'],
    animating:['翻子中…',`這一手翻轉 ${state.flips.length} 顆棋子。`], ended:['已結束遊戲','按重新開始即可開啟新局。'],
    finished:[state.result?.winner === BLACK ? '你獲勝' : state.result?.winner === WHITE ? '電腦獲勝' : '平手',`黑 ${score.black}：白 ${score.white}`]
  };
  [$('#status').textContent, $('#message').textContent] = messages[state.phase];
  if (state.notice) $('#message').textContent = state.notice;
  $('#start').innerHTML = (state.phase === 'idle' ? '開始對局' : state.phase === 'finished' ? '再下一局' : '重新開始') + '<span aria-hidden="true">→</span>';
  $('#end').disabled = state.phase === 'idle' || state.phase === 'ended';
  if (animate) { audio.stopUrgency(); audio.play('stone'); audio.play('flip', state.flips.length); }
  if (state.phase === 'finished' && resultKey !== moveKey) {
    resultKey = moveKey; if (state.result.winner) audio.play(state.result.winner === BLACK ? 'win' : 'lose');
  }
  if (state.phase === 'ended') audio.stop();
  $('.clock').classList.toggle('inactive', state.phase !== 'human'); $('.clock').classList.remove('urgent');
  if (state.phase === 'human') { audio.setUrgency(state.deadline); paintClock(); }
  else {
    audio.stopUrgency(); $('#seconds').textContent = state.phase === 'idle' ? '10.0' : '—';
    $('#time-bar').style.transform = `scaleX(${state.phase === 'idle' ? 1 : 0})`;
    $('.time-track').setAttribute('aria-valuenow', state.phase === 'idle' ? 10 : 0);
  }
}
function paintClock() {
  if (controller.state.phase !== 'human') return;
  if (controller.checkDeadline()) return;
  const left = Math.max(0, (controller.state.deadline - performance.now()) / 1000);
  $('#seconds').textContent = left.toFixed(1); $('#time-bar').style.transform = `scaleX(${left/10})`;
  $('.time-track').setAttribute('aria-valuenow', left.toFixed(1)); $('.clock').classList.toggle('urgent', left <= 3);
  frame = requestAnimationFrame(paintClock);
}
function restart() { audio.stopUrgency(); audio.start(); controller.start(Number(levelSelect.value)); }
createBoard(); render(controller.state);
cellLayer.addEventListener('click', event => { const cell = event.target.closest('button[data-index]'); if (cell) controller.humanMove(Number(cell.dataset.index)); });
cellLayer.addEventListener('keydown', event => {
  const cell = event.target.closest('button[data-index]'); if (!cell) return;
  const delta = { ArrowLeft:-1, ArrowRight:1, ArrowUp:-8, ArrowDown:8 }[event.key]; if (!delta) return;
  event.preventDefault(); const index = Number(cell.dataset.index);
  for (let n = 1; n < 65; n++) { const next = (index+delta*n%64+64)%64; if (!cells[next].disabled) { cells[next].focus(); break; } }
});
$('#start').addEventListener('click', restart); $('#restart').addEventListener('click', restart);
levelSelect.addEventListener('change', restart); $('#end').addEventListener('click', () => controller.end());
$('#music').addEventListener('click', async () => { await audio.unlock(); audio.setMusic(!audio.musicOn); if (audio.musicOn && !audio.running && controller.state.phase !== 'ended') audio.start(); $('#music').setAttribute('aria-pressed', audio.musicOn); });
$('#effects').addEventListener('click', async () => {
  await audio.unlock(); audio.effectsOn = !audio.effectsOn; $('#effects').setAttribute('aria-pressed', audio.effectsOn);
  if (!audio.effectsOn) audio.stopUrgency(); else if (controller.state.phase === 'human') audio.setUrgency(controller.state.deadline);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) controller.checkDeadline(); });
window.addEventListener('pagehide', () => { controller.destroy(); audio.destroy(); if (frame !== null) cancelAnimationFrame(frame); });
window.addEventListener('pageshow', event => {
  if (event.persisted) { audio = new OthelloAudio(); controller.state = controller.fresh('idle'); $('#music').setAttribute('aria-pressed',true); $('#effects').setAttribute('aria-pressed',true); render(controller.state); }
});

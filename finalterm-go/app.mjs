import { BLACK, WHITE, GoGame, coordinates } from './engine.mjs';
import { chooseMove } from './ai.mjs';
import { GoAudio } from './audio.mjs';

const $ = selector => document.querySelector(selector);
const boardElement = $('#goban'), pointLayer = $('#points'), primaryButton = $('#primary'), resumeButton = $('#resume'), resignButton = $('#resign'), modeSelect = $('#mode');
let game = new GoGame(), audio = new GoAudio(), busy = false, worker = null, aiTimer = null, version = 0;
let previousBoard = Array(81).fill(0);
const workerSource = $('#go-worker').textContent;
const workerURL = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
const points = [];

function createBoard() {
  let art = '<defs><linearGradient id="wood" x1="0" y1="0" x2="1" y2=".7"><stop stop-color="#e7c78d"/><stop offset="1" stop-color="#cfa767"/></linearGradient></defs><rect width="600" height="600" fill="url(#wood)"/>';
  for (let x = 4; x < 600; x += 8) art += `<path d="M${x} 0 Q${x-9} 280 ${x+4} 600" fill="none" stroke="#84622d" stroke-opacity=".045"/>`;
  for (let i = 0; i < 9; i++) {
    const p = 60 + i * 60;
    art += `<path d="M60 ${p}H540 M${p} 60V540" stroke="#5a482c" stroke-width="${i === 0 || i === 8 ? 1.8 : 1.2}" fill="none"/>`;
    art += `<g fill="#705732" font-size="13" font-family="system-ui" text-anchor="middle"><text x="${p}" y="30">${'ABCDEFGHJ'[i]}</text><text x="${p}" y="580">${'ABCDEFGHJ'[i]}</text><text x="28" y="${p+5}">${9-i}</text><text x="574" y="${p+5}">${9-i}</text></g>`;
  }
  for (const [row,col] of [[2,2],[2,6],[4,4],[6,2],[6,6]]) art += `<circle cx="${60+col*60}" cy="${60+row*60}" r="4" fill="#5a482c"/>`;
  $('#board-art').innerHTML = art;
  for (let i = 0; i < 81; i++) {
    const point = document.createElement('button'); point.type = 'button'; point.className = 'point empty'; point.dataset.index = i;
    point.style.left = `${10 + i % 9 * 10}%`; point.style.top = `${10 + Math.floor(i / 9) * 10}%`;
    point.setAttribute('aria-label', coordinates(i) + '，空點'); point.disabled = true;
    pointLayer.append(point); points.push(point);
  }
}
function cancelAI() { version++; clearTimeout(aiTimer); if (worker) worker.terminate(); worker = null; busy = false; }
function newGame() {
  cancelAI(); game = new GoGame(); previousBoard = Array(81).fill(0); points.forEach(point => point.replaceChildren()); render();
}
function playerTurn() { return modeSelect.value === 'local' || game.turn === BLACK; }
function render(message = '') {
  const scoring = game.phase === 'scoring' || (game.phase === 'finished' && !game.resigned);
  const score = scoring ? game.previewScore() : null;
  boardElement.dataset.turn = game.turn === BLACK ? 'black' : 'white';
  points.forEach((point, index) => {
    const color = game.board[index], dead = game.dead.has(index);
    point.classList.toggle('empty', !color);
    point.disabled = busy || (game.phase === 'scoring' ? !color : game.phase !== 'playing' || !playerTurn() || Boolean(color));
    point.setAttribute('aria-label', coordinates(index) + '，' + (color === BLACK ? '黑棋' : color === WHITE ? '白棋' : '空點') + (dead ? '，已標記死子' : ''));
    const was = previousBoard[index], existing = point.querySelector('.stone');
    if (color) {
      if (!existing || existing.dataset.side !== String(color)) {
        point.replaceChildren(); const stone = document.createElement('span'); stone.className = 'stone ' + (color === BLACK ? 'black' : 'white') + (was !== color ? ' arriving' : '');
        stone.dataset.side = color; point.append(stone);
      }
      const stone = point.querySelector('.stone'); stone.classList.toggle('last', index === game.lastMove && !scoring); stone.classList.toggle('dead', dead);
    } else if (existing?.classList.contains('leaving') && !scoring) {
      // Retain the outgoing stone while the next turn/status is rendered.
    } else if (was && existing && game.lastCaptured.includes(index) && !scoring) {
      existing.className = 'stone ' + (was === BLACK ? 'black' : 'white') + ' leaving'; setTimeout(() => existing.remove(), 400);
    } else point.replaceChildren();
    if (!color && score?.ownership[index]) { const territory = document.createElement('span'); territory.className = 'territory' + (score.ownership[index] === WHITE ? ' white' : ''); point.append(territory); }
  });
  previousBoard = [...game.board];
  $('#black-value').textContent = score ? score.black : game.board.filter(p => p === BLACK).length;
  $('#white-value').textContent = score ? score.white : game.board.filter(p => p === WHITE).length;
  $('#black-unit').textContent = score ? '活子＋圍地' : '盤上棋子'; $('#white-unit').textContent = score ? '活子＋圍地＋貼目' : '盤上棋子';
  $('#black-captures').textContent = '提子 ' + game.captures.black; $('#white-captures').textContent = '提子 ' + game.captures.white;
  const side = game.turn === BLACK ? '黑棋' : '白棋';
  let status = '準備開局', detail = '落在交叉點，圍住對方棋子即可提子。';
  if (game.phase === 'playing') {
    status = busy ? '電腦思考中…' : modeSelect.value === 'ai' ? '輪到你・黑棋' : side + '落子';
    detail = game.passes ? '上一手停一手。再次停一手將進入計分。' : '可落子，或選擇停一手。';
    if (game.lastCaptured.length) detail = `剛才提取 ${game.lastCaptured.length} 顆棋子。`;
  } else if (game.phase === 'scoring') { status = '終局・確認死子'; detail = '點選棋串標記死子，再確認計分。有爭議可恢復對局。'; }
  else if (game.phase === 'finished') {
    status = game.result.winner === BLACK ? '黑棋獲勝' : game.result.winner === WHITE ? '白棋獲勝' : '平手';
    detail = game.resigned ? (game.resigned === BLACK ? '黑棋' : '白棋') + '認輸。' : `黑 ${game.result.black} · 白 ${game.result.white}（含貼目）\n勝差 ${game.result.margin} 目。`;
  }
  $('#status').textContent = status; $('#message').textContent = message || detail; $('.status-box').classList.toggle('error', Boolean(message));
  $('#turn-indicator').classList.toggle('white', game.turn === WHITE);
  $('#board-caption').textContent = game.phase === 'scoring' ? '點選棋串，切換死活標記' : game.phase === 'finished' ? '對局結束' : side + (game.phase === 'idle' ? '先手' : '行棋');
  $('#move-number').textContent = '第 ' + game.moveNumber + ' 手';
  primaryButton.innerHTML = game.phase === 'idle' ? '開始對局<span aria-hidden="true">→</span>' : game.phase === 'scoring' ? '確認計分<span aria-hidden="true">→</span>' : game.phase === 'finished' ? '再下一局<span aria-hidden="true">↻</span>' : '停一手<span aria-hidden="true">→</span>';
  primaryButton.disabled = busy || (game.phase === 'playing' && !playerTurn());
  resumeButton.hidden = game.phase !== 'scoring';
  resignButton.disabled = game.phase !== 'playing';
}
function finishMove(move) {
  if (!move.ok) { audio.play('illegal'); render(move.reason); return; }
  const current = version;
  audio.play('stone'); if (move.captured.length) setTimeout(() => { if (current === version) audio.play('capture', move.captured.length); }, 70);
  render(); requestAI();
}
function requestAI() {
  if (game.phase !== 'playing' || modeSelect.value !== 'ai' || game.turn !== WHITE) return;
  busy = true; render(); const current = version, snapshot = game.snapshot();
  function accept(index) {
    if (current !== version) return;
    if (worker) worker.terminate(); worker = null; busy = false;
    if (index < 0) { game.pass(); audio.play('pass'); render(); }
    else finishMove(game.play(index));
  }
  aiTimer = setTimeout(() => {
    if (current !== version) return;
    try {
      worker = new Worker(workerURL);
      worker.onmessage = event => accept(event.data.index);
      worker.onerror = () => { if (current !== version) return; if (worker) worker.terminate(); worker = null; accept(chooseMove(snapshot)); };
      worker.postMessage(snapshot);
    } catch { accept(chooseMove(snapshot)); }
  }, 300);
}
createBoard(); render();
pointLayer.addEventListener('click', event => {
  const point = event.target.closest('button[data-index]'); if (!point || point.disabled || busy) return;
  const index = Number(point.dataset.index);
  if (game.phase === 'scoring') { game.markDead(index); audio.play('pass'); render(); }
  else if (game.phase === 'playing' && playerTurn()) finishMove(game.play(index));
});
pointLayer.addEventListener('keydown', event => {
  const point = event.target.closest('button[data-index]'); if (!point) return;
  const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 9, ArrowUp: -9 }[event.key]; if (!delta) return;
  event.preventDefault(); const current = Number(point.dataset.index);
  for (let n = 1; n < 82; n++) { const next = (current + delta * n % 81 + 81) % 81; if (!points[next].disabled) { points[next].focus(); break; } }
});
primaryButton.addEventListener('click', () => {
  if (game.phase === 'idle') { game.start(); audio.start(); render(); }
  else if (game.phase === 'finished') { newGame(); game.start(); audio.start(); render(); }
  else if (game.phase === 'scoring') { game.confirmScore(); audio.play('finish'); render(); }
  else if (!busy && playerTurn()) { game.pass(); audio.play('pass'); render(); requestAI(); }
});
resumeButton.addEventListener('click', () => { if (game.resume()) { render(); requestAI(); } });
resignButton.addEventListener('click', () => {
  if (game.phase !== 'playing') return;
  const color = modeSelect.value === 'ai' ? BLACK : game.turn;
  cancelAI(); game.resign(color); audio.play('finish'); render();
});
$('#new-game').addEventListener('click', newGame); modeSelect.addEventListener('change', newGame);
$('#music').addEventListener('click', async () => { await audio.unlock(); audio.setMusic(!audio.musicOn); if (audio.musicOn && !audio.running) audio.start(); $('#music').setAttribute('aria-pressed', audio.musicOn); });
$('#effects').addEventListener('click', async () => { await audio.unlock(); audio.effectsOn = !audio.effectsOn; $('#effects').setAttribute('aria-pressed', audio.effectsOn); if (audio.effectsOn) audio.play('stone'); });
window.addEventListener('pagehide', () => { cancelAI(); audio.destroy(); });
window.addEventListener('pageshow', event => { if (event.persisted) { audio = new GoAudio(); $('#music').setAttribute('aria-pressed', true); $('#effects').setAttribute('aria-pressed', true); newGame(); } });

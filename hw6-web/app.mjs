import { X, O, result } from './engine.mjs';
import { GameController } from './controller.mjs';

const boardElement = document.querySelector('#board');
const cellButtons = Array.from({ length: 9 }, (_, index) => {
  const cell = document.createElement('button'); cell.type = 'button'; cell.className = 'cell empty';
  cell.dataset.cell = index; cell.setAttribute('aria-label', `第 ${Math.floor(index / 3) + 1} 列，第 ${index % 3 + 1} 欄，空格`);
  boardElement.append(cell); return cell;
});
const statusElement = document.querySelector('#status'), detailElement = document.querySelector('#detail');
const secondsElement = document.querySelector('#seconds'), barElement = document.querySelector('#time-bar');
const clockElement = document.querySelector('.clock'), trackElement = document.querySelector('.track');
const restartElement = document.querySelector('#restart');
let frame = null;
const xSvg = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="m17 17 46 46m0-46L17 63"/></svg>';
const oSvg = '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="27"/></svg>';
const controller = new GameController({ onChange: render });

function render(state) {
  if (frame !== null) cancelAnimationFrame(frame); frame = null;
  cellButtons.forEach((cell, index) => {
    const side = state.board[index];
    const svg = side === X ? xSvg : side === O ? oSvg : '';
    if (cell.innerHTML !== svg) cell.innerHTML = svg;
    cell.dataset.side = side === X ? 'x' : side === O ? 'o' : '';
    cell.classList.toggle('empty', side === 0);
    cell.classList.toggle('last', index === state.lastMove);
    cell.classList.toggle('winning', state.line.includes(index));
    cell.disabled = state.phase !== 'human' || side !== 0;
    cell.setAttribute('aria-label', `第 ${Math.floor(index / 3) + 1} 列，第 ${index % 3 + 1} 欄，${side === X ? 'X' : side === O ? 'O' : '空格'}`);
  });
  const messages = {
    idle: ['準備好後開始', '先連成一線者獲勝'],
    human: ['輪到你', '選擇一個空格，放下 X'],
    computer: ['電腦思考中…', state.timedOut ? '你已超時，換電腦落子' : '電腦正在選擇落點'],
    won: [state.winner === O ? '電腦獲勝' : '你獲勝', '再來挑戰一局'],
    draw: ['平手', '防守得很好，再來一局吧']
  };
  [statusElement.textContent, detailElement.textContent] = messages[state.phase];
  restartElement.firstChild.textContent = state.phase === 'idle' ? '開始遊戲' : '重新開始';
  clockElement.classList.toggle('inactive', state.phase !== 'human'); clockElement.classList.remove('urgent');
  if (state.phase === 'human') paintClock();
  else {
    secondsElement.textContent = state.phase === 'idle' ? '3.0' : '—';
    barElement.style.transform = `scaleX(${state.phase === 'idle' ? 1 : 0})`;
    trackElement.setAttribute('aria-valuenow', state.phase === 'idle' ? 3 : 0);
  }
}
function paintClock() {
  if (controller.state.phase !== 'human') return;
  if (controller.checkDeadline()) return;
  const left = Math.max(0, (controller.state.deadline - performance.now()) / 1000);
  secondsElement.textContent = left.toFixed(1); barElement.style.transform = `scaleX(${left / 3})`;
  trackElement.setAttribute('aria-valuenow', left.toFixed(1)); clockElement.classList.toggle('urgent', left <= 1);
  frame = requestAnimationFrame(paintClock);
}
boardElement.addEventListener('click', event => {
  const cell = event.target.closest('button[data-cell]'); if (cell) controller.humanMove(Number(cell.dataset.cell));
});
boardElement.addEventListener('keydown', event => {
  const current = cellButtons.indexOf(document.activeElement); if (current < 0) return;
  const delta = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[event.key];
  if (delta === undefined) return; event.preventDefault();
  for (let n = 1; n < 10; n++) {
    const index = (current + delta * n % 9 + 9) % 9;
    if (!cellButtons[index].disabled) { cellButtons[index].focus(); break; }
  }
});
restartElement.addEventListener('click', () => controller.start());
document.addEventListener('visibilitychange', () => { if (!document.hidden) controller.checkDeadline(); });
window.addEventListener('pagehide', () => { controller.destroy(); if (frame !== null) cancelAnimationFrame(frame); });
window.addEventListener('pageshow', event => { if (event.persisted) controller.start(); });
render(controller.state);

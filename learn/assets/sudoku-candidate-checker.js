import { getSudokuCandidates, validateSudoku } from '/play/modules/numbers.js';
import { getSudokuCoach, applySudokuCoachAction } from '/play/modules/sudoku-coach.js?v=20261222-app-coach';

const form = document.querySelector('[data-candidate-form]');
const input = form.querySelector('textarea');
const editorWrap = form.querySelector('[data-candidate-editor]');
const status = document.querySelector('[data-candidate-status]');
const output = document.querySelector('[data-candidate-result]');
const table = document.querySelector('[data-candidate-grid]');
const detail = document.querySelector('[data-candidate-detail]');
const hintButton = document.querySelector('[data-candidate-hint]');
const hintStatus = document.querySelector('[data-candidate-hint-status]');
const shareButton = document.querySelector('[data-candidate-share]');
const shareField = document.querySelector('[data-candidate-share-url]');
const shareStatus = document.querySelector('[data-candidate-share-status]');
const words = JSON.parse(document.querySelector('[data-candidate-words]').textContent);
const locale = ['en', 'zh-Hant', 'zh-Hans', 'ja', 'ko'].includes(document.documentElement.lang)
 ? document.documentElement.lang
 : 'en';

const sampleNine = '163254089\n050009460\n009700352\n731008905\n006120870\n528973146\n010090200\n970830514\n080412607';
const sampleSix = '134062\n625031\n403010\n051643\n006320\n342100';
const sampleCoach = '000893001\n500467308\n038251060\n000608905\n040579203\n050002607\n002085030\n084006002\n375024806';

const uiLabels = {
 en: { clear: 'Clear', erase: 'Erase', apply: 'Apply this step & continue', applied: 'Applied. Click “Explain my next logical step” for the next move.' },
 'zh-Hant': { clear: '清空棋盤', erase: '清除此格', apply: '套用呢一步並繼續', applied: '已套用！可以再撳「由教練講解下一步」。' },
 'zh-Hans': { clear: '清空棋盘', erase: '清除此格', apply: '应用这一步并继续', applied: '已应用！可再次点击「请教练讲解下一步」。' },
 ja: { clear: 'クリア', erase: '消す', apply: 'この手を適用して次へ', applied: '適用しました。続けて次の一手を解説できます。' },
 ko: { clear: '지우기', erase: '칸 비우기', apply: '이 단계 적용 후 계속', applied: '적용되었습니다. 다음 수 해설을 다시 눌러 보세요.' },
}[locale] || { clear: 'Clear', erase: 'Erase', apply: 'Apply this step & continue', applied: 'Applied.' };

let selected = null;
let shareGrid = '';
let hintBoard = null;
let hintNotes = null;
let lastCoach = null;
let editorSize = 9;
let editorBoard = Array.from({ length: 9 }, () => Array(9).fill(0));
let editorSelected = 0;

function coordinate(row, col) {
 return String.fromCharCode(65 + row) + (col + 1);
}

function parseBoard(text) {
 const symbols = text.normalize('NFKC').replace(/[\s,|]/g, '');
 if (!/^[0-9.]+$/.test(symbols)) throw new Error(words.invalid);
 const size = symbols.length === 36 ? 6 : symbols.length === 81 ? 9 : 0;
 if (!size) throw new Error(words.length);
 const entries = [...symbols].map(value => value === '.' ? 0 : Number(value));
 if (entries.some(value => value > size)) throw new Error(words.range);
 return Array.from({ length: size }, (_, row) => entries.slice(row * size, (row + 1) * size));
}

function serializeBoard(board) {
 return board.map(row => row.join('')).join('\n');
}

function textCell(tag, text, scope) {
 const cell = document.createElement(tag);
 cell.textContent = text;
 if (scope) cell.scope = scope;
 return cell;
}

function clearCoachHighlights() {
 for (const el of table.querySelectorAll('.candidate-coach-pattern, .candidate-coach-target')) {
  el.classList.remove('candidate-coach-pattern', 'candidate-coach-target');
 }
}

function renderEditor() {
 if (!editorWrap) return;
 const boxHeight = editorSize === 6 ? 2 : 3;
 const grid = editorWrap.querySelector('[data-candidate-editor-grid]');
 const pad = editorWrap.querySelector('[data-candidate-pad]');
 for (const btn of editorWrap.querySelectorAll('[data-editor-size]')) {
  btn.setAttribute('aria-pressed', String(Number(btn.dataset.editorSize) === editorSize));
 }
 if (grid) {
  grid.style.setProperty('--editor-n', String(editorSize));
  grid.dataset.size = String(editorSize);
  const cells = [];
  for (let r = 0; r < editorSize; r++) {
   for (let c = 0; c < editorSize; c++) {
    const idx = r * editorSize + c;
    const val = editorBoard[r]?.[c] || 0;
    const classes = ['candidate-editor-cell'];
    if (c + 1 < editorSize && (c + 1) % 3 === 0) classes.push('editor-box-right');
    if (r + 1 < editorSize && (r + 1) % boxHeight === 0) classes.push('editor-box-bottom');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = classes.join(' ');
    btn.dataset.editorIndex = String(idx);
    btn.setAttribute('aria-label', `${coordinate(r, c)}: ${val || words.none}`);
    btn.setAttribute('aria-selected', String(idx === editorSelected));
    btn.textContent = val ? String(val) : '';
    cells.push(btn);
   }
  }
  grid.replaceChildren(...cells);
 }
 if (pad) {
  const buttons = [];
  for (let d = 1; d <= editorSize; d++) {
   const btn = document.createElement('button');
   btn.type = 'button';
   btn.className = 'button light';
   btn.dataset.padDigit = String(d);
   btn.textContent = String(d);
   buttons.push(btn);
  }
  const eraseBtn = document.createElement('button');
  eraseBtn.type = 'button';
  eraseBtn.className = 'button light candidate-pad-erase';
  eraseBtn.dataset.padDigit = '0';
  eraseBtn.textContent = uiLabels.erase;
  buttons.push(eraseBtn);
  pad.replaceChildren(...buttons);
 }
}

function setEditorSize(size, clear = true) {
 editorSize = size === 6 ? 6 : 9;
 editorSelected = 0;
 if (clear) {
  editorBoard = Array.from({ length: editorSize }, () => Array(editorSize).fill(0));
  input.value = serializeBoard(editorBoard);
  reset();
 }
 renderEditor();
}

function setEditorValue(value) {
 const r = Math.floor(editorSelected / editorSize);
 const c = editorSelected % editorSize;
 if (value > editorSize || !editorBoard[r]) return;
 editorBoard[r][c] = value;
 input.value = serializeBoard(editorBoard);
 input.removeAttribute('aria-invalid');
 if (value > 0 && editorSelected < editorSize * editorSize - 1) {
  editorSelected++;
 }
 renderEditor();
 analyze(false);
}

function syncEditorFromBoard(board) {
 editorSize = board.length === 6 ? 6 : 9;
 editorBoard = board.map(row => [...row]);
 if (editorSelected >= editorSize * editorSize) editorSelected = 0;
 renderEditor();
}

function describe(board, row, col, candidates) {
 const blockHeight = board.length === 6 ? 2 : 3;
 const top = Math.floor(row / blockHeight) * blockHeight;
 const left = Math.floor(col / 3) * 3;
 const block = board.slice(top, top + blockHeight).flatMap(line => line.slice(left, left + 3));
 const present = values => [...new Set(values.filter(Boolean))].sort((a, b) => a - b).join(', ') || words.none;
 detail.textContent = [
  coordinate(row, col) + ' · ' + words.candidates + ' ' + (candidates.join(', ') || words.none),
  words.row + ' ' + present(board[row]),
  words.column + ' ' + present(board.map(line => line[col])),
  words.box + ' ' + present(block),
 ].join('  |  ');
}

function select(button, board, row, col, candidates) {
 selected?.setAttribute('aria-pressed', 'false');
 button.setAttribute('aria-pressed', 'true');
 selected = button;
 describe(board, row, col, candidates);
}

function noteButton(board, row, col, candidates) {
 const button = document.createElement('button');
 button.type = 'button';
 button.className = 'candidate-notes';
 button.dataset.candidateCell = coordinate(row, col);
 button.setAttribute('aria-label', coordinate(row, col) + ' ' + words.candidates + ' ' + (candidates.join(', ') || words.none));
 button.setAttribute('aria-pressed', 'false');
 if (!candidates.length) {
  button.classList.add('candidate-zero');
  button.textContent = '!';
 } else {
  for (let value = 1; value <= board.length; value++) {
   const mark = document.createElement('span');
   mark.textContent = candidates.includes(value) ? value : '';
   mark.setAttribute('aria-hidden', 'true');
   button.append(mark);
  }
 }
 button.addEventListener('click', () => select(button, board, row, col, candidates));
 return button;
}

function render(board, preservedNotes = null) {
 const size = board.length;
 const result = validateSudoku(board);
 const problemCells = new Set(result.cells);
 const notesGrid = Array.from({ length: size * size }, () => []);
 const head = table.createTHead();
 const headings = head.insertRow();
 headings.append(textCell('td', ''));
 for (let col = 0; col < size; col++) headings.append(textCell('th', col + 1, 'col'));
 const body = table.createTBody();
 let blocked = 0;
 board.forEach((row, y) => {
  const line = body.insertRow();
  line.append(textCell('th', String.fromCharCode(65 + y), 'row'));
  row.forEach((value, x) => {
   const cell = line.insertCell();
   if (y + 1 < size && (y + 1) % (size === 6 ? 2 : 3) === 0) cell.classList.add('candidate-box-bottom');
   if (x + 1 < size && (x + 1) % 3 === 0) cell.classList.add('candidate-box-right');
   if (value || !result.valid) {
    cell.textContent = value || '·';
    if (problemCells.has(y * size + x)) {
     cell.classList.add('candidate-conflict');
     cell.setAttribute('aria-label', coordinate(y, x) + ' ' + value + ' · ' + words.conflictCell);
    }
    return;
   }
   const raw = getSudokuCandidates(board, y, x);
   const saved = preservedNotes?.[y * size + x];
   const candidates = Array.isArray(saved) && saved.length ? raw.filter(v => saved.includes(v)) : raw;
   notesGrid[y * size + x] = candidates;
   if (!candidates.length) blocked++;
   cell.append(noteButton(board, y, x, candidates));
  });
 });
 if (!result.valid) {
  const locations = result.cells.map(index => coordinate(Math.floor(index / size), index % size));
  status.textContent = words.conflicts + ' ' + locations.join(', ');
 } else if (result.complete) status.textContent = words.complete;
 else if (blocked) status.textContent = words.blocked;
 else status.textContent = words.ready;
 if (result.valid && !result.complete) detail.textContent = words.tap;
 shareGrid = result.valid ? board.flat().join('') : '';
 shareButton.disabled = !shareGrid;
 hintBoard = result.valid && !result.complete && !blocked ? board : null;
 hintNotes = hintBoard ? notesGrid : null;
 lastCoach = null;
 if (hintButton) hintButton.disabled = !hintBoard;
 output.hidden = false;
}

function reset() {
 table.replaceChildren();
 detail.textContent = '';
 hintBoard = null;
 hintNotes = null;
 lastCoach = null;
 if (hintButton) hintButton.disabled = true;
 if (hintStatus) {
  hintStatus.hidden = true;
  hintStatus.replaceChildren();
 }
 status.textContent = '';
 output.hidden = true;
 selected = null;
 shareGrid = '';
 shareButton.disabled = true;
 shareField.value = '';
 shareField.hidden = true;
 shareStatus.textContent = '';
 shareStatus.hidden = true;
}

function analyze(focusOnError = true, preservedNotes = null) {
 reset();
 let board;
 try {
  board = parseBoard(input.value);
 } catch (error) {
  status.textContent = error.message;
  input.setAttribute('aria-invalid', 'true');
  if (focusOnError) input.focus();
  return;
 }
 input.removeAttribute('aria-invalid');
 syncEditorFromBoard(board);
 render(board, preservedNotes);
}

hintButton?.addEventListener('click', () => {
 if (!hintBoard || !hintNotes || !hintStatus) return;
 clearCoachHighlights();
 const coach = getSudokuCoach(hintBoard, { notes: hintNotes, locale });
 lastCoach = coach;
 hintStatus.hidden = false;
 hintStatus.replaceChildren();
 if (coach?.status === 'hint') {
  const card = document.createElement('div');
  card.className = 'candidate-coach-card';
  const heading = document.createElement('strong');
  heading.textContent = coach.title;
  card.append(heading);
  for (const step of coach.steps || []) {
   const p = document.createElement('p');
   p.textContent = `${step.title}: ${step.text}`;
   card.append(p);
  }
  if (coach.action) {
   const applyBtn = document.createElement('button');
   applyBtn.type = 'button';
   applyBtn.className = 'button light candidate-coach-apply';
   applyBtn.textContent = uiLabels.apply;
   applyBtn.addEventListener('click', () => {
    const applied = applySudokuCoachAction(hintBoard, hintNotes, lastCoach);
    if (!applied.applied) return;
    input.value = serializeBoard(applied.board);
    analyze(false, applied.notes);
    if (hintStatus) {
     hintStatus.hidden = false;
     hintStatus.textContent = uiLabels.applied;
    }
   });
   card.append(applyBtn);
  }
  hintStatus.append(card);
  for (const c of coach.highlights?.pattern || []) {
   table.querySelector(`[data-candidate-cell="${coordinate(c.row, c.col)}"]`)?.classList.add('candidate-coach-pattern');
  }
  for (const c of coach.highlights?.targets || []) {
   table.querySelector(`[data-candidate-cell="${coordinate(c.row, c.col)}"]`)?.classList.add('candidate-coach-target');
  }
  const focusCell = coach.highlights?.targets?.[0] || coach.highlights?.pattern?.[0];
  if (focusCell) {
   table.querySelector(`[data-candidate-cell="${coordinate(focusCell.row, focusCell.col)}"]`)?.click();
  }
  return;
 }
 hintStatus.textContent = coach?.steps?.[1]?.text || words.hint?.none || '';
});

shareButton.addEventListener('click', async () => {
 if (!shareGrid) return;
 const grid = shareGrid;
 const url = new URL(location.pathname, location.origin);
 url.hash = 'grid=' + grid;
 shareField.value = url.href;
 let copied = false;
 try {
  await navigator.clipboard.writeText(url.href);
  copied = true;
 } catch {
  // Manual copying remains available when clipboard access is denied.
 }
 if (grid !== shareGrid || shareField.value !== url.href) return;
 shareField.hidden = copied;
 shareStatus.hidden = false;
 shareStatus.textContent = copied ? words.shareCopied : words.shareFallback;
 if (!copied) {
  shareField.focus();
  shareField.select();
 }
});

if (editorWrap) {
 editorWrap.innerHTML = `
  <div class="candidate-editor-bar">
   <div class="candidate-size-toggle" role="group" aria-label="Grid size">
    <button type="button" class="button light" data-editor-size="9" aria-pressed="true">9×9</button>
    <button type="button" class="button light" data-editor-size="6" aria-pressed="false">6×6</button>
   </div>
   <button type="button" class="button light" data-editor-clear>${uiLabels.clear}</button>
  </div>
  <div class="candidate-editor-grid" data-candidate-editor-grid data-size="9" role="grid" aria-label="Interactive Sudoku input"></div>
  <div class="candidate-pad" data-candidate-pad></div>
 `;
 editorWrap.addEventListener('click', event => {
  const sizeBtn = event.target.closest('[data-editor-size]');
  if (sizeBtn) { setEditorSize(Number(sizeBtn.dataset.editorSize), true); return; }
  if (event.target.closest('[data-editor-clear]')) { setEditorSize(editorSize, true); return; }
  const cellBtn = event.target.closest('[data-editor-index]');
  if (cellBtn) {
   editorSelected = Number(cellBtn.dataset.editorIndex);
   renderEditor();
   editorWrap.querySelector(`[data-editor-index="${editorSelected}"]`)?.focus();
   return;
  }
  const padBtn = event.target.closest('[data-pad-digit]');
  if (padBtn) setEditorValue(Number(padBtn.dataset.padDigit));
 });
 editorWrap.addEventListener('keydown', event => {
  if (!event.target.closest('[data-editor-index]')) return;
  const r = Math.floor(editorSelected / editorSize);
  const c = editorSelected % editorSize;
  const moves = {
   ArrowLeft: r * editorSize + Math.max(0, c - 1),
   ArrowRight: r * editorSize + Math.min(editorSize - 1, c + 1),
   ArrowUp: Math.max(0, r - 1) * editorSize + c,
   ArrowDown: Math.min(editorSize - 1, r + 1) * editorSize + c,
  };
  if (moves[event.key] !== undefined) {
   event.preventDefault();
   editorSelected = moves[event.key];
   renderEditor();
   editorWrap.querySelector(`[data-editor-index="${editorSelected}"]`)?.focus();
   return;
  }
  if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
   event.preventDefault();
   setEditorValue(0);
   return;
  }
  if (/^[1-9]$/.test(event.key) && Number(event.key) <= editorSize) {
   event.preventDefault();
   setEditorValue(Number(event.key));
  }
 });
 renderEditor();
}

form.addEventListener('submit', event => {
 event.preventDefault();
 analyze();
});
input.addEventListener('input', () => {
 input.removeAttribute('aria-invalid');
 try {
  const parsed = parseBoard(input.value);
  syncEditorFromBoard(parsed);
  render(parsed);
 } catch {
  reset();
 }
});

function showSample(board) {
 input.value = board;
 analyze(false);
}

for (const button of form.querySelectorAll('[data-candidate-sample]')) {
 button.addEventListener('click', () => {
  const mode = button.dataset.candidateSample;
  if (mode === '6x6') showSample(sampleSix);
  else if (mode === 'coach') showSample(sampleCoach);
  else showSample(sampleNine);
 });
}

form.querySelector('fieldset').disabled = false;
const requestedSamples = new URLSearchParams(location.search).getAll('sample');
const sharedCells = /^#grid=([0-6]{36}|[0-9]{81})$/.exec(location.hash)?.[1];
if (sharedCells) {
 const size = sharedCells.length === 36 ? 6 : 9;
 const rows = Array.from({ length: size }, (_, row) => sharedCells.slice(row * size, (row + 1) * size));
 showSample(rows.join('\n'));
} else if (requestedSamples.length === 1 && requestedSamples[0] === '6x6') showSample(sampleSix);
else if (requestedSamples.length === 1 && requestedSamples[0] === 'coach') showSample(sampleCoach);

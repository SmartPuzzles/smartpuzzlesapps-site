import { getSudokuCandidates, validateSudoku } from '/play/modules/numbers.js';
import { getSudokuCoach } from '/play/modules/sudoku-coach.js?v=20261105-reason';

const form = document.querySelector('[data-candidate-form]');
const input = form.querySelector('textarea');
const status = document.querySelector('[data-candidate-status]');
const output = document.querySelector('[data-candidate-result]');
const table = document.querySelector('[data-candidate-grid]');
const detail = document.querySelector('[data-candidate-detail]');
const hintButton = document.querySelector('[data-candidate-hint]');
const hintStatus = document.querySelector('[data-candidate-hint-status]');
let hintBoard = null;
let hintNotes = null;
const shareButton = document.querySelector('[data-candidate-share]');
const shareField = document.querySelector('[data-candidate-share-url]');
const shareStatus = document.querySelector('[data-candidate-share-status]');
const words = JSON.parse(document.querySelector('[data-candidate-words]').textContent);
const locale = ['en', 'zh-Hant', 'zh-Hans', 'ja', 'ko'].includes(document.documentElement.lang)
 ? document.documentElement.lang
 : 'en';
const sampleNine = '163254089\n050009460\n009700352\n731008905\n006120870\n528973146\n010090200\n970830514\n080412607';
const sampleSix = '134062\n625031\n403010\n051643\n006320\n342100';

let selected = null;
let shareGrid = '';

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

function render(board) {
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
   const candidates = getSudokuCandidates(board, y, x);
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
 if (hintButton) hintButton.disabled = !hintBoard;
 output.hidden = false;
}

function reset() {
 table.replaceChildren();
 detail.textContent = '';
 hintBoard = null;
 hintNotes = null;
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

function analyze() {
 reset();
 let board;
 try {
  board = parseBoard(input.value);
 } catch (error) {
  status.textContent = error.message;
  input.setAttribute('aria-invalid', 'true');
  input.focus();
  return;
 }
 input.removeAttribute('aria-invalid');
 render(board);
}

hintButton?.addEventListener('click', () => {
 if (!hintBoard || !hintNotes || !hintStatus) return;
 clearCoachHighlights();
 const coach = getSudokuCoach(hintBoard, { notes: hintNotes, locale });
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

form.addEventListener('submit', event => {
 event.preventDefault();
 analyze();
});
input.addEventListener('input', () => {
 input.removeAttribute('aria-invalid');
 reset();
});
function showSample(board) {
 input.value = board;
 analyze();
}

for (const button of form.querySelectorAll('[data-candidate-sample]')) {
 button.addEventListener('click', () => {
  showSample(button.dataset.candidateSample === '6x6' ? sampleSix : sampleNine);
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

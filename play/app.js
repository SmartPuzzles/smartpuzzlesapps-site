const root = document.getElementById('game-root');
const game = document.body.dataset.game;
const locale = document.body.dataset.locale || 'en';

const sudokuLanguage = game === 'sudoku' ? document.querySelector('[data-sudoku-language]') : null;
const sudokuFooterLinks = sudokuLanguage ? document.querySelectorAll('[data-sudoku-footer-languages] a') : [];
const entryQuery = new URLSearchParams(location.search);
const qa = entryQuery.getAll('qa').includes('1');

function updateSudokuLanguageLinks(query) {
 if (!sudokuLanguage) return;
 const params = new URLSearchParams(query);
 if (qa) params.set('qa', '1');
 const suffix = params.size ? `?${params}` : '';
 for (const option of sudokuLanguage.options) {
  option.value = option.value.split('?')[0] + suffix;
 }
 for (const link of sudokuFooterLinks) {
  link.setAttribute('href', link.getAttribute('href').split('?')[0] + suffix);
 }
}

if (sudokuLanguage) {
 const entryPuzzle = [...entryQuery].filter(([name]) => ['puzzle', 'daily', 'daily9'].includes(name));
 updateSudokuLanguageLinks(entryPuzzle);
}
const loaders = {
 sudoku: () => import('./modules/sudoku-game.js?v=20261222-app-coach').then(m => m.mountSudoku),
 binairo: () => import('./modules/numbers.js').then(m => m.mountBinairo),
 crownfall: () => import('./modules/regions.js').then(m => m.mountCrownfall),
 shikaku: () => import('./modules/regions.js').then(m => m.mountShikaku),
 zigline: () => import('./modules/paths.js').then(m => m.mountZigline),
 wordvine: () => import('./modules/paths.js').then(m => m.mountWordvine),
};
const failures = {
 en: 'The game could not load. Reload this page to try again.',
 'zh-Hant': '暫時載入唔到遊戲，請重新載入再試。',
 'zh-Hans': '暂时无法加载游戏，请重新加载再试。',
 ja: 'ゲームを読み込めませんでした。ページを再読み込みしてください。',
 ko: '게임을 불러오지 못했습니다. 페이지를 새로고침해 주세요.',
};
let instance;
async function start() {
 try {
  const mount = await loaders[game]?.();
  if (!mount || !root) throw new Error('Unknown game');
  instance = mount(root, {locale, defaultSize: document.body.dataset.defaultSize || '', defaultDifficulty: document.body.dataset.defaultDifficulty || '', defaultDaily: document.body.dataset.defaultDaily || '', onPuzzleChange(sharedUrl, updateAddress) {
   const puzzleParams = sharedUrl ? new URL(sharedUrl).searchParams : undefined;
   if (puzzleParams && updateAddress) {
    const current = new URL(location.href);
    for (const name of ['puzzle', 'daily', 'daily9']) current.searchParams.delete(name);
    for (const [name, value] of puzzleParams) current.searchParams.set(name, value);
    history.replaceState(history.state, '', current);
   }
   updateSudokuLanguageLinks(puzzleParams);
  }, onComplete() {
   const completed = document.getElementById('completion');
   if (completed) completed.hidden = false;
  }});
  if (instance?.ready) await instance.ready;
  root.dataset.ready = 'true';
 } catch {
  if (!root) return;
  root.replaceChildren();
  const message = document.createElement('p');
  message.className = 'game-message';
  message.textContent = failures[locale] || failures.en;
  const retry = document.createElement('button');
  retry.className = 'button'; retry.type = 'button';
  retry.textContent = ({'zh-Hant':'重新載入','zh-Hans':'重新加载',ja:'再読み込み',ko:'새로고침'})[locale] || 'Reload';
  retry.addEventListener('click', () => location.reload(), {once:true});
  root.append(message,retry);
 }
}
start();
const webSudokuMeasurementId = 'G-X8L7LTEQWG';
let statsControl;
let pageClosed = false;

async function startSudokuStatistics() {
 const template = document.querySelector('[data-sudoku-analytics-template]');
 if (!root || !template) return;
 try {
  const {mountSudokuAnalyticsControls} = await import('./modules/sudoku-analytics.js?v=20261204-ga4');
  if (pageClosed) return;
  const controls = template.content.firstElementChild.cloneNode(true);
  statsControl = mountSudokuAnalyticsControls({measurementId:webSudokuMeasurementId,gameRoot:root,controls});
  if (statsControl) template.replaceWith(controls);
 } catch {
  // Visitor statistics are optional; the game remains playable.
 }
}
if (game === 'sudoku' && webSudokuMeasurementId) void startSudokuStatistics();
window.addEventListener('pagehide', event => {
 if (!event.persisted) {
  pageClosed = true;
  statsControl?.dispose();
  instance?.destroy?.();
 }
});

const root = document.querySelector('[data-printable-generator]');
const pack = document.querySelector('.pack');

if (root && pack) {
  const locale = document.documentElement.lang || 'en';
  const playBase = root.dataset.playBase || '/play/sudoku/';
  const select = root.querySelector('[data-gen-level]');
  const refreshBtn = root.querySelector('[data-gen-refresh]');
  const answersBtn = root.querySelector('[data-gen-answers]');
  const printBtn = root.querySelector('[data-gen-print]');
  const statusEl = root.querySelector('[data-gen-status]');

  const ROWS = 'ABCDEFGHI';
  const T = {
    en: ['Puzzle', 'Play this exact puzzle', 'Show the answer', 'Answer', 'Showing 4 boards:', 'Answers shown', 'Answers hidden'],
    'zh-Hant': ['第 {n} 題', '喺網頁開返呢題', '睇答案', '答案', '已換成 4 題：', '已顯示全部答案', '已隱藏答案'],
    'zh-Hans': ['第 {n} 题', '在浏览器里解这道题', '查看答案', '答案', '已更换 4 题：', '已显示全部答案', '已隐藏答案'],
    ja: ['第{n}問', 'この問題をブラウザで解く', '解答を見る', '解答', '4問を切り替えました：', 'すべての解答を表示中', '解答を非表示にしました'],
    ko: ['{n}번 문제', '이 문제를 브라우저에서 풀기', '정답 보기', '정답', '새 4문제 생성됨:', '정답을 모두 표시했습니다', '정답을 숨겼습니다']
  }[locale] || ['Puzzle', 'Play this exact puzzle', 'Show the answer', 'Answer', 'Showing 4 boards:', 'Answers shown', 'Answers hidden'];

  let bank = null;
  let offset = 0;
  let showAll = false;

  const titleFor = (n) => (T[0].includes('{n}') ? T[0].replace('{n}', n) : `${T[0]} ${n}`);

  function renderTable(grid, size, label) {
    const table = document.createElement('table');
    table.setAttribute('aria-label', label);
    if (size === 6) table.dataset.size = '6';
    const thead = document.createElement('thead');
    const htr = document.createElement('tr');
    const corner = document.createElement('td');
    corner.setAttribute('aria-hidden', 'true');
    htr.appendChild(corner);
    for (let c = 1; c <= size; c++) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = String(c);
      htr.appendChild(th);
    }
    thead.appendChild(htr);
    table.appendChild(thead);
    const tbody = document.createElement('tbody');
    for (let r = 0; r < size; r++) {
      const tr = document.createElement('tr');
      const rth = document.createElement('th');
      rth.scope = 'row';
      rth.textContent = ROWS[r];
      tr.appendChild(rth);
      for (let c = 0; c < size; c++) {
        const td = document.createElement('td');
        const v = grid[r][c];
        if (!v) {
          td.className = 'empty';
          td.textContent = '·';
        } else {
          td.textContent = String(v);
        }
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    return table;
  }

  function renderSheet(list, levelLabel) {
    pack.innerHTML = '';
    list.forEach((item, idx) => {
      const num = idx + 1;
      const art = document.createElement('article');
      const heading = titleFor(num);
      art.setAttribute('aria-labelledby', `gen-p-${num}`);
      const h2 = document.createElement('h2');
      h2.id = `gen-p-${num}`;
      h2.textContent = heading;
      art.appendChild(h2);
      art.appendChild(renderTable(item.puzzle, item.size, heading));
      const a = document.createElement('a');
      a.href = `${playBase}?puzzle=${encodeURIComponent(item.key)}`;
      a.textContent = T[1];
      art.appendChild(a);
      const det = document.createElement('details');
      det.open = showAll;
      const sum = document.createElement('summary');
      sum.textContent = T[2];
      det.appendChild(sum);
      det.appendChild(renderTable(item.solution, item.size, `${heading} · ${T[3]}`));
      art.appendChild(det);
      pack.appendChild(art);
    });
    if (statusEl) statusEl.textContent = `${T[4]} ${levelLabel}`;
  }

  async function loadAndPick(advance = false) {
    if (!bank) {
      const res = await fetch('/play/data/numbers/starter.json');
      const data = await res.json();
      bank = data.sudoku || [];
    }
    const val = select.value;
    if (val === 'default' && !advance) return;
    const [sizeStr, diff] = val === 'default' ? ['9', 'mixed'] : val.split(':');
    const size = Number(sizeStr);
    const pool = bank.filter((p) => p.size === size && (diff === 'mixed' || p.difficulty === diff));
    if (!pool.length) return;
    if (advance) offset = (offset + 4) % pool.length;
    const chosen = [];
    for (let i = 0; i < 4; i++) chosen.push(pool[(offset + i) % pool.length]);
    const label = select.options[select.selectedIndex].textContent;
    renderSheet(chosen, label);
  }

  select?.addEventListener('change', () => {
    offset = 0;
    loadAndPick(false).catch(() => {});
  });
  refreshBtn?.addEventListener('click', () => {
    loadAndPick(true).catch(() => {});
  });
  answersBtn?.addEventListener('click', () => {
    showAll = !showAll;
    for (const det of pack.querySelectorAll('details')) det.open = showAll;
    if (statusEl) statusEl.textContent = showAll ? T[5] : T[6];
  });
  printBtn?.addEventListener('click', () => window.print());
}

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

  // The original pack matches the four puzzles in the downloadable worksheet.
  const original = Array.from(pack.children);
  const loadError = {
    en: 'Couldn’t load that set. The previous puzzles are still here. Please try again.',
    'zh-Hant': '載入唔到新題，之前嗰組仲喺度。請再試一次。',
    'zh-Hans': '新题加载失败，已保留上一组。请重试。',
    ja: '問題を読み込めませんでした。前の問題を表示しています。もう一度お試しください。',
    ko: '문제를 불러오지 못해 이전 문제를 그대로 표시합니다. 다시 시도해 주세요.'
  };
  let bank = null;
  let displayedLevel = 'default';
  let request = 0;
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

  function renderSheet(list) {
    const cards = list.map((item, idx) => {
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
      return art;
    });
    pack.replaceChildren(...cards);
  }

  async function loadAndPick(advance = false) {
    const id = ++request;
    const val = select.value;
    const label = select.options[select.selectedIndex].textContent;
    refreshBtn.disabled = printBtn.disabled = true;
    try {
      let more = true;
      if (val === 'default' && !advance) {
        pack.replaceChildren(...original);
        for (const det of pack.querySelectorAll('details')) det.open = showAll;
      } else {
        if (!bank) {
          const res = await fetch('/play/data/numbers/starter.json');
          if (!res.ok) throw new Error('Worksheet unavailable');
          const data = await res.json();
          if (id !== request) return;
          bank = data.sudoku;
        }
        // Continue after the last visible puzzle in each level, including on wraparound.
        const previous = advance ? Array.from(pack.querySelectorAll('a[href]'),
          a => new URL(a.href).searchParams.get('puzzle')).reverse() : [];
        function take(pool, count) {
          if (pool.length < count) throw new Error('Incomplete worksheet');
          const last = previous.find(key => pool.some(p => p.key === key));
          const start = pool.findIndex(p => p.key === last) + 1;
          return Array.from({length: count}, (_, i) => pool[(start + i) % pool.length]);
        }
        if (val === 'default') {
          const pair = level => take(bank.filter(p => p.size === 9 && p.difficulty === level), 2);
          renderSheet([...pair('easy'), ...pair('medium')]);
        } else {
          const [size, level] = val.split(':');
          const pool = bank.filter(p => p.size === Number(size) && (level === 'mixed' || p.difficulty === level));
          renderSheet(take(pool, 4));
          more = pool.length > 4;
        }
      }
      displayedLevel = val;
      refreshBtn.hidden = !more;
      if (statusEl) statusEl.textContent = `${T[4]} ${label}`;
    } catch {
      if (id !== request) return;
      bank = null;
      select.value = displayedLevel;
      if (statusEl) statusEl.textContent = loadError[locale] || loadError.en;
    } finally {
      if (id === request) refreshBtn.disabled = printBtn.disabled = false;
    }
  }

  select.addEventListener('change', () => loadAndPick());
  refreshBtn.addEventListener('click', () => loadAndPick(true));
  if (select.value !== 'default') loadAndPick();
  answersBtn?.addEventListener('click', () => {
    showAll = !showAll;
    for (const det of pack.querySelectorAll('details')) det.open = showAll;
    if (statusEl) statusEl.textContent = showAll ? T[5] : T[6];
  });
  printBtn?.addEventListener('click', () => window.print());
}

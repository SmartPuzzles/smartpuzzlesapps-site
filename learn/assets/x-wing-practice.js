for (const board of document.querySelectorAll('[data-xwing-board]')) {
  const checks = [...board.querySelectorAll('input[type="checkbox"]')];
  const answer = new Set(board.dataset.answer.split(' '));
  const result = board.querySelector('[data-xwing-result]');

  board.querySelector('[data-xwing-check]').addEventListener('click', () => {
    const picked = checks.filter(cell => cell.checked);
    if (picked.length !== answer.size) {
      result.textContent = board.dataset.count;
      return;
    }
    result.textContent = picked.every(cell => answer.has(cell.value))
      ? board.dataset.right : board.dataset.wrong;
  });

  board.querySelector('[data-xwing-clear]').addEventListener('click', () => {
    for (const cell of checks) cell.checked = false;
    result.textContent = '';
    checks[0].focus();
  });

  for (const cell of checks) {
    cell.addEventListener('change', () => { result.textContent = ''; });
  }
  board.hidden = false;
}

for (const controls of document.querySelectorAll('[data-example-share]')) {
  const link = controls.querySelector('[data-reel-play]');
  const trigger = controls.querySelector('[data-share-trigger]');
  const feedback = controls.querySelector('[data-share-feedback]');

  trigger.addEventListener('click', async () => {
    const url = link.href;
    feedback.textContent = '';

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: document.title, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      feedback.textContent = controls.dataset.copied;
    } catch {
      feedback.textContent = controls.dataset.copyHelp;
      link.focus();
    }
  });

  trigger.hidden = false;
}

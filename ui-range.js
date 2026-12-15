function syncUiRange(range) {
  const min = range.min === '' ? 0 : Number(range.min);
  const max = range.max === '' ? 100 : Number(range.max);
  const progress = max > min ? (range.valueAsNumber - min) / (max - min) : 0;
  range.style.setProperty('--ui-range-progress', Math.max(0, Math.min(progress, 1)));
  range.setAttribute('data-ui-range-ready', '');
}

for (const range of document.querySelectorAll('input.ui-range[type="range"]')) {
  syncUiRange(range);
  for (const event of ['input', 'change']) range.addEventListener(event, () => syncUiRange(range));
  range.form?.addEventListener('reset', () => requestAnimationFrame(() => syncUiRange(range)));
}

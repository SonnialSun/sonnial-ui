/* Two-line, single-select navigation inside a scrollable date list. */
function mountUiDateJump(strip, body, days, onChange) {
  const inputs = [];
  const sections = days.map(day => day.section);
  let current = 0;
  // The frame reserves space for directional hints without covering the dates.
  const frame = strip;
  frame.classList.add('ui-date-jump-frame');
  strip = document.createElement('div');
  strip.className = 'ui-date-jump';
  strip.setAttribute('role', 'radiogroup');
  strip.setAttribute('aria-label', frame.getAttribute('aria-label') || '选择日期');
  frame.removeAttribute('aria-label');

  function overflowHint(direction) {
    const hint = document.createElement('span');
    hint.className = 'ui-date-overflow-hint';
    hint.dataset.direction = direction;
    hint.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','ui-icon');
    const use = document.createElementNS('http://www.w3.org/2000/svg','use');
    use.setAttribute('href','icons.svg?v=map-icons-1#chevron-'+direction);
    svg.append(use);
    hint.append(svg);
    return hint;
  }
  const left = overflowHint('left');
  const right = overflowHint('right');
  frame.append(left, strip, right);

  function updateHints() {
    // Measure the natural content width, which is independent of hint slots.
    const style = getComputedStyle(strip);
    const gap = parseFloat(style.columnGap);
    const width = [...strip.children].reduce((sum, child) => sum + child.getBoundingClientRect().width, 0)
      + Math.max(0, strip.children.length - 1) * gap
      + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const frameStyle = getComputedStyle(frame);
    const available = frame.clientWidth - parseFloat(frameStyle.paddingLeft) - parseFloat(frameStyle.paddingRight);
    const overflowing = width > available + 1;
    frame.toggleAttribute('data-overflow', overflowing);
    const showLeft = overflowing && strip.scrollLeft > 1;
    if (showLeft !== left.hasAttribute('data-visible')) {
      const before = strip.getBoundingClientRect().left;
      const scroll = strip.scrollLeft;
      left.toggleAttribute('data-visible', showLeft);
      // Keep the visible dates in place when the left hint first takes space.
      if (showLeft) strip.scrollLeft = scroll + strip.getBoundingClientRect().left - before;
    }
    const max = strip.scrollWidth - strip.clientWidth;
    right.toggleAttribute('data-visible', overflowing && max > 1 && strip.scrollLeft < max - 1);
  }
  const weekday = new Intl.DateTimeFormat('en', {weekday:'short',timeZone:'UTC'});


  function reveal(input) {
    const box = input.parentElement.getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(strip).paddingLeft);
    if (box.left < bounds.left + inset) strip.scrollLeft += box.left - bounds.left - inset;
    else if (box.right > bounds.right - inset) strip.scrollLeft += box.right - bounds.right + inset;
  }

  function topInset() {
    return body.getBoundingClientRect().top + body.clientTop + parseFloat(getComputedStyle(body).paddingTop);
  }

  function select(index, {move = true, notify = true} = {}) {
    if (!inputs[index]) return;
    current = index;
    inputs[index].checked = true;
    reveal(inputs[index]);
    updateHints();
    if (move) body.scrollTop += sections[index].getBoundingClientRect().top - topInset();
    if (notify) onChange(days[index].id);
  }

  days.forEach((day, index) => {
    const label = document.createElement('label');
    label.className = 'ui-choice';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = sections[0].id + '-date';
    input.value = day.id;
    input.setAttribute('aria-controls', day.section.id);
    const face = document.createElement('span');
    const date = document.createElement('time');
    date.dateTime = day.date;
    date.textContent = String(Number(day.date.slice(8,10)));
    date.className = 'ui-date-jump-day';
    const weekdayLabel = weekday.format(new Date(day.date + 'T00:00:00Z'));
    input.setAttribute('aria-label', day.date + ' ' + weekdayLabel);
    const note = document.createElement('span');
    note.className = 'ui-choice-caption';
    note.textContent = weekdayLabel;
    face.append(date, note);
    label.append(input, face);
    strip.append(label);
    inputs.push(input);
    input.addEventListener('click', () => select(index));
    input.addEventListener('keydown', event => {
      const last = days.length - 1;
      const target = {Home:0, End:last, ArrowLeft:index-1, ArrowUp:index-1,
        ArrowRight:index+1, ArrowDown:index+1, Enter:index}[event.key];
      if (target === undefined || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      const next = Math.max(0, Math.min(last, target));
      inputs[next].focus({preventScroll:true});
      select(next);
    });
  });

  function syncFromScroll() {
    if (!body.isConnected) return;
    const edge = topInset() + 1;
    const index = Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= edge));
    if (index !== current) select(index, {move:false});
  }

  // Reserve just enough space for a short final day, including any undated tail.
  function sizeTail() {
    if (!body.isConnected) return;
    const last = sections.at(-1);
    const end = body.lastElementChild;
    const style = getComputedStyle(body);
    const height = body.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const used = end.getBoundingClientRect().bottom - last.getBoundingClientRect().top;
    body.style.setProperty('--ui-date-tail', Math.max(0, Math.ceil(height - used)) + 'px');
    updateHints();
  }
  const observer = new ResizeObserver(() => requestAnimationFrame(sizeTail));
  observer.observe(body);
  observer.observe(frame);
  observer.observe(strip);
  strip.addEventListener('scroll', updateHints, {passive:true});
  sizeTail();
  select(0, {move:false, notify:false});
  body.addEventListener('scroll', syncFromScroll, {passive:true});
  return {select, destroy() {
    observer.disconnect();
    body.removeEventListener('scroll', syncFromScroll);
    strip.removeEventListener('scroll', updateHints);
  }};
}

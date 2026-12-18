/* Two-line, single-select navigation inside a scrollable date list. */
function mountUiDateJump(strip, body, days, onChange) {
  const inputs = [];
  const sections = days.map(day => day.section);
  let current = 0;
  strip.classList.add('ui-date-jump');
  strip.setAttribute('role', 'radiogroup');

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
    date.textContent = day.shortLabel;
    const note = document.createElement('span');
    note.className = 'ui-choice-caption';
    note.textContent = [day.dayLabel, day.edgeLabel].filter(Boolean).join(' · ');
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
    reveal(inputs[current]);
  }
  const observer = new ResizeObserver(() => requestAnimationFrame(sizeTail));
  observer.observe(body);
  observer.observe(strip);
  sizeTail();
  select(0, {move:false, notify:false});
  body.addEventListener('scroll', syncFromScroll, {passive:true});
  return {select, destroy() {
    observer.disconnect();
    body.removeEventListener('scroll', syncFromScroll);
  }};
}

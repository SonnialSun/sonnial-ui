for (const group of document.querySelectorAll('.ui-section-jump')) {
  const heading = group.closest('.ui-page-heading');
  const body = heading?.closest('.ui-page-content')?.querySelector(':scope > .ui-page-body');
  if (!body) continue;
  const choices = [...group.querySelectorAll('input[type=radio]')];
  const sections = choices.map(input => document.getElementById(input.value));
  if (!sections.length || sections.some(section => !section || !body.contains(section))) continue;
  const last = sections.at(-1);
  (last.closest('.ui-section') || last).classList.add('ui-section-jump-end');
  const desktop = matchMedia('(min-width: 800px)');

  function syncSection() {
    const scroller = desktop.matches ? body : document.scrollingElement;
    const top = desktop.matches ? body.getBoundingClientRect().top : heading.offsetHeight;
    const atEnd = scroller.scrollTop > 0 && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 1;
    const inset = desktop.matches ? parseFloat(getComputedStyle(body).scrollPaddingBlockStart) :
      parseFloat(getComputedStyle(sections[0]).scrollMarginBlockStart) - top;
    const current = atEnd ? sections.length - 1 :
      sections.findLastIndex(section => section.getBoundingClientRect().top <= top + inset + 1);
    choices[Math.max(0, current)].checked = true;
  }

  function jumpToSection(input) {
    const hash = '#' + encodeURIComponent(input.value);
    if (!desktop.matches && group.closest('[data-return-to-menu]')) {
      history.replaceState(history.state, '', hash);
      document.getElementById(input.value).scrollIntoView({block: 'start'});
    } else if (location.hash !== hash) location.hash = hash;
    else document.getElementById(input.value).scrollIntoView({block: 'start'});
  }
  for (const input of choices) {
    input.setAttribute('aria-controls', input.value);
    input.addEventListener('click', () => jumpToSection(input));
  }
  function updateJumpLayout() {
    if (desktop.matches) body.style.setProperty('--jump-scroll-height', body.clientHeight + 'px');
    body.style.setProperty('--jump-heading-height', heading.offsetHeight + 'px');
    syncSection();
  }
  // Mobile content height depends on the heading. Observe the body only when
  // its height is constrained by the desktop viewport.
  const layoutObserver = new ResizeObserver(() => requestAnimationFrame(updateJumpLayout));
  function observeJumpViewport() {
    if (desktop.matches) layoutObserver.observe(body);
    else layoutObserver.unobserve(body);
    updateJumpLayout();
  }
  layoutObserver.observe(heading);
  desktop.addEventListener('change', observeJumpViewport);
  observeJumpViewport();
  for (const target of [body, window]) {
    target.addEventListener('scroll', syncSection, {passive:true});
  }
  // History can restore the document without moving the desktop's nested scroller.
  window.addEventListener('hashchange', () => {
    if (!desktop.matches) return;
    const target = location.hash
      ? sections.find(section => '#' + encodeURIComponent(section.id) === location.hash)
      : sections[0];
    if (target) {
      target.scrollIntoView({block: 'start'});
      syncSection();
    }
  });
  window.addEventListener('pageshow', syncSection);
}

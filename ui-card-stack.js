for (const stack of document.querySelectorAll('[data-ui-card-stack]')) {
  const vertical = stack.dataset.uiCardStack === 'vertical';
  const axis = vertical ? 'Y' : 'X';
  const crossAxis = vertical ? 'X' : 'Y';
  let gesture = null;
  let suppressClick = false;

  stack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('[data-stack-control]')) return;
    suppressClick = false;
    if (stack.dataset.uiCardStackPointer === 'touch' && event.pointerType !== 'touch') return;
    gesture = {id: event.pointerId, start: event[`client${axis}`], crossStart: event[`client${crossAxis}`], dragging: false};
  });

  stack.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const distance = event[`client${axis}`] - gesture.start;
    const crossDistance = event[`client${crossAxis}`] - gesture.crossStart;
    if (!gesture.dragging && Math.abs(distance) > 10 && Math.abs(distance) > Math.abs(crossDistance)) {
      gesture.dragging = true;
      stack.setPointerCapture(event.pointerId);
    }
    if (gesture.dragging) stack.style.setProperty('--ui-stack-shift', `${Math.max(-56, Math.min(56, distance))}px`);
  });

  function resetGesture() {
    gesture = null;
    stack.style.removeProperty('--ui-stack-shift');
  }

  stack.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const distance = event[`client${axis}`] - gesture.start;
    const crossDistance = event[`client${crossAxis}`] - gesture.crossStart;
    const swipe = Math.abs(distance) > 36 && Math.abs(distance) > Math.abs(crossDistance);
    suppressClick = gesture.dragging || swipe;
    resetGesture();
    if (swipe) stack.dispatchEvent(new CustomEvent('ui-card-swipe', {detail: distance < 0 ? 1 : -1, bubbles: true}));
  });
  stack.addEventListener('pointercancel', resetGesture);
  stack.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

const movingStacks = new WeakSet();

async function animateCardStack(stack, direction, update) {
  const front = stack.querySelector('.ui-card-stack-front');
  if (movingStacks.has(stack)) return;
  if (!front?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }

  const axis = stack.dataset.uiCardStack === 'vertical' ? 'Y' : 'X';
  const shift = amount => `translate${axis}(${amount * direction}px)`;
  movingStacks.add(stack);
  try {
    await front.animate([
      {transform: shift(0), opacity: 1},
      {transform: shift(-30), opacity: 0},
    ], {duration: 105, easing: 'ease-in'}).finished;
    update();
    await front.animate([
      {transform: shift(30), opacity: 0},
      {transform: shift(0), opacity: 1},
    ], {duration: 165, easing: 'ease-out'}).finished;
  } finally {
    movingStacks.delete(stack);
  }
}


const dismissedCards = new WeakMap();

function cancelCardStackDismissal(stack) {
  const current = dismissedCards.get(stack);
  if (!current) return;
  dismissedCards.delete(stack);
  current.outgoing.remove();
  current.exit.cancel();
  current.enter.cancel();
}

// Commit the new card in the initiating event so a listen-first card can request audio immediately.
function dismissCardStack(stack, direction, update) {
  cancelCardStackDismissal(stack);
  const front = stack.querySelector('.ui-card-stack-front');
  if (!front?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }

  const outgoing = front.cloneNode(true);
  outgoing.removeAttribute('id');
  outgoing.removeAttribute('data-playing');
  for (const part of outgoing.querySelectorAll('[id]')) part.removeAttribute('id');
  outgoing.inert = true;
  outgoing.setAttribute('aria-hidden', 'true');
  outgoing.classList.add('ui-card-stack-outgoing');
  stack.append(outgoing);

  const vertical = stack.dataset.uiCardStack === 'vertical';
  const axis = vertical ? 'Y' : 'X';
  const distance = (vertical ? front.offsetHeight : front.offsetWidth) + 96;
  update();

  const exit = outgoing.animate([
    {transform: 'none', opacity: 1},
    {transform: 'translate' + axis + '(' + (-direction * distance) + 'px)', opacity: 0},
  ], {duration: 245, easing: 'ease-out'});
  const enter = front.animate([
    {transform: 'scale(.96)', opacity: .84},
    {transform: 'scale(1)', opacity: 1},
  ], {duration: 220, easing: 'ease-out'});

  const current = {outgoing, exit, enter};
  dismissedCards.set(stack, current);
  Promise.allSettled([exit.finished, enter.finished]).then(() => {
    outgoing.remove();
    if (dismissedCards.get(stack) === current) dismissedCards.delete(stack);
  });
}

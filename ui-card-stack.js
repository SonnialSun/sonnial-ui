for (const stack of document.querySelectorAll('[data-ui-card-stack]')) {
  const vertical = stack.dataset.uiCardStack === 'vertical';
  const axis = vertical ? 'Y' : 'X';
  const crossAxis = vertical ? 'X' : 'Y';
  let gesture = null;
  let suppressClick = false;

  stack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('[data-stack-control]')) return;
    suppressClick = false;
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

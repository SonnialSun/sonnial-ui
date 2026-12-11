for (const stack of document.querySelectorAll('[data-ui-card-stack]')) {
  let gesture = null;
  let suppressClick = false;

  stack.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('[data-stack-control]')) return;
    suppressClick = false;
    gesture = {id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false};
  });

  stack.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
      gesture.horizontal = true;
      stack.setPointerCapture(event.pointerId);
    }
    if (gesture.horizontal) stack.style.setProperty('--ui-stack-shift', `${Math.max(-56, Math.min(56, dx))}px`);
  });

  function resetGesture() {
    gesture = null;
    stack.style.removeProperty('--ui-stack-shift');
  }

  stack.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const swipe = Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy);
    suppressClick = gesture.horizontal || swipe;
    resetGesture();
    if (swipe) stack.dispatchEvent(new CustomEvent('ui-card-swipe', {detail: dx < 0 ? 1 : -1, bubbles: true}));
  });
  stack.addEventListener('pointercancel', resetGesture);
  stack.addEventListener('click', event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);
}

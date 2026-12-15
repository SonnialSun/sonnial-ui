for (const trigger of document.querySelectorAll('[data-ui-dialog]')) {
  const dialog = document.getElementById(trigger.dataset.uiDialog);
  if (!(dialog instanceof HTMLDialogElement)) continue;
  trigger.addEventListener('click', () => {
    if (dialog.open) return;
    dialog.returnValue = '';
    dialog.showModal();
  });
}

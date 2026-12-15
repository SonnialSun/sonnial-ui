function openUiDialog(dialog) {
  if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
  dialog.returnValue = '';
  dialog.showModal();
}

for (const trigger of document.querySelectorAll('[data-ui-dialog]')) {
  trigger.addEventListener('click', () => openUiDialog(document.getElementById(trigger.dataset.uiDialog)));
}

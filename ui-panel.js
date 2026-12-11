for (const toggle of document.querySelectorAll('button.ui-panel-toggle[aria-controls]')) {
  const content = document.getElementById(toggle.getAttribute('aria-controls'));
  if (!content) continue;

  toggle.addEventListener('click', () => {
    content.hidden = !content.hidden;
    toggle.setAttribute('aria-expanded', String(!content.hidden));
  });
}

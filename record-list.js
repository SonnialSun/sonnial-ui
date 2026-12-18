document.querySelector('#archive-query')?.addEventListener('input', event => {
  const query = event.target.value.trim();
  const rows = [...document.querySelectorAll('#archive tbody tr')];
  for (const row of rows) row.hidden = !row.textContent.includes(query);
  const count = rows.filter(row => !row.hidden).length;
  document.querySelector('#archive-count').textContent = `共 ${count} 条记录`;
});

const narrow = matchMedia('(width < 800px)');
const menu = document.querySelector('.ui-menu-items');
const links = [...menu.querySelectorAll('a')];
const heading = document.querySelector('#records-heading');
const home = document.querySelector('#records-home');
const back = heading.querySelector('a');

function renderRecords() {
  const current = links.find(link => link.hash === location.hash) || (narrow.matches ? null : links[0]);
  home.hidden = !!current;
  heading.hidden = !current;
  heading.classList.toggle('ui-page-heading--with-back', narrow.matches);
  document.querySelector('.ui-page-body').hidden = !current;
  menu.parentElement.hidden = narrow.matches && !!current;
  menu.classList.toggle('ui-panel', narrow.matches);
  menu.classList.toggle('ui-page-menu', !narrow.matches);
  for (const link of links) {
    document.querySelector(link.hash).hidden = link !== current;
    if (link === current) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (!current) return;
  heading.querySelector('h1').textContent = current.textContent;
  heading.querySelector('p').textContent = current.hash === '#archive' ? '按名称筛选归档资料。' : '查看各类记录的数量与核对状态。';
}

menu.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  if (narrow.matches) history.pushState({fromRecords:true}, '', link.hash);
  else history.replaceState(history.state, '', link.hash);
  renderRecords();
  heading.querySelector('h1').focus();
});
back.addEventListener('click', event => {
  event.preventDefault();
  if (history.state?.fromRecords) history.back();
  else location.replace(back.href);
});
window.addEventListener('popstate', renderRecords);
narrow.addEventListener('change', renderRecords);
renderRecords();

const catalogLinks = [...document.querySelectorAll('.ui-page-menu a')];

function updateCurrentSection() {
  const currentLink = catalogLinks.find(link => link.hash === location.hash) || catalogLinks[0];
  for (const link of catalogLinks) {
    if (link === currentLink) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

updateCurrentSection();
window.addEventListener('hashchange', updateCurrentSection);

for (const button of document.querySelectorAll('[data-demo]')) {
  button.addEventListener('click', () => {
    document.querySelector('#button-status').textContent = `已触发${button.getAttribute('aria-label') || button.textContent}`;
  });
}

const search = document.querySelector('#records-search');
const records = [...document.querySelectorAll('#records li')];
search.addEventListener('input', () => {
  const query = search.value.trim();
  for (const record of records) {
    record.hidden = !record.textContent.includes(query);
  }
  const count = records.filter(record => !record.hidden).length;
  document.querySelector('#records-status').textContent = count
    ? `共 ${count} 条示例记录`
    : '没有符合筛选条件的记录';
});

const city = document.querySelector('#city');
const orderButtons = [...document.querySelectorAll('[data-order]')];
const destinations = [
  {name: '京都 · 河畔步道', city: '京都', distance: 2, start: 10},
  {name: '京都 · 清晨庭园', city: '京都', distance: 5, start: 8},
  {name: '奈良 · 公园散步', city: '奈良', distance: 3, start: 9},
];

function updateDestinations() {
  const order = orderButtons.find(button => button.getAttribute('aria-pressed') === 'true').dataset.order;
  const key = order === 'near' ? 'distance' : 'start';
  const visible = destinations.filter(item => !city.value || item.city === city.value);
  visible.sort((first, second) => first[key] - second[key]);
  const rows = visible.map(item => {
    const row = document.createElement('li');
    row.className = 'ui-card';
    row.textContent = item.name;
    return row;
  });
  document.querySelector('#destinations').replaceChildren(...rows);
  document.querySelector('#travel-status').textContent = `共 ${rows.length} 个目的地`;
}

city.addEventListener('change', updateDestinations);
for (const button of orderButtons) {
  button.addEventListener('click', () => {
    for (const option of orderButtons) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    updateDestinations();
  });
}
updateDestinations();

for (const option of document.querySelectorAll('[name="script"]')) {
  option.addEventListener('change', () => {
    document.querySelector('#kana-status').textContent = `已选${option.value}`;
  });
}

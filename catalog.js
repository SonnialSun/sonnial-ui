if (location.pathname.endsWith('/timeline.html')) {
  const resolveTripCards = () => {
    if (location.hash === '#trip-event-cards') location.replace('cards.html#trip-event-cards');
  };
  resolveTripCards();
  window.addEventListener('hashchange', resolveTripCards);
}

if (location.pathname.endsWith('/structure.html')) {
  const resolveComponentBookmark = () => {
    if (location.hash === '#menu-items') location.replace('navigation.html#menu-items');
    if (location.hash === '#dialogs') location.replace('dialogs.html#dialogs');
  };
  resolveComponentBookmark();
  window.addEventListener('hashchange', resolveComponentBookmark);
}

function buildCatalog(shell) {
  const directory = location.pathname.endsWith('/menu.html');
  const wide = matchMedia('(min-width: 800px)');
  const groups = [
    ['设计规范', 'M4 15 15 4l5 5L9 20H4v-5Zm8-8 2 2m-5 1 2 2m-5 1 2 2', [
      ['index.html','基础样式'], ['layout.html','布局规范']
    ]],
    ['组件标准', 'M3 4h7v7H3zM14 14h7v7h-7zM14 7a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0ZM3 21l3.5-7 3.5 7Z', [
      ['components.html','按钮与表单'], ['navigation.html','导航'], ['structure.html','面板'],
      ['dialogs.html','对话框'], ['cards.html','卡片'], ['data.html','数据展示'], ['feedback.html','状态与反馈'], ['timeline.html','时间轴']
    ]],
    ['组合示例', 'M2 8 12 3l10 5-10 5ZM2 12l10 5 10-5M2 16l10 5 10-5', [
      ['examples.html','筛选与设置'], ['maps.html','地图']
    ]],
    ['页面模板', 'M3 4h18v16H3zM3 9h18M10 9v11', [
      ['templates.html','页面模板']
    ]]
  ];
  const file = location.pathname.split('/').pop() || 'index.html';
  const groupKey = group => group[2][0][0].split('.')[0];
  const menuURL = group => group === groups[0] ? 'menu.html' : 'menu.html?group=' + groupKey(group);
  const key = new URLSearchParams(location.search).get('group');
  const current = directory
    ? groups.find(group => groupKey(group) === key) || groups[0]
    : groups.find(([, , pages]) => pages.some(([url]) => url === file));
  const [name, , pages] = current;
  const selected = pages.find(([url]) => url === file);
  const single = pages.length === 1;
  if (directory && single) {
    location.replace(pages[0][0]);
    return;
  }
  const primary = shell.querySelector('.catalog-primary');
  for (const group of groups) {
    const [label, path, items] = group;
    const link = document.createElement('a');
    const linkTarget = () => {
      link.href = !wide.matches && items.length > 1 ? menuURL(group)
        : group === current && selected ? selected[0] : items[0][0];
    };
    linkTarget();
    wide.addEventListener('change', linkTarget);
    if (group === current) link.setAttribute('aria-current', 'true');
    link.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    link.setAttribute('aria-label', label);
    link.title = label;
    primary.append(link);
  }
  if (directory) {
    const openDesktop = () => {
      if (wide.matches) location.replace(pages[0][0]);
    };
    openDesktop();
    wide.addEventListener('change', openDesktop);
    const descriptions = [
      '了解视觉样式、页面布局与信息层级。',
      '查看组件的样式、交互和使用规范。',
      '体验筛选、设置和地图的组合交互。'
    ];
    document.title = name + ' · Sonnial UI';
    shell.querySelector('h1').textContent = name;
    shell.querySelector('.ui-page-subtitle').textContent = descriptions[groups.indexOf(current)];
    const menu = shell.querySelector('.ui-menu-items');
    for (const [url, label] of pages) {
      const item = document.createElement('a');
      item.className = 'ui-menu-item';
      item.href = url;
      item.innerHTML = '<span class="ui-menu-item-label"></span><svg class="ui-icon" aria-hidden="true"><use href="icons.svg#chevron-right"/></svg>';
      item.firstElementChild.textContent = label;
      menu.append(item);
    }
    return;
  }
  const brand = document.createElement('a');
  brand.href = 'index.html';
  brand.className = 'catalog-brand';
  brand.setAttribute('aria-label', 'Sonnial UI 首页');
  const symbol = `<svg aria-hidden="true" viewBox="0 0 24 24">
    <path d="M21 3H10a7 7 0 0 0-6.1 10.4l4.3-4.3A3 3 0 0 1 10.4 8H16z"/>
    <path d="M3 21h11a7 7 0 0 0 6.1-10.4l-4.3 4.3a3 3 0 0 1-2.2 1.1H8z"/>
    <path d="M5 15l5.5-5.5H19L13.5 15z"/>
  </svg>`;
  brand.innerHTML = symbol;
  primary.prepend(brand);

  if (single) {
    // Resolve old preview URLs against real links in the directory only.
    const view = new URLSearchParams(location.search).get('view');
    const legacy = [...shell.querySelectorAll('a[data-template]')].find(link =>
      link.getAttribute('href') === view + '.html');
    if (legacy) location.replace(legacy.href);
    return;
  }
  shell.querySelector('aside .ui-menu-group-label').textContent = name;
  const menu = shell.querySelector('aside .ui-page-menu');
  for (const item of pages) {
    const link = document.createElement('a');
    link.className = 'ui-menu-item';
    link.href = item[0];
    link.textContent = item[1];
    if (item === selected) link.setAttribute('aria-current', 'page');
    menu.append(link);
  }
  const title = shell.querySelector('main h1');
  title.textContent = selected[1];
  const back = document.createElement('a');
  back.className = 'catalog-back ui-button ui-icon-button ui-icon-button--bare';
  back.href = menuURL(current);
  back.setAttribute('aria-label', '返回' + name);
  back.innerHTML = '<svg class="ui-icon" aria-hidden="true"><use href="icons.svg#arrow-left"/></svg>';
  const heading = title.parentElement;
  heading.prepend(back);
  const updateHeading = () => heading.classList.toggle('ui-page-heading--with-back', !wide.matches);
  updateHeading();
  wide.addEventListener('change', updateHeading);

  // Reuse the previous directory entry so the browser can restore its scroll position.
  const fromMenu = document.referrer === back.href && history.length > 1;
  if (fromMenu) shell.dataset.returnToMenu = '';
  back.addEventListener('click', event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (fromMenu) history.back();
    else location.replace(back.href);
  });
}

function setupTemplateLinks() {
  const links = document.querySelectorAll('a[data-template]');
  if (!links.length) return;
  const wide = matchMedia('(min-width: 800px)');
  const sync = () => {
    for (const link of links) {
      link.target = wide.matches ? '_blank' : '_self';
      link.setAttribute('aria-label', (wide.matches ? '在新标签页打开：' : '打开模板：') + link.dataset.template);
    }
  };
  sync();
  wide.addEventListener('change', sync);
}
setupTemplateLinks();

const catalogShell = document.querySelector('.catalog-shell');
if (catalogShell) buildCatalog(catalogShell);

for (const menu of document.querySelectorAll('.ui-page-menu')) {
  if (menu.closest('.catalog-shell')) {
    if (matchMedia('(min-width: 800px)').matches) menu.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
    continue;
  }
  const links = [...menu.querySelectorAll('a[href]')];
  if (!links.length) continue;

  const select = document.createElement('select');
  select.className = 'ui-control ui-page-menu-select';
  select.setAttribute('aria-label', menu.getAttribute('aria-label') || '页面导航');

  const appendOptions = (container, items) => {
    for (const link of items) {
      container.append(new Option(link.textContent.trim(), link.href));
    }
  };

  const groups = menu.querySelectorAll('.ui-menu-group');
  if (groups.length) {
    for (const group of groups) {
      const options = document.createElement('optgroup');
      options.label = group.querySelector('.ui-menu-group-label').textContent.trim();
      appendOptions(options, group.querySelectorAll('a[href]'));
      select.append(options);
    }
  } else {
    appendOptions(select, links);
  }

  const syncSelection = () => {
    const current = links.find(link => link.href === location.href) ||
      links.find(link => link.hasAttribute('aria-current')) || links[0];
    select.value = current.href;
  };
  syncSelection();
  select.addEventListener('change', () => {
    // A template's own section menu should not add steps to the trip back.
    if (document.body.hasAttribute('data-template-page')) location.replace(select.value);
    else location.assign(select.value);
  });
  window.addEventListener('pageshow', syncSelection);
  window.addEventListener('hashchange', syncSelection);
  const active = menu.querySelector('[aria-current="page"]');
  if (active && matchMedia('(min-width: 800px)').matches) {
    active.scrollIntoView({block: 'nearest'});
  }
  menu.prepend(select);
  menu.classList.add('ui-page-menu--has-dropdown');
}

for (const button of document.querySelectorAll('[data-demo]')) {
  button.addEventListener('click', () => {
    if (button.hasAttribute('aria-pressed')) {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    }
    const status = document.querySelector('#button-status');
    status.textContent = `已触发${button.getAttribute('aria-label') || button.textContent}`;
  });
}

const search = document.querySelector('#records-search');
const records = [...document.querySelectorAll('#records li')];
search?.addEventListener('input', () => {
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
    row.className = 'ui-panel';
    row.textContent = item.name;
    return row;
  });
  document.querySelector('#destinations').replaceChildren(...rows);
  document.querySelector('#travel-status').textContent = `共 ${rows.length} 个目的地`;
}

city?.addEventListener('change', updateDestinations);
for (const button of orderButtons) {
  button.addEventListener('click', () => {
    for (const option of orderButtons) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    updateDestinations();
  });
}
if (city) updateDestinations();

for (const option of document.querySelectorAll('[name="script"]')) {
  option.addEventListener('change', () => {
    document.querySelector('#kana-status').textContent = `已选${option.value}`;
  });
}

const searchDemo = document.querySelector('#gallery-search');
const clearSearch = document.querySelector('#clear-gallery-search');
if (searchDemo && clearSearch) {
  searchDemo.addEventListener('input', () => { clearSearch.hidden = !searchDemo.value; });
  clearSearch.addEventListener('click', () => {
    searchDemo.value = '';
    clearSearch.hidden = true;
    searchDemo.focus();
  });
}

for (const group of document.querySelectorAll('[data-ui-tabs]')) {
  const tabs = [...group.querySelectorAll('[role="tab"]')];
  function activateTab(active) {
    for (const tab of tabs) {
      const selected = tab === active;
      tab.setAttribute('aria-selected', String(selected));
      tab.setAttribute('aria-pressed', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
    }
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      const offsets = {ArrowRight: 1, ArrowLeft: -1};
      const offset = offsets[event.key];
      if (offset === undefined) return;
      event.preventDefault();
      const target = tabs[(index + offset + tabs.length) % tabs.length];
      activateTab(target);
      target.focus();
    });
  }
}

document.querySelector('#retry-example')?.addEventListener('click', () => {
  document.querySelector('#retry-status').textContent = '已重新读取示例。';
});

document.querySelector('#archive-query')?.addEventListener('input', event => {
  const query = event.target.value.trim();
  const rows = [...document.querySelectorAll('#archive tbody tr')];
  for (const row of rows) row.hidden = !row.textContent.includes(query);
  const count = rows.filter(row => !row.hidden).length;
  document.querySelector('#archive-count').textContent = `共 ${count} 条记录`;
});

for (const demo of document.querySelectorAll('[data-audio-state-demo]')) {
  const status = document.getElementById(demo.getAttribute('aria-controls'));
  demo.addEventListener('click', () => {
    const playing = demo.toggleAttribute('data-playing');
    demo.setAttribute('aria-label', playing ? '结束播放演示' : '模拟播放');
    status.textContent = playing ? '播放中' : '待播放';
  });
}

for (const stackExample of document.querySelectorAll('[data-stack-demo]')) {
  const examples = ['あ', 'い', 'う'];
  const previous = stackExample.querySelector('[data-stack-previous]');
  const next = stackExample.querySelector('[data-stack-next]');
  const stack = stackExample.querySelector('[data-ui-card-stack]');
  const turn = stackExample.dataset.stackDemo === 'dismiss' ? dismissCardStack : animateCardStack;
  let index = 0;

  function flipExample(step) {
    const destination = index + step;
    if (destination < 0 || destination >= examples.length) return;
    turn(stack, step, () => {
      index = destination;
      stackExample.querySelector('[data-stack-example]').textContent = examples[index];
      stackExample.querySelector('[data-stack-count]').textContent = `${index + 1} / ${examples.length}`;
      previous.disabled = index === 0;
      next.disabled = index === examples.length - 1;
    });
  }

  previous.addEventListener('click', () => flipExample(-1));
  next.addEventListener('click', () => flipExample(1));
  stackExample.addEventListener('ui-card-swipe', event => flipExample(event.detail));
}

for (const card of document.querySelectorAll('[data-card-selection]')) {
  card.addEventListener('click', () => {
    card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true'));
  });
}

for (const example of document.querySelectorAll('[data-media-card-demo]')) {
  const locations = example.querySelectorAll('.ui-card-locate');
  for (const location of locations) {
    location.addEventListener('click', () => {
      const select = location.getAttribute('aria-pressed') !== 'true';
      for (const control of locations) {
        control.setAttribute('aria-pressed', String(select && control === location));
      }
    });
  }

  for (const details of example.querySelectorAll('.ui-card-details')) {
    const content = document.getElementById(details.getAttribute('aria-controls'));
    details.addEventListener('click', () => {
      content.hidden = !content.hidden;
      details.setAttribute('aria-expanded', String(!content.hidden));
      const body = content.parentElement;
      body.scrollTop = content.hidden ? 0 : body.scrollHeight;
    });
  }

  for (const favorite of example.querySelectorAll('[data-demo-favorite]')) {
    favorite.addEventListener('click', () => {
      favorite.setAttribute('aria-pressed', String(favorite.getAttribute('aria-pressed') !== 'true'));
    });
  }
}

for (const menu of document.querySelectorAll('[data-menu-demo]')) {
  menu.addEventListener('click', event => {
    const item = event.target.closest('.ui-menu-item');
    if (!item) return;
    menu.querySelector('[aria-current]')?.removeAttribute('aria-current');
    item.setAttribute('aria-current', 'true');
  });
}

const archiveDialog = document.getElementById('archive-dialog');
archiveDialog?.addEventListener('close', () => {
  if (archiveDialog.returnValue !== 'archive') return;
  document.getElementById('archive-dialog-status').textContent = '示例记录已归档。';
});

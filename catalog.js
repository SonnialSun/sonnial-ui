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

for (const menu of document.querySelectorAll('.ui-page-menu')) {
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
  select.addEventListener('change', () => location.assign(select.value));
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

const cardSections = document.querySelector('.card-sections');
if (cardSections) {
  const heading = cardSections.closest('.ui-page-heading');
  const body = heading.nextElementSibling;
  const choices = [...cardSections.querySelectorAll('input')];
  const sections = choices.map(input => document.getElementById(input.value));
  const desktop = matchMedia('(min-width: 800px)');

  function syncCardSection() {
    const scroller = desktop.matches ? body : document.scrollingElement;
    const top = desktop.matches ? body.getBoundingClientRect().top : heading.offsetHeight;
    const atEnd = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 1;
    const current = atEnd ? sections.length - 1 :
      sections.findLastIndex(section => section.getBoundingClientRect().top <= top + 36);
    choices[Math.max(0, current)].checked = true;
  }

  function jumpToCardSection(input) {
    const hash = '#' + input.value;
    if (location.hash !== hash) location.hash = hash;
    else document.getElementById(input.value).scrollIntoView();
  }
  for (const input of choices) {
    input.addEventListener('click', () => jumpToCardSection(input));
  }
  function updateCardLayout() {
    if (desktop.matches) body.style.setProperty('--card-scroll-height', body.clientHeight + 'px');
    body.style.setProperty('--card-heading-height', heading.offsetHeight + 'px');
    syncCardSection();
  }
  // Mobile content height depends on the heading. Observe the body only when
  // its height is constrained by the desktop viewport.
  const layoutObserver = new ResizeObserver(() => requestAnimationFrame(updateCardLayout));
  function observeCardViewport() {
    if (desktop.matches) layoutObserver.observe(body);
    else layoutObserver.unobserve(body);
    updateCardLayout();
  }
  layoutObserver.observe(heading);
  desktop.addEventListener('change', observeCardViewport);
  observeCardViewport();
  for (const target of [body, window]) {
    target.addEventListener('scroll', syncCardSection, {passive:true});
  }
  window.addEventListener('pageshow', syncCardSection);
}

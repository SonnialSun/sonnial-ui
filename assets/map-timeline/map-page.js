/* The page shell manages layout and navigation state. Hosts render content and maps. */
function mountMapPage(root, {renderDetail, onSelection, onLocate, onMapResize, onViewChange}) {
  const layout = matchMedia('(min-width: 1100px)');
  const list = root.querySelector('[data-list]');
  const detail = root.querySelector('[data-detail]');
  const content = root.querySelector('#content-section');
  const map = root.querySelector('#map-section');
  const viewport = root.querySelector('[data-map-viewport]');
  const back = root.querySelector('[data-back]');
  const locate = root.querySelector('[data-locate]');
  const viewSelected = root.querySelector('[data-view-selected]');
  const switches = [...root.querySelectorAll('[data-show-view]')];
  let selection = null;
  let detailOrigin = 'list';
  let returnFocus = null;

  function view(mode) {
    root.dataset.view = mode;
    onViewChange?.(mode);
    for (const control of switches) {
      control.setAttribute('aria-pressed', String(control.dataset.showView === (mode === 'map' ? 'map' : 'list')));
    }
  }

  function showList() {
    detail.hidden = true;
    list.hidden = false;
    content.setAttribute('aria-labelledby', 'content-title');
    view('list');
  }

  function showDetail(origin, trigger, moveFocus) {
    if (selection === null) return;
    detailOrigin = origin;
    returnFocus = trigger;
    renderDetail(selection, detail);
    list.hidden = true;
    detail.hidden = false;
    content.setAttribute('aria-labelledby', 'detail-title');
    back.textContent = origin === 'map' && !layout.matches ? '返回地图' : '返回列表';
    view('detail');
    if (moveFocus) detail.querySelector('[data-detail-heading]').focus();
  }

  function select(id, {source, trigger} = {}) {
    selection = id;
    viewSelected.hidden = false;
    onSelection?.(id);
    if (source === 'list' || layout.matches) showDetail(source, trigger, source === 'list');
    else view('map');
  }

  function reset() {
    selection = null;
    returnFocus = null;
    viewSelected.hidden = true;
    showList();
    view('map');
  }

  for (const button of switches) button.addEventListener('click', () => {
    if (button.dataset.showView === 'list') showList();
    else view('map');
  });

  back.addEventListener('click', () => {
    if (detailOrigin === 'map' && !layout.matches) view('map');
    else showList();
    const target = returnFocus?.getClientRects().length ? returnFocus
      : root.querySelector(root.dataset.view === 'map' ? '#map-title' : '[data-list-heading]');
    target?.focus();
  });

  locate.addEventListener('click', () => {
    if (selection === null) return;
    view('map');
    onLocate?.(selection);
    map.querySelector('#map-title').focus();
  });

  viewSelected.addEventListener('click', () => showDetail('map', viewSelected, true));
  layout.addEventListener('change', () => {
    back.textContent = detailOrigin === 'map' && !layout.matches ? '返回地图' : '返回列表';
    if (root.dataset.view === 'detail' && detail.hidden) showList();
  });
  if (onMapResize) {
    new ResizeObserver(entries => {
      const {width, height} = entries[0].contentRect;
      if (width && height) onMapResize({width, height});
    }).observe(viewport);
  }

  return {select, reset};
}

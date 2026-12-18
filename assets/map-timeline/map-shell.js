/* Synthetic content and camera adapter. The published UI-05 controls own pin, route and popup rendering. */
const photos = ['olympic','rockies','tovel','dolomites-720'].map(name => `assets/unsplash-${name}.jpg`);
const points = [[18,32],[38,66],[68,24],[81,56],[50,43],[30,83],[86,81],[14,56],[60,86]];
function sampleItems(names, categories, description, pinTypes = []) {
  return names.map((name, index) => ({id: String(index), name, category: categories[index % categories.length],
    localName: `${categories[index % categories.length]} · 示例资料`, description, image: photos[index % photos.length],
    imageAlt: '公开自然示意照片', pinCategory: pinTypes[index] || 'place', point: points[index],
    region: points[index][1] <= 45 ? '北区' : points[index][0] >= 65 ? '东区' : '南区',
    day: Math.floor(index / 3), time: ['09:00','12:30','16:00'][index % 3]}));
}
const dates = ['2027-04-09','2027-04-10','2027-04-11'];
const tripNames = ['西港站','松林观察台','湖畔旅馆','山谷入口','湖畔步道','东岸旅馆','河岸平台','东湾公园','东港站'];
const tripCategories = ['交通','景点','住宿','景点','景点','住宿','活动','景点','交通'];
const tripPins = ['transport','sight','lodging','sight','sight','lodging','place','sight','transport'];
const scenarios = {
  finished: {title:'山湖三日行',status:'已完成',caption:'行程详情',kind:'timeline',evidence:'recorded',names:tripNames,categories:tripCategories,pins:tripPins},
  planning: {title:'山湖春日计划',status:'规划中',caption:'行程详情',kind:'timeline',evidence:'estimated',names:tripNames,categories:tripCategories,pins:tripPins},
  active: {title:'山湖进行中',status:'进行中',caption:'行程详情',kind:'timeline',evidence:'recorded',names:tripNames,categories:tripCategories,pins:tripPins},
  history: {title:'历史行程',status:'示例记录',caption:'历史行程',kind:'list',filter:'year',names:['山湖三日行','海岸周末','森林小径','湖区远足','南湾漫步','高地之旅'],categories:['行程'],pins:['place','place','place','place','place','place']},
  explore: {title:'区域探索',status:'示例地点',caption:'区域探索',kind:'list',names:['松林观察台','湖畔步道','山谷入口','东湾公园','东岸旅馆','河岸平台'],categories:['景点','活动','景点','景点','住宿','活动'],pins:['sight','place','sight','sight','lodging','place']}
};
const scenarioKey = new URLSearchParams(location.search).get('scene');
const scene = Object.hasOwn(scenarios,scenarioKey) ? scenarios[scenarioKey] : scenarios.finished;
const isTimeline = scene.kind === 'timeline';
const tripItems = sampleItems(scene.names,scene.categories,scene.status+' · 合成资料，仅用于模板体验。',scene.pins).map((item,index) => ({
  ...item,
  image: ['交通','住宿'].includes(item.category) ? undefined : item.image,
  year: index % 2 ? '2026' : '2027',
  time: (scene === scenarios.planning && index >= 3 || scene === scenarios.active && index >= 6) ? undefined : item.time
}));
const root = document.querySelector('.map-shell');
const viewport = root.querySelector('[data-viewport]');
const tools = root.querySelector('[data-tools]');
const caption = root.querySelector('[data-caption]');
const status = root.querySelector('[data-map-status]');
const drawer = document.querySelector('#place-detail');
const detailColumn = root.querySelector('#place-detail-column');
const detailHeader = drawer.querySelector('.ui-dialog-header');
const detailBody = drawer.querySelector('.ui-dialog-body');
const detailTitle = drawer.querySelector('#place-detail-title');
const drawerImage = drawer.querySelector('[data-detail-image]');
const drawerPlaceholder = drawer.querySelector('[data-detail-placeholder]');
const timelineRoot = root.querySelector('#map-timeline');
const photoCredit = root.querySelector('[data-photo-credit]');
const filterBody = root.querySelector('#filter-body');
const desktopFilters = root.querySelector('.map-shell-filters');
const filterDialog = document.querySelector('#map-filter-dialog');
const filterDialogTitle = filterDialog.querySelector('.ui-dialog-title');
const mobileFilterToggle = root.querySelector('[data-mobile-filter]');
const wide = matchMedia('(min-width:1100px)');
const pins = new Map();
const listCards = new Map();
const contentPanel = root.querySelector('.map-shell-content');
const mapPanel = root.querySelector('.map-shell-map');
const mobileDates = root.querySelector('[data-mobile-dates]');
const mapDetail = root.querySelector('[data-map-detail]');
const filterField = scene.filter || 'category';
const filterGroup = root.querySelector('[data-filters]');
const pageTitle = root.querySelector('#page-title');
pageTitle.textContent = scene.title;
root.querySelector('.ui-breadcrumbs [aria-current]').textContent = scene.caption;
root.querySelector('#page-subtitle').textContent = isTimeline ? scene.status+' · '+dates[0]+' 至 '+dates.at(-1)+' · 示例行程' : scene.status;
root.querySelector('[data-category-title]').textContent = filterField === 'year' ? '年份' : isTimeline ? '事件类别' : '地点类别';
filterGroup.dataset.filters = filterField;
filterGroup.setAttribute('aria-label',root.querySelector('[data-category-title]').textContent);
root.querySelector('[data-view=list]').textContent = isTimeline ? '时间轴' : '列表';
contentPanel.setAttribute('aria-label',isTimeline ? '行程时间轴' : '地点列表');
root.querySelector('[data-scope-section]').hidden = !isTimeline;
const usesDetailColumn = () => wide.matches;
const columnOpen = () => !detailColumn.hidden;
let switchingDetailLayout = false;
const filters = {[filterField]:''};
let scope = isTimeline ? 'day' : 'all', selected = null, popup, drawerTrigger, drawerItem, timelineController, activeDay = scene === scenarios.active ? 1 : 0;
let mobileView = 'map', mobileFiltersOpen = false;
let detailHistory = false, filterHistory = false;
let detailOpen = false;
let closingForLocation = false;
let restoringFocus = true;
let camera = {zoom:1, x:50, y:50};
const visibleItems = () => tripItems.filter(item => !filters[filterField] || item[filterField] === filters[filterField]);
const mapItems = () => scope === 'day' ? visibleItems().filter(item => item.day === activeDay) : visibleItems();
const findItem = id => tripItems.find(item => item.id === id);
const rangeDescription = () => (scope === 'day' ? dates[activeDay] : isTimeline ? '全行程' : '全部地点')+' · '+mapItems().length+' 个地点';
function removePopup() { closeReviewMapPopup(viewport); popup = undefined; }
function resetCamera() { camera = {zoom:1,x:50,y:50}; }
function rect(selector) { return root.querySelector(selector).getBoundingClientRect(); }
function safeBounds(box) {
  const leftPanel = rect('.map-shell-context');
  const timelinePanel = rect('.map-shell-content');
  let left = 12, right = box.width - 12;
  if (wide.matches) {
    left = Math.max(left, leftPanel.right - box.left + 12, timelinePanel.right - box.left + 12);
    right = tools.getBoundingClientRect().right - box.left;
  }
  return {left,right,top:tools.getBoundingClientRect().bottom-box.top+12,bottom:caption.getBoundingClientRect().top-box.top-12};
}
function updateMap() {
  const box = viewport.getBoundingClientRect();
  const layer = viewport.querySelector('[data-camera]');
  if (!layer || !box.width || !box.height) return {scaleX:1,scaleY:1};
  const safe = safeBounds(box);
  const x = (safe.left+safe.right)/2, y = (safe.top+safe.bottom)/2;
  const scaleX = Math.max(0.2, (safe.right-safe.left-32)/100)*camera.zoom;
  const scaleY = Math.max(0.2, (safe.bottom-safe.top-32)/100)*camera.zoom;
  layer.ownerSVGElement.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
  layer.setAttribute('transform', `translate(${x} ${y}) scale(${scaleX} ${scaleY}) translate(${-camera.x} ${-camera.y})`);
  for (const [id,pin] of pins) {
    const [px,py] = findItem(id).point;
    const left = x+(px-camera.x)*scaleX, top = y+(py-camera.y)*scaleY;
    pin.style.left = `${left}px`; pin.style.top = `${top}px`;
    const radius = parseFloat(getComputedStyle(pin).inlineSize) / 2;
    pin.hidden = left < safe.left+radius || left > safe.right-radius || top < safe.top+radius || top > safe.bottom-radius;
  }
  syncReviewRouteArrows(viewport);
  tools.querySelector('[data-zoom=in]').disabled = camera.zoom >= 2.4;
  tools.querySelector('[data-zoom=out]').disabled = camera.zoom <= 1;
  return {scaleX,scaleY};
}
function select(id) {
  selected = id;
  for (const [key,pin] of pins) pin.setAttribute('aria-pressed', String(key === id));
  timelineController?.selectEvent(id);
  for (const [key,card] of listCards) card.setSelected(key === id);
  const item = findItem(id);
  status.textContent = item?.name || rangeDescription();
  mapDetail.hidden = !item;
  if (item) {
    mapDetail.dataset.placeDetail = item.id;
    mapDetail.setAttribute('aria-label','查看所选地点详情：'+item.name);
    mapDetail.querySelector('span').textContent = '详情';
    configureDetailButton(mapDetail);
  } else {
    delete mapDetail.dataset.placeDetail;
  }
}
function openPopup(id) {
  const pin = pins.get(id);
  if (!pin || pin.hidden) return;
  popup = openReviewMapPopup({canvas:viewport,pin,item:findItem(id),safeBounds,panBy:(x,y) => {
    const {scaleX,scaleY} = updateMap(); camera.x -= x/scaleX; camera.y -= y/scaleY; updateMap();
  }});

}
function locateSelected() {
  if (selected == null) return;
  switchMobileView('map');
  removePopup();
  const [x,y] = findItem(selected).point;
  camera = {zoom:1.4,x,y}; updateMap(); openPopup(selected);

}
function renderMap() {
  removePopup(); pins.clear();
  const items = mapItems();
  status.textContent = rangeDescription();
  const evidence = scene === scenarios.active && (scope==='all'||activeDay>0) ? 'estimated' : scene.evidence;
  const path = items.map((item,index) => {
    if (!index) return 'M'+item.point.join(' ');
    if (evidence==='recorded') return 'L'+item.point.join(' ');
    const previous=items[index-1].point;
    const mid=[(previous[0]+item.point[0])/2,(previous[1]+item.point[1])/2-8];
    return 'Q'+mid.join(' ')+' '+item.point.join(' ');
  }).join(' ');
  const routes = isTimeline && !filters[filterField] && items.length > 1 ? [{endpoints:true,evidence,path}] : [];
  // UI-07's published abstract illustration. The sample does not use geographic or personal data.
  const terrain = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" fill="#dce7e6"/><path fill="#eef0e7" d="M0 0H100V60L83 69 72 56 65 73 53 68 47 81 35 72 22 84 14 79 0 95Z"/><path fill="none" stroke="white" stroke-width="1.1" d="M0 36 22 37 52 29 74 35 100 24M0 72 22 60 51 56 75 44 100 46M19 0 21 33 34 65M67 0 60 32 69 58 77 73"/></svg>';
  viewport.innerHTML = terrain + `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="示例路径"><g data-camera>${reviewRouteMarkup(routes)}</g></svg>`;
  root.querySelector('[data-legend]').innerHTML = reviewRouteLegend(routes);
  activateReviewRoutes(viewport,status);
  for (const item of items) {
    const pin = mapMarker(item,false,() => {
      ensureDay(item,true);
      revealItem(item);
      if (columnOpen()) showDetail(item,pin);
      else {select(item.id); openPopup(item.id);}
    });
    pins.set(item.id,pin); viewport.append(pin);
  }
  if (selected !== null) select(selected);
  else mapDetail.hidden = true;
  updateMap();
}
function textElement(tag, className, text) {
  const element = document.createElement(tag); element.className = className; element.textContent = text; return element;
}
function createPlaceDetailButton(item) {
  const button = textElement('button','ui-button ui-button--text ui-button--with-icon ui-button--icon-after ui-card-details','');
  button.type = 'button';
  button.setAttribute('aria-label','查看地点详情：'+item.name);
  button.dataset.placeDetail = item.id;
  configureDetailButton(button);
  button.innerHTML = '<span>地点</span><svg class="ui-icon" aria-hidden="true"><use href="icons.svg#chevron-right"/></svg>';
  button.addEventListener('click',()=>showDetail(item,button));
  return button;
}
function configureDetailButton(button) {
  if (usesDetailColumn()) {
    button.removeAttribute('aria-haspopup');
    button.setAttribute('aria-controls',detailColumn.id);
    button.setAttribute('aria-expanded',String(columnOpen() && drawerItem?.id === button.dataset.placeDetail));
  } else {
    button.removeAttribute('aria-expanded');
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',drawer.id);
  }
}
function syncDetailButtons() {
  root.querySelectorAll('[data-place-detail]').forEach(configureDetailButton);
}
function switchMobileView(view) {
  mobileView = view;
  root.dataset.mobileView = view;
  for (const button of root.querySelectorAll('[data-view]')) button.setAttribute('aria-pressed',String(button.dataset.view === view));
  mapPanel.inert = !wide.matches && view !== 'map';
  contentPanel.inert = !wide.matches && view !== 'list';
  updateMap();
}
function moveDateStrip() {
  const strip = root.querySelector('.timeline-date-strip');
  if (!strip) return;
  if (wide.matches) timelineRoot.prepend(strip);
  else mobileDates.append(strip);
}
function ensureDay(item,move=false) {
  if (!isTimeline || item.day === activeDay) return;
  activeDay = item.day;
  timelineController.selectDay(String(activeDay),{move,notify:false});
  if (scope === 'day') renderMap();
}
function revealItem(item) {
  const row = timelineRoot.querySelector('[data-event="'+item.id+'"],[data-result="'+item.id+'"]');
  const body = timelineRoot.querySelector('.timeline-panel-body,.map-result-list');
  if (!row || !body) return;
  const bounds = body.getBoundingClientRect(), box = row.getBoundingClientRect();
  if (box.top < bounds.top || box.bottom > bounds.bottom) body.scrollTop += box.top - bounds.top - 4;
}
function mobileDetailHistory() {
  const state = {...history.state,uiMapDetail:drawerItem.id,uiMapView:mobileView};
  delete state.uiMapFilter;
  if (detailHistory) history.replaceState(state,'',location.href);
  else {
    history.pushState(state,'',location.href);
    detailHistory = true;
  }
}
function showDetail(item,trigger) {
  ensureDay(item,false);
  drawerTrigger = trigger;
  drawerItem = item;
  closingForLocation = false;
  detailOpen = true;
  detailTitle.textContent = item.name;
  detailHeader.querySelector('[data-detail-subtitle]').textContent = item.localName;
  detailBody.querySelector('[data-detail-region]').textContent = item.region;
  detailBody.querySelector('[data-detail-description]').textContent = item.description;
  drawerImage.hidden = !item.image;
  drawerPlaceholder.hidden = Boolean(item.image);
  if (item.image) drawerImage.src = item.image;
  else drawerImage.removeAttribute('src');
  removePopup();
  select(item.id);
  if (usesDetailColumn()) {
    if (detailHistory) mobileDetailHistory();
    detailColumn.hidden = false;
    syncDetailButtons();
    updateMap();
  } else {
    mobileDetailHistory();
    openUiDialog(drawer);
  }
  detailTitle.focus({preventScroll:true});
  detailBody.scrollTop = 0;
}
function visibleFocus(node) {
  return node?.isConnected && !node.closest('[inert]') && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden';
}
function finishDetail() {
  if (closingForLocation) {
    closingForLocation = false;
    locateSelected();
    return;
  }
  if (!restoringFocus) return;
  const card = root.querySelector('[data-place-detail="'+drawerItem?.id+'"]:not([data-map-detail])');
  const fallback = [drawerTrigger,card,mapDetail,pins.get(selected),root.querySelector('[data-view="'+mobileView+'"]')].find(visibleFocus);
  fallback?.focus({preventScroll:true});
}
function closeDetail({restoreFocus=true,fromHistory=false,locate=false}={}) {
  if (!detailOpen) return;
  restoringFocus = restoreFocus;
  closingForLocation = locate;
  detailOpen = false;
  if (columnOpen()) {
    detailColumn.hidden = true;
    syncDetailButtons();
    updateMap();
    finishDetail();
  } else if (drawer.open) drawer.close();
  if (detailHistory) {
    detailHistory = false;
    if (!fromHistory && history.state?.uiMapDetail) history.back();
  }
}
function syncDetailLayout() {
  if (usesDetailColumn() && detailHeader.parentElement !== detailColumn) {
    if (drawer.open) {
      switchingDetailLayout = true;
      drawer.close();
    }
    detailColumn.append(detailHeader,detailBody);
    detailColumn.hidden = !detailOpen;
  } else if (!usesDetailColumn() && detailHeader.parentElement !== drawer) {
    detailColumn.hidden = true;
    drawer.append(detailHeader,detailBody);
    if (detailOpen) {
      switchMobileView(drawerTrigger?.closest('.map-shell-map') ? 'map' : 'list');
      mobileDetailHistory();
      openUiDialog(drawer);
    }
  }
  detailHeader.querySelector('button').setAttribute('aria-label',usesDetailColumn()?'关闭地点详情':'返回地点详情之前的视图');
  if (detailOpen) detailTitle.focus({preventScroll:true});
  syncDetailButtons();
}
drawerImage.addEventListener('error',()=>{
  drawerImage.hidden = true;
  drawerPlaceholder.hidden = false;
});
detailHeader.querySelector('form').addEventListener('submit',event=>{
  event.preventDefault();
  closeDetail();
});
detailBody.querySelector('[data-drawer-locate]').addEventListener('click',()=>{
  select(drawerItem.id);
  if (columnOpen()) locateSelected();
  else closeDetail({locate:true});
});
drawer.addEventListener('cancel',event=>{
  event.preventDefault();
  closeDetail();
});
drawer.addEventListener('close',()=>{
  if (switchingDetailLayout) {
    switchingDetailLayout = false;
    return;
  }
  finishDetail();
});
function openMobileFilters({fromHistory=false}={}) {
  if (wide.matches || detailOpen || filterDialog.open) return;
  mobileFiltersOpen = true;
  mobileFilterToggle.setAttribute('aria-expanded','true');
  if (!fromHistory) {
    const state = {...history.state,uiMapFilter:true};
    delete state.uiMapDetail;
    delete state.uiMapView;
    history.pushState(state,'',location.href);
  }
  filterHistory = true;
  openUiDialog(filterDialog);
  filterDialogTitle.focus({preventScroll:true});
}
function closeMobileFilters({fromHistory=false,restoreFocus=true}={}) {
  if (!mobileFiltersOpen) return;
  mobileFiltersOpen = false;
  mobileFilterToggle.setAttribute('aria-expanded','false');
  if (filterDialog.open) filterDialog.close();
  if (filterHistory) {
    filterHistory = false;
    if (!fromHistory && history.state?.uiMapFilter) history.back();
  }
  if (restoreFocus && !wide.matches) mobileFilterToggle.focus({preventScroll:true});
}
function syncFilterLayout() {
  if (wide.matches) {
    closeMobileFilters({restoreFocus:false});
    desktopFilters.append(filterBody);
    filterBody.classList.remove('ui-dialog-body');
    desktopFilters.hidden = false;
  } else {
    filterDialog.append(filterBody);
    filterBody.classList.add('ui-dialog-body');
    desktopFilters.hidden = true;
  }
  filterBody.hidden = false;
}
filterDialog.querySelector('form').addEventListener('submit',event=>{
  event.preventDefault();
  closeMobileFilters();
});
filterDialog.addEventListener('cancel',event=>{
  event.preventDefault();
  closeMobileFilters();
});
filterDialog.addEventListener('click',event=>{
  if (event.target !== filterDialog) return;
  const rect = filterDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeMobileFilters();
});
window.addEventListener('popstate',()=>{
  if (filterHistory && !history.state?.uiMapFilter) {
    closeMobileFilters({fromHistory:true});
    return;
  }
  if (history.state?.uiMapFilter) {
    if (wide.matches) history.replaceState(null,'',location.href);
    else openMobileFilters({fromHistory:true});
    return;
  }
  if (detailHistory && !history.state?.uiMapDetail) {
    closeDetail({fromHistory:true});
    return;
  }
  const item = visibleItems().find(candidate=>candidate.id===history.state?.uiMapDetail);
  if (!detailOpen && item) {
    detailHistory = true;
    switchMobileView(history.state.uiMapView || 'map');
    const trigger = mobileView==='map'?mapDetail:root.querySelector('[data-place-detail="'+item.id+'"]:not([data-map-detail])');
    showDetail(item,trigger);
  }
});
if (history.state?.uiMapDetail || history.state?.uiMapFilter) history.replaceState(null,'',location.href);
root.addEventListener('keydown',event=>{
  if (event.key === 'Escape' && !event.defaultPrevented && columnOpen()) {
    event.preventDefault();
    closeDetail();
  }
});
mapDetail.addEventListener('click',()=>{if(selected !== null) showDetail(findItem(selected),mapDetail);});
function renderCard(item,locate) {
  return createTripCard({family:'media', category:item.category, title:item.name, subtitle:item.localName,
    detail:filterField==='year'?item.year+' · '+scene.status:scene.status, image:item.image, imageAlt:item.imageAlt},
    {onLocate:locate,detailAction:createPlaceDetailButton(item)});
}
function locateItem(item) {
  if (columnOpen() && drawerItem.id !== item.id) {
    showDetail(item,timelineRoot.querySelector('[data-place-detail="'+item.id+'"]'));
  }
  ensureDay(item,false);
  select(item.id);
  locateSelected();
}
function renderList(items) {
  listCards.clear();
  const heading = document.createElement('div');
  heading.className = 'map-result-heading';
  heading.append(textElement('h2','ui-panel-title',scene===scenarios.history?'行程记录':'地点列表'),
    textElement('p','ui-body-description',items.length+' 条记录'));
  const body = document.createElement('div');
  body.className = 'map-result-list';
  for (const item of items) {
    const card = renderCard(item,()=>locateItem(item));
    card.element.dataset.result = item.id;
    listCards.set(item.id,card);
    body.append(card.element);
  }
  if (!items.length) body.append(textElement('p','ui-body-description','没有匹配记录，可以调整筛选条件。'));
  body.append(photoCredit);
  timelineRoot.append(heading,body);
}
function renderTimeline() {
  const items = visibleItems();
  timelineController?.destroy();
  timelineRoot.replaceChildren();
  mobileDates.replaceChildren();
  if (!isTimeline) {renderList(items);return;}
  const days = dates.map((date,index) => {
    const times = tripItems.filter(item=>item.day===index).map(item=>item.time).filter(Boolean).sort();
    return {id:String(index), date, startTime:times[0], endTime:times.at(-1),
      events:items.filter(item => item.day === index).map(item => ({...item,placeId:item.id})), placeholder:'当天暂无记录'};
  });
  timelineController = mountTimeline(timelineRoot,{
    days,
    renderEvent(item,{select}) {
      return renderCard(item,select);
    },
    onDateChange(id) {
      if (Number(id) === activeDay) {select(selected);return;}
      if (columnOpen() && drawerItem.day !== Number(id)) closeDetail({restoreFocus:false});
      activeDay = Number(id); selected = null; resetCamera(); renderMap();
    },
    onEventSelect:locateItem
  });
  timelineController.selectDay(String(activeDay),{move:activeDay !== 0,notify:false});
  timelineRoot.querySelector('.timeline-panel-body').append(photoCredit);
  moveDateStrip();
}
function renderFilters() {
  for (const group of filterBody.querySelectorAll('[data-filters]')) {
    const field = group.dataset.filters;
    group.replaceChildren();
    for (const value of ['',...new Set(tripItems.map(item => item[field]))]) {
      const button = textElement('button','ui-button ui-filter-option',value || '全部'); button.type = 'button';
      button.setAttribute('aria-pressed',String(filters[field] === value));
      button.addEventListener('click',() => {
        filters[field] = value; selected = null; resetCamera();
        for (const option of group.children) option.setAttribute('aria-pressed',String(option === button));
        if (columnOpen() && !visibleItems().some(item=>item.id === drawerItem.id)) closeDetail({restoreFocus:false});
        renderTimeline(); renderMap();
        if (columnOpen()) select(drawerItem.id);
      }); group.append(button);
    }
  }
}
function switchScope(value) {
  scope = value; selected = null; resetCamera();
  for (const button of filterBody.querySelectorAll('[data-scope]')) button.setAttribute('aria-pressed',String(button.dataset.scope === value));
  timelineController?.selectEvent(null); renderMap();
  if (columnOpen()) select(drawerItem.id);
}
function respondToWidth() {
  contentPanel.classList.toggle('ui-panel',wide.matches);
  syncFilterLayout();
  moveDateStrip();
  switchMobileView(mobileView);
  removePopup();
  syncDetailLayout();
  updateMap();
}
root.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>switchMobileView(button.dataset.view)));
mobileFilterToggle.addEventListener('click',()=>openMobileFilters());
filterBody.querySelectorAll('[data-scope]').forEach(button => button.addEventListener('click',() => switchScope(button.dataset.scope)));
tools.addEventListener('click',event => {
  const action = event.target.closest('[data-zoom]')?.dataset.zoom;
  if (!action) return;
  removePopup();
  if (action === 'reset') resetCamera();
  else {
    if (selected !== null) [camera.x,camera.y] = findItem(selected).point;
    camera.zoom = Math.min(2.4, Math.max(1,camera.zoom*(action === 'in' ? 1.25 : 0.8)));
  }
  updateMap();
});
viewport.tabIndex = 0;
viewport.addEventListener('keydown',event=>{
  if (event.target !== viewport) return;
  const delta = {ArrowLeft:[-8,0],ArrowRight:[8,0],ArrowUp:[0,-8],ArrowDown:[0,8]}[event.key];
  if (!delta) return;
  event.preventDefault();
  removePopup();
  camera.x += delta[0]; camera.y += delta[1]; updateMap();
});
let pan;
viewport.addEventListener('pointerdown',event=>{
  if (!event.isPrimary || event.button !== 0 || event.target.closest('.ui-map-pin,.review-popup,.review-route-hit')) return;
  pan = {id:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener('pointermove',event=>{
  if (!pan || pan.id !== event.pointerId) return;
  const dx=event.clientX-pan.x,dy=event.clientY-pan.y;
  if (!pan.moved && Math.hypot(dx,dy)<5) return;
  pan.moved=true;
  removePopup();
  viewport.dataset.panning='';
  const {scaleX,scaleY}=updateMap();
  camera.x -= dx/scaleX; camera.y -= dy/scaleY;
  pan.x=event.clientX;pan.y=event.clientY;
  updateMap();
});
function stopPan(event) {
  if (pan?.id !== event.pointerId) return;
  pan=undefined;
  delete viewport.dataset.panning;
}
viewport.addEventListener('pointerup',stopPan);
viewport.addEventListener('pointercancel',stopPan);
viewport.addEventListener('lostpointercapture',stopPan);
wide.addEventListener('change',respondToWidth);
const mapResizeObserver = new ResizeObserver(() => {updateMap(); popup?.layout();});
mapResizeObserver.observe(viewport);
mapResizeObserver.observe(tools);
mapResizeObserver.observe(caption);
respondToWidth(); renderFilters(); renderTimeline(); renderMap();

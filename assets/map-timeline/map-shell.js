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
const examples = {
  places: {
    items:sampleItems(['松林观察台','湖畔步道','山谷入口','东岸公园','林间休息点','河岸平台','峰景台','北湾小径','南坡草地'], ['景观','休息区'], '合成地点资料，用于体验地图和列表的关联。'), route:true},
  trip: {
    items:sampleItems(['西港站','松林观察台','湖畔旅馆','山谷入口','湖畔步道','东岸旅馆','河岸平台','东湾公园','东港站'],
      ['交通','景点','住宿','景点','景点','住宿','活动','景点','交通'], '已完成的示例行程记录。',
      ['transport','sight','lodging','sight','sight','lodging','place','sight','transport']).map(item =>
        ['交通','住宿'].includes(item.category) ? {...item,image:undefined} : item), route:true}
};
const root = document.querySelector('.map-shell');
const viewport = root.querySelector('[data-viewport]');
const tools = root.querySelector('[data-tools]');
const caption = root.querySelector('[data-caption]');
const status = root.querySelector('[data-map-status]');
const drawer = document.querySelector('#place-detail');
const compareDrawer = root.dataset.mapLayout === 'adjacent' && new URLSearchParams(location.search).get('detail') === 'drawer';
const detailColumn = compareDrawer ? null : root.querySelector('#place-detail-column');
const detailHeader = drawer.querySelector('.ui-dialog-header');
const detailBody = drawer.querySelector('.ui-dialog-body');
const detailTitle = drawer.querySelector('#place-detail-title');
const drawerImage = drawer.querySelector('[data-detail-image]');
const drawerPlaceholder = drawer.querySelector('[data-detail-placeholder]');
const timelineRoot = root.querySelector('#map-timeline');
const results = root.querySelector('[data-results]');
const photoCredit = root.querySelector('[data-photo-credit]');
const filterBody = root.querySelector('#filter-body');
const filterToggle = root.querySelector('.ui-panel-toggle');
const wide = matchMedia('(min-width:1100px)');
const pins = new Map();
const isAdjacent = () => root.dataset.mapLayout === 'adjacent';
const usesDetailColumn = () => Boolean(detailColumn && wide.matches);
const columnOpen = () => Boolean(detailColumn && !detailColumn.hidden);
let switchingDetailLayout = false;
const scene = isAdjacent() ? examples.trip : examples.places;
const filters = {category:'',region:''};
let scope = 'day', selected = null, popup, drawerTrigger, drawerItem, locateAfterClose = false, timelineController, activeDay = 0;
let camera = {zoom:1, x:50, y:50};
const visibleItems = () => scene.items.filter(item => (!filters.category || item.category === filters.category) && (!filters.region || item.region === filters.region));
const mapItems = () => isAdjacent() && scope === 'day' ? visibleItems().filter(item => item.day === activeDay) : visibleItems();
const findItem = id => scene.items.find(item => item.id === id);
function removePopup() { popup?.element.remove(); popup = undefined; }
function resetCamera() { camera = {zoom:1,x:50,y:50}; }
function rect(selector) { return root.querySelector(selector).getBoundingClientRect(); }
function safeBounds(box) {
  const leftPanel = rect('.map-shell-context');
  const rightPanel = rect('.map-shell-content');
  let left = 12, right = box.width - 12;
  if (wide.matches) {
    if (leftPanel.width) left = leftPanel.right - box.left + 12;
    if (rightPanel.width) {
      if (isAdjacent()) {
        left = Math.max(left, rightPanel.right - box.left + 12);
        right = tools.getBoundingClientRect().right - box.left;
      }
      else right = Math.min(rightPanel.left - box.left - 12, tools.getBoundingClientRect().right - box.left);
    }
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
    pin.hidden = left < safe.left+14 || left > safe.right-14 || top < safe.top+14 || top > safe.bottom-14;
  }
  syncReviewRouteArrows(viewport);
  tools.querySelector('[data-zoom=in]').disabled = camera.zoom >= 2.4;
  tools.querySelector('[data-zoom=out]').disabled = camera.zoom <= 1;
  return {scaleX,scaleY};
}
function select(id) {
  selected = id;
  for (const [key,pin] of pins) pin.setAttribute('aria-pressed', String(key === id));
  for (const card of results?.querySelectorAll('[data-item]') || []) {
    if (card.dataset.item === id) card.setAttribute('aria-current','true'); else card.removeAttribute('aria-current');
  }
  if (isAdjacent()) timelineController?.selectEvent(id);
  status.textContent = findItem(id)?.name || '合成底图';
}
function openPopup(id) {
  removePopup();
  const pin = pins.get(id);
  if (!pin || pin.hidden) return;
  popup = openReviewMapPopup({canvas:viewport,pin,item:findItem(id),detailAction:createPlaceDetailButton(findItem(id)),safeBounds,panBy:(x,y) => {
    const {scaleX,scaleY} = updateMap(); camera.x -= x/scaleX; camera.y -= y/scaleY; updateMap();
  }});
}
function locateSelected() {
  if (selected == null) return;
  removePopup();
  const [x,y] = findItem(selected).point;
  camera = {zoom:1.4,x,y}; updateMap(); openPopup(selected);
  if (!wide.matches) viewport.scrollIntoView({block:'center',behavior:'instant'});
}
function renderMap() {
  removePopup(); pins.clear();
  const items = mapItems();
  const path = isAdjacent() ? items.map((item,index) => `${index ? 'L' : 'M'}${item.point.join(' ')}`).join(' ') : 'M18 32 26 47 38 66 50 43 68 24 81 56';
  const routes = scene.route && !filters.category && !filters.region && items.length > 1 ? [{endpoints:true,evidence:'recorded',path}] : [];
  // UI-07's published abstract illustration. The sample does not use geographic or personal data.
  const terrain = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" fill="#dce7e6"/><path fill="#eef0e7" d="M0 0H100V60L83 69 72 56 65 73 53 68 47 81 35 72 22 84 14 79 0 95Z"/><path fill="none" stroke="white" stroke-width="1.1" d="M0 36 22 37 52 29 74 35 100 24M0 72 22 60 51 56 75 44 100 46M19 0 21 33 34 65M67 0 60 32 69 58 77 73"/></svg>';
  viewport.innerHTML = terrain + `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="示例路径"><g data-camera>${reviewRouteMarkup(routes)}</g></svg>`;
  root.querySelector('[data-legend]').innerHTML = reviewRouteLegend(routes);
  activateReviewRoutes(viewport,status);
  for (const item of items) {
    const pin = mapMarker(item,false,() => {
      if (isAdjacent() && item.day !== activeDay) {
        activeDay = item.day;
        timelineController.selectDay(String(item.day),{notify:false});
      }
      if (columnOpen()) showDetail(item,pin);
      else {select(item.id); openPopup(item.id);}
    });
    pins.set(item.id,pin); viewport.append(pin);
  }
  updateMap();
}
function textElement(tag, className, text) {
  const element = document.createElement(tag); element.className = className; element.textContent = text; return element;
}
function createPlaceDetailButton(item, stretched = false) {
  const button = textElement('button','ui-button ui-button--text ui-button--with-icon ui-button--icon-after ui-card-details','');
  button.type = 'button';
  if (stretched) button.classList.add('ui-card-action');
  button.setAttribute('aria-label','查看地点详情：'+item.name);
  button.dataset.placeDetail = item.id;
  configureDetailButton(button);
  button.innerHTML = '<span>'+(isAdjacent() ? '地点' : '详情')+'</span><svg class="ui-icon" aria-hidden="true"><use href="icons.svg#chevron-right"/></svg>';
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
function showDetail(item, trigger) {
  if (usesDetailColumn() && isAdjacent() && item.day !== activeDay) {
    timelineController.selectDay(String(item.day),{move:false});
  }
  drawerTrigger = trigger;
  drawerItem = item;
  locateAfterClose = false;
  detailTitle.textContent = item.name;
  detailHeader.querySelector('[data-detail-subtitle]').textContent = item.localName;
  detailBody.querySelector('[data-detail-region]').textContent = item.region;
  detailBody.querySelector('[data-detail-description]').textContent = item.description;
  drawerImage.hidden = !item.image;
  drawerPlaceholder.hidden = Boolean(item.image);
  if (item.image) drawerImage.src = item.image;
  else drawerImage.removeAttribute('src');
  if (usesDetailColumn()) {
    // The map and result list stay live while the place is open.
    if (trigger.closest('.review-popup')) drawerTrigger = pins.get(item.id);
    removePopup();
    select(item.id);
    detailColumn.hidden = false;
    syncDetailButtons();
    updateMap();
    detailTitle.focus({preventScroll:true});
  } else openUiDialog(drawer);
  detailBody.scrollTop = 0;
}
function closeDetailColumn(restoreFocus = true) {
  if (!columnOpen()) return;
  detailColumn.hidden = true;
  syncDetailButtons();
  updateMap();
  if (restoreFocus) {
    const trigger = drawerTrigger?.isConnected ? drawerTrigger :
      root.querySelector('[data-place-detail="'+drawerItem.id+'"]');
    trigger?.focus({preventScroll:true});
  }
}
function syncDetailLayout() {
  if (!detailColumn) return;
  if (usesDetailColumn() && detailHeader.parentElement !== detailColumn) {
    const wasOpen = drawer.open;
    if (wasOpen) {
      switchingDetailLayout = true;
      drawer.close();
    }
    detailColumn.append(detailHeader,detailBody);
    if (wasOpen) {
      detailColumn.hidden = false;
      select(drawerItem.id);
      detailTitle.focus({preventScroll:true});
    }
  } else if (!usesDetailColumn() && detailHeader.parentElement !== drawer) {
    const wasOpen = columnOpen();
    closeDetailColumn(false);
    drawer.append(detailHeader,detailBody);
    if (wasOpen) openUiDialog(drawer);
  }
  syncDetailButtons();
}
drawerImage.addEventListener('error',()=>{
  drawerImage.hidden = true;
  drawerPlaceholder.hidden = false;
});
detailHeader.querySelector('[data-drawer-parent]')?.addEventListener('click',event=>{
  event.preventDefault();
  if (columnOpen()) closeDetailColumn();
  else drawer.close();
});
detailHeader.querySelector('form').addEventListener('submit',event=>{
  if (!columnOpen()) return;
  event.preventDefault();
  closeDetailColumn();
});
detailBody.querySelector('[data-drawer-locate]').addEventListener('click',()=>{
  if (columnOpen()) {
    select(drawerItem.id);
    locateSelected();
  } else {
    locateAfterClose = true;
    drawer.close();
  }
});
drawer.addEventListener('close',()=>{
  if (switchingDetailLayout) {
    switchingDetailLayout = false;
    return;
  }
  if (locateAfterClose) {
    if (isAdjacent() && drawerItem.day !== activeDay) timelineController.selectDay(String(drawerItem.day),{move:false});
    select(drawerItem.id);
    locateSelected();
  } else if (drawerTrigger?.isConnected) drawerTrigger.focus({preventScroll:true});
});
drawer.addEventListener('click',event=>{
  if (event.target !== drawer) return;
  const bounds = drawer.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) drawer.close();
});
root.addEventListener('keydown',event=>{
  if (event.key === 'Escape' && !event.defaultPrevented && columnOpen()) {
    event.preventDefault();
    closeDetailColumn();
  }
});
function renderTimeline() {
  const items = visibleItems();
  const dates = ['2027-04-09','2027-04-10','2027-04-11'];
  timelineController?.destroy();
  timelineRoot.replaceChildren();
  const days = dates.map((date,index) => ({id:String(index), date, shortLabel:date.slice(5).replace('-','/'), dayLabel:`第 ${index+1} 天`,
    events:items.filter(item => item.day === index).map(item => ({...item,placeId:item.id})), placeholder:'当天暂无记录'}));
  timelineController = mountTimeline(timelineRoot,{
    days,
    renderEvent(item,{select}) {
      return createTripCard({family:'media', category:item.category, title:item.name, subtitle:item.localName,
        detail:'合成记录', image:item.image, imageAlt:item.imageAlt}, {onLocate:select,detailAction:createPlaceDetailButton(item)});
    },
    onDateChange(id) {
      if (columnOpen() && drawerItem.day !== Number(id)) closeDetailColumn(false);
      activeDay = Number(id); selected = null; resetCamera(); status.textContent = '合成底图'; renderMap();
    },
    onEventSelect(item) {
      if (columnOpen() && drawerItem.id !== item.id) {
        showDetail(item,timelineRoot.querySelector('[data-place-detail="'+item.id+'"]'));
      }
      if (item.day !== activeDay) timelineController.selectDay(String(item.day),{move:false});
      select(item.placeId); locateSelected();
    }
  });
  timelineController.selectDay(String(activeDay),{move:activeDay !== 0,notify:false});
  timelineRoot.querySelector('.timeline-panel-body').append(photoCredit);
}
function renderContent() {
  if (isAdjacent()) renderTimeline();
  else renderList();
}
function renderList() {
  results.replaceChildren();
  const items = visibleItems();
  root.querySelector('[data-count]').textContent = `共 ${items.length} 条记录`;
  if (!items.length) results.append(textElement('p','ui-body-description','没有符合筛选条件的地点。'));
  for (const item of items) {
    const card = textElement('article','ui-card ui-card--compact-media ui-card--actionable',''); card.dataset.item = item.id;
    const image = document.createElement('img'); image.className = 'ui-card-image'; image.src = item.image; image.alt = '';
    const body = textElement('span','ui-card-body',''); const header = textElement('span','ui-card-header','');
    header.append(textElement('strong','ui-card-title',item.name),textElement('span','ui-card-subtitle',item.localName));
    const tag = textElement('span','ui-label',item.category); tag.dataset.tone = 'strong';
    const heading = textElement('div','ui-card-heading','');
    heading.append(header,createPlaceDetailButton(item,true));
    body.append(heading,tag); card.append(image,body);
    results.append(card);
  }
}
function renderFilters() {
  for (const group of root.querySelectorAll('[data-filters]')) {
    const field = group.dataset.filters;
    group.replaceChildren();
    for (const value of ['',...new Set(scene.items.map(item => item[field]))]) {
      const button = textElement('button','ui-button ui-filter-option',value || '全部'); button.type = 'button';
      button.setAttribute('aria-pressed',String(filters[field] === value));
      button.addEventListener('click',() => {
        filters[field] = value; selected = null; resetCamera(); status.textContent = '合成底图';
        for (const option of group.children) option.setAttribute('aria-pressed',String(option === button));
        if (columnOpen() && !visibleItems().some(item=>item.id === drawerItem.id)) closeDetailColumn(false);
        renderContent(); renderMap();
        if (columnOpen()) select(drawerItem.id);
      }); group.append(button);
    }
  }
}
function switchScope(value) {
  scope = value; selected = null; resetCamera(); status.textContent = '合成底图';
  for (const button of root.querySelectorAll('[data-scope]')) button.setAttribute('aria-pressed',String(button.dataset.scope === value));
  timelineController.selectEvent(null); renderMap();
  if (columnOpen()) select(drawerItem.id);
}
function respondToWidth() {
  if (wide.matches) {filterBody.hidden = false; filterToggle.setAttribute('aria-expanded','true');}
  removePopup(); resetCamera(); syncDetailLayout(); updateMap();
}
root.querySelectorAll('[data-scope]').forEach(button => button.addEventListener('click',() => switchScope(button.dataset.scope)));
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
wide.addEventListener('change',respondToWidth);
const mapResizeObserver = new ResizeObserver(() => {updateMap(); popup?.layout();});
mapResizeObserver.observe(viewport);
if (detailColumn) mapResizeObserver.observe(tools);
respondToWidth(); renderFilters(); renderContent(); renderMap();

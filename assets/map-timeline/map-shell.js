/* Synthetic content and camera adapter. The published UI-05 controls own pin, route and popup rendering. */
const photos = ['olympic','rockies','tovel','dolomites-720'].map(name => `assets/unsplash-${name}.jpg`);
const points = [[18,32],[38,66],[68,24],[81,56],[50,43],[30,83],[86,81],[14,56],[60,86]];
function sampleItems(names, categories, description) {
  return names.map((name, index) => ({id: String(index), name, category: categories[index % categories.length],
    localName: `${categories[index % categories.length]} · 示例资料`, description, image: photos[index % photos.length],
    imageAlt: '公开自然示意照片', pinCategory: 'place', point: points[index],
    day: Math.floor(index / 3), time: ['09:00','12:30','16:00'][index % 3]}));
}
const examples = {
  places: {title:'地点浏览', subtitle:'查看位置与地点资料。', listTitle:'地点列表',
    items:sampleItems(['松林观察台','湖畔步道','山谷入口','东岸公园','林间休息点','河岸平台','峰景台','北湾小径','南坡草地'], ['景观','休息区'], '合成地点资料，用于体验地图和列表的关联。'), route:true},
  monitoring: {title:'生态监测', subtitle:'查看样地与观测记录。', listTitle:'监测点列表',
    items:sampleItems(['林地样方 A','水质采样点 B','植被样方 C','河谷观测点 D','林地样方 E','湖区样方 F','坡地样方 G','河岸样方 H','湿地样方 I'], ['陆地样地','水域样地'], '合成监测记录，详情可容纳宿主提供的观察项目和资料。'), route:false}
};
const root = document.querySelector('.map-shell');
const viewport = root.querySelector('[data-viewport]');
const tools = root.querySelector('[data-tools]');
const caption = root.querySelector('[data-caption]');
const status = root.querySelector('[data-map-status]');
const list = root.querySelector('[data-list]');
const detail = root.querySelector('[data-detail]');
const timeline = root.querySelector('[data-timeline]');
const timelineRoot = root.querySelector('#map-timeline');
const results = root.querySelector('[data-results]');
const photoCredit = root.querySelector('[data-photo-credit]');
const filterBody = root.querySelector('#filter-body');
const filterToggle = root.querySelector('.ui-panel-toggle');
const wide = matchMedia('(min-width:1100px)');
const pins = new Map();
let scene, filter, selected, popup, returnCard, timelineController, activeDay;
let camera = {zoom:1, x:50, y:50};
const visibleItems = () => scene.items.filter(item => !filter || item.category === filter);
const isAdjacent = () => root.dataset.mapLayout === 'adjacent';
const mapItems = () => isAdjacent() ? visibleItems().filter(item => item.day === activeDay) : visibleItems();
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
      if (isAdjacent()) left = Math.max(left, rightPanel.right - box.left + 12);
      else right = rightPanel.left - box.left - 12;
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
  for (const card of results.querySelectorAll('[data-item]')) {
    if (card.dataset.item === id) card.setAttribute('aria-current','true'); else card.removeAttribute('aria-current');
  }
  if (isAdjacent()) timelineController?.selectEvent(id);
  status.textContent = findItem(id)?.name || '合成底图';
}
function openPopup(id) {
  removePopup();
  const pin = pins.get(id);
  if (!pin || pin.hidden) return;
  popup = openReviewMapPopup({canvas:viewport,pin,item:findItem(id),safeBounds,panBy:(x,y) => {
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
  const routes = scene.route && !filter && items.length > 1 ? [{endpoints:true,evidence:'recorded',path}] : [];
  // UI-07's published abstract illustration. The sample does not use geographic or personal data.
  const terrain = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" fill="#dce7e6"/><path fill="#eef0e7" d="M0 0H100V60L83 69 72 56 65 73 53 68 47 81 35 72 22 84 14 79 0 95Z"/><path fill="none" stroke="white" stroke-width="1.1" d="M0 36 22 37 52 29 74 35 100 24M0 72 22 60 51 56 75 44 100 46M19 0 21 33 34 65M67 0 60 32 69 58 77 73"/></svg>';
  viewport.innerHTML = terrain + `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="示例路径"><g data-camera>${reviewRouteMarkup(routes)}</g></svg>`;
  root.querySelector('[data-legend]').innerHTML = reviewRouteLegend(routes);
  activateReviewRoutes(viewport,status);
  for (const item of items) {
    const pin = mapMarker(item,false,() => {select(item.id); openPopup(item.id);});
    pins.set(item.id,pin); viewport.append(pin);
  }
  updateMap();
}
function textElement(tag, className, text) {
  const element = document.createElement(tag); element.className = className; element.textContent = text; return element;
}
function showDetail(item, card) {
  returnCard = card; select(item.id); removePopup();
  const heading = detail.querySelector('#detail-title');
  heading.textContent = item.name;
  detail.querySelector('[data-detail-subtitle]').textContent = item.localName;
  detail.querySelector('[data-detail-image]').src = item.image;
  detail.querySelector('[data-detail-description]').textContent = item.description;
  list.hidden = true; detail.hidden = false;
  root.querySelector('.map-shell-content').setAttribute('aria-labelledby','detail-title');
  root.querySelector('.map-shell-content').scrollTop = 0;
  heading.focus({preventScroll:true});
  if (!wide.matches) heading.scrollIntoView({block:'start',behavior:'instant'});
}
function showList(restoreFocus = false) {
  list.hidden = isAdjacent(); detail.hidden = true; timeline.hidden = !isAdjacent();
  root.querySelector('.map-shell-content').setAttribute('aria-labelledby',isAdjacent() ? 'timeline-title' : 'results-title');
  if (restoreFocus) returnCard?.focus();
}
function renderTimeline() {
  const items = visibleItems();
  const dates = ['2027-04-09','2027-04-10','2027-04-11'];
  timelineRoot.replaceChildren();
  activeDay = 0;
  const days = dates.map((date,index) => ({id:String(index), date, shortLabel:date.slice(5).replace('-','/'), dayLabel:`第 ${index+1} 天`,
    events:items.filter(item => item.day === index).map(item => ({...item,placeId:item.id})), placeholder:'当天暂无记录'}));
  timelineController = mountTimeline(timelineRoot,{
    days,
    renderEvent(item,{select}) {
      return createTripCard({family:'media', category:item.category, title:item.name, subtitle:item.localName,
        detail:'合成记录', image:item.image, imageAlt:item.imageAlt}, {onLocate:select});
    },
    onDateChange(id) {
      activeDay = Number(id); selected = null; resetCamera(); status.textContent = '合成底图'; renderMap();
    },
    onEventSelect(item) {
      if (item.day !== activeDay) timelineController.selectDay(String(item.day),{move:false});
      select(item.placeId); locateSelected();
    }
  });
  timelineRoot.querySelector('.timeline-panel-body').append(photoCredit);
}
function renderContent() {
  showList();
  if (isAdjacent()) renderTimeline();
  else {timelineController = undefined; results.after(photoCredit); timelineRoot.replaceChildren(); renderList();}
}
function renderList() {
  results.replaceChildren();
  const items = visibleItems();
  root.querySelector('[data-count]').textContent = `共 ${items.length} 条记录`;
  for (const item of items) {
    const card = textElement('button','ui-card ui-card--compact-media',''); card.type = 'button'; card.dataset.item = item.id;
    const image = document.createElement('img'); image.className = 'ui-card-image'; image.src = item.image; image.alt = '';
    const body = textElement('span','ui-card-body',''); const header = textElement('span','ui-card-header','');
    header.append(textElement('strong','ui-card-title',item.name),textElement('span','ui-card-subtitle',item.localName));
    const tag = textElement('span','ui-label',item.category); tag.dataset.tone = 'strong';
    body.append(header,tag); card.append(image,body);
    card.addEventListener('click',() => showDetail(item,card)); results.append(card);
  }
}
function renderFilters() {
  const group = root.querySelector('[data-filters]'); group.replaceChildren();
  for (const category of ['',...new Set(scene.items.map(item => item.category))]) {
    const button = textElement('button','ui-button ui-filter-option',category || '全部'); button.type = 'button';
    button.setAttribute('aria-pressed',String(filter === category));
    button.addEventListener('click',() => {
      filter = category; selected = null; resetCamera(); renderContent(); renderMap();
      status.textContent = '合成底图';
      for (const option of group.children) option.setAttribute('aria-pressed',String(option === button)); updateMap();
    }); group.append(button);
  }
}
function switchScene(key) {
  scene = examples[key]; filter = ''; selected = null; returnCard = null; resetCamera();
  root.querySelector('#page-title').textContent = scene.title;
  root.querySelector('#page-subtitle').textContent = scene.subtitle;
  root.querySelector('#results-title').textContent = scene.listTitle;
  status.textContent = '合成底图';
  for (const button of root.querySelectorAll('[data-scene]')) {
    button.setAttribute('aria-pressed',String(button.dataset.scene === key));
  }
  renderFilters(); renderContent(); renderMap();
}
function switchLayout(layout) {
  root.dataset.mapLayout = layout;
  for (const button of root.querySelectorAll('[data-layout]')) button.setAttribute('aria-pressed',String(button.dataset.layout === layout));
  selected = null; returnCard = null; resetCamera(); status.textContent = '合成底图';
  renderContent(); renderMap();
  const url = new URL(location.href);
  if (layout === 'adjacent') url.searchParams.set('layout','adjacent'); else url.searchParams.delete('layout');
  history.replaceState(null,'',url);
}
function respondToWidth() {
  if (wide.matches) {filterBody.hidden = false; filterToggle.setAttribute('aria-expanded','true');}
  removePopup(); resetCamera(); updateMap();
}
root.querySelector('[data-back]').addEventListener('click',() => {removePopup(); showList(true);});
root.querySelector('[data-locate]').addEventListener('click',locateSelected);
root.querySelectorAll('[data-scene]').forEach(button => button.addEventListener('click',() => switchScene(button.dataset.scene)));
root.querySelectorAll('[data-layout]').forEach(button => button.addEventListener('click',() => switchLayout(button.dataset.layout)));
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
new ResizeObserver(() => {updateMap(); popup?.layout();}).observe(viewport);
const initialLayout = new URL(location.href).searchParams.get('layout');
respondToWidth(); switchScene('places');
if (initialLayout === 'adjacent') switchLayout('adjacent');

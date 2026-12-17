/* Two synthetic hosts exercising the same page slots and selection protocol. */
const pageShell = document.querySelector('#map-page');
const mapViewport = pageShell.querySelector('[data-map-viewport]');
const mapStatus = pageShell.querySelector('[data-map-status]');
const resultsList = pageShell.querySelector('[data-results]');
const navButtons = [...pageShell.querySelectorAll('[data-scene]')];

const scenes = {
  trip: {
    title: '已完成行程',
    summary: '合成回顾 · 从地图或列表查看沿途记录。',
    route: true,
    places: [
      {id:'west-station', name:'西港站', localName:'出发地 · 合成记录', pinCategory:'transport', point:[10,64],
        detail:'一条已记录的出发事件。详情可继续承载应用提供的交通卡或时间轴。'},
      {id:'bay-park', name:'海湾公园', localName:'景点 · 合成记录', image:'assets/unsplash-olympic.jpg', imageAlt:'公开山林示意照片', pinCategory:'sight', point:[56,46],
        detail:'合成的到访详情。事件内容及状态由行程应用组织。'},
      {id:'east-inn', name:'东岸旅馆', localName:'住宿 · 合成记录', pinCategory:'lodging', point:[91,25],
        detail:'合成的住宿详情。地图以地点 ID 定位，列表保留业务信息。'}
    ]
  },
  city: {
    title: '城市探索',
    summary: '为深圳试点验证页面结构，展示内容为合成地点。',
    route: false,
    places: [
      {id:'west-gallery', name:'西岸展馆', localName:'展馆 · 合成地点', pinCategory:'place', point:[11,29],
        detail:'探索详情可以放入开放时间、来源或专题链接。地点数据由探索应用提供。'},
      {id:'east-park', name:'东湾公园', localName:'景点 · 合成地点', pinCategory:'sight', point:[90,51],
        detail:'从地图或列表进入同一详情。地图工具栏保留在地图内。'},
      {id:'south-market', name:'南港市集', localName:'购物 · 合成地点', pinCategory:'shopping', point:[63,88],
        detail:'探索列表由应用提供。这里演示靠近画布下缘的点，以及从详情返回后的焦点。'}
    ]
  }
};

let activeScene = scenes.trip;
let selectedId = null;
let camera = {zoom:1, x:50, y:50};
let mapPopup;
const findPlace = id => activeScene.places.find(place => place.id === id);
const pins = new Map();

function renderDetails(id, detail) {
  const place = findPlace(id);
  detail.querySelector('[data-detail-heading]').textContent = place.name;
  detail.querySelector('[data-detail-subtitle]').textContent = place.localName;
  const body = document.createElement('p');
  body.className = 'ui-body-description';
  body.textContent = place.detail;
  detail.querySelector('[data-detail-body]').replaceChildren(body);
}

function selectPlace(id) {
  selectedId = id;
  for (const [key,pin] of pins) pin.setAttribute('aria-pressed', String(key === id));
  for (const entry of resultsList.querySelectorAll('button')) {
    if (entry.dataset.place === id) entry.setAttribute('aria-current','true');
    else entry.removeAttribute('aria-current');
  }
  const place = findPlace(id);
  mapStatus.textContent = place ? place.name + ' · 已选中' : '合成底图';
}

function safeMapBounds(box) {
  const toolbar = pageShell.querySelector('[data-map-toolbar]').getBoundingClientRect();
  const overlay = pageShell.querySelector('#content-section').getBoundingClientRect();
  const desktop = matchMedia('(min-width:1100px)').matches;
  return {
    left:desktop ? overlay.right-box.left+12 : 16,
    right:box.width-16,
    top:Math.max(16,toolbar.bottom-box.top+12),
    bottom:!desktop && overlay.height ? overlay.top-box.top-12 : box.height-72
  };
}

function updateCamera() {
  const cameraLayer = mapViewport.querySelector('[data-camera-layer]');
  const box = mapViewport.getBoundingClientRect();
  if (!cameraLayer || !box.width || !box.height) return;
  const safe = safeMapBounds(box);
  const offsetX = (safe.left+safe.right)/2;
  const offsetY = (safe.top+safe.bottom)/2;
  const scaleX = Math.max(0.2, (safe.right-safe.left-36)/100) * camera.zoom;
  const scaleY = Math.max(0.2, (safe.bottom-safe.top-36)/100) * camera.zoom;
  const projectX = x => offsetX+(x-camera.x)*scaleX;
  const projectY = y => offsetY+(y-camera.y)*scaleY;
  cameraLayer.ownerSVGElement.setAttribute('viewBox',`0 0 ${box.width} ${box.height}`);
  cameraLayer.setAttribute('transform',`translate(${offsetX} ${offsetY}) scale(${scaleX} ${scaleY}) translate(${-camera.x} ${-camera.y})`);
  for (const [id,pin] of pins) {
    const [x,y] = findPlace(id).point;
    const left = projectX(x);
    const top = projectY(y);
    pin.style.left = left + 'px';
    pin.style.top = top + 'px';
    pin.hidden = left < safe.left+14 || left > safe.right-14 || top < safe.top+14 || top > safe.bottom-14;
  }
  syncReviewRouteArrows(mapViewport);
  pageShell.querySelector('[data-zoom=in]').disabled = camera.zoom >= 2.4;
  pageShell.querySelector('[data-zoom=out]').disabled = camera.zoom <= 1;
  return {scaleX,scaleY};
}
function removeMapPopup() {
  mapPopup?.element.remove();
  mapPopup = undefined;
}
function openMapPopup(id) {
  removeMapPopup();
  const pin = pins.get(id);
  if (!pin || pin.hidden) return;
  mapPopup = openReviewMapPopup({
    canvas:mapViewport,pin,item:findPlace(id),safeBounds:safeMapBounds,
    panBy:(x,y)=>{
      const {scaleX,scaleY} = updateCamera();
      camera.x -= x/scaleX; camera.y -= y/scaleY;
      updateCamera();
    }
  });
}
function focusMap(id) {
  removeMapPopup();
  const place = findPlace(id);
  camera = {zoom:1.4,x:place.point[0],y:place.point[1]};
  updateCamera();
  openMapPopup(id);
}
const shell = mountMapPage(pageShell, {
  renderDetail:renderDetails,
  onSelection:selectPlace,
  onLocate:focusMap,
  onMapResize:()=>{ updateCamera();mapPopup?.layout(); },
  onViewChange:()=>{ removeMapPopup(); updateCamera(); }
});

function renderList() {
  for (const place of activeScene.places) {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-card';
    button.dataset.place = place.id;
    const title = document.createElement('strong');
    title.textContent = place.name;
    const description = document.createElement('span');
    description.className = 'ui-secondary-text';
    description.textContent = place.localName;
    button.append(title,description);
    button.addEventListener('click',()=>shell.select(place.id, {source:'list',trigger:button}));
    li.append(button);
    resultsList.append(li);
  }
}

function renderMap() {
  // Geometry is deliberately abstract and independent of the selected city.
  const routes = activeScene.route ? [{endpoints:true,evidence:'recorded',path:'M10 64 33 57 45 50 56 46 72 38 91 25'}] : [];
  const terrain = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect width="100" height="100" fill="#dce7e6"/><path fill="#eef0e7" d="M0 0H100V60L83 69 72 56 65 73 53 68 47 81 35 72 22 84 14 79 0 95Z"/><path fill="none" stroke="white" stroke-width="1.1" d="M0 36 22 37 52 29 74 35 100 24M0 72 22 60 51 56 75 44 100 46M19 0 21 33 34 65M67 0 60 32 69 58 77 73"/></svg>';
  mapViewport.innerHTML = terrain + `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="示例路线"><g data-camera-layer>${reviewRouteMarkup(routes)}</g></svg>`;
  activateReviewRoutes(mapViewport,mapStatus);
  for (const place of activeScene.places) {
    const pin = mapMarker(place,false,()=>{shell.select(place.id,{source:'map',trigger:pin});openMapPopup(place.id);});
    pin.dataset.place = place.id;
    pins.set(place.id,pin);
    mapViewport.append(pin);
  }
  updateCamera();
}

function switchScene(key) {
  removeMapPopup();
  activeScene = scenes[key];
  selectedId = null;
  camera = {zoom:1,x:50,y:50};
  pins.clear();
  resultsList.replaceChildren();
  pageShell.querySelector('[data-list-heading]').textContent = activeScene.title;
  pageShell.querySelector('[data-scene-description]').textContent = activeScene.summary;
  shell.reset();
  mapStatus.textContent = '合成底图';
  for (const button of navButtons) {
    if (button.dataset.scene === key) button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  }
  renderList();
  renderMap();
}

pageShell.querySelector('[data-map-toolbar]').addEventListener('click',event=>{
  const action = event.target.closest('[data-zoom]')?.dataset.zoom;
  if (!action) return;
  removeMapPopup();
  if (action === 'reset') camera = {zoom:1,x:50,y:50};
  else {
    const place = findPlace(selectedId);
    if (place) [camera.x,camera.y] = place.point;
    camera.zoom = Math.min(2.4, Math.max(1,camera.zoom * (action === 'in' ? 1.25 : 0.8)));
  }
  updateCamera();
});
for (const button of navButtons) button.addEventListener('click',()=>switchScene(button.dataset.scene));
switchScene('trip');

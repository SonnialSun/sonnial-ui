/* Synthetic fixture only. No network, map key, geocoder, or production data. */
const e = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const button = (text, action, id, attributes = '') => {
  const classes = attributes.includes('class=') ? '' : 'class="ui-button"';
  return `<button type="button" data-action="${action}" data-id="${id}" ${classes} ${attributes}>${text}</button>`;
};
const coverImage = () => '';
const escImg = () => '';
const thumbnailCredit = () => '';

const scene = document.querySelector('#scene');
const condition = document.querySelector('#condition');
const stage = document.querySelector('#map-sample');
const descriptions = {
  finished: '正式历史详情已实见：当天、全览、往返航线、底图、缩放、图例与地点小窗。',
  planning: '源码分支：计划路线、已安排航段、可核对的主要地点和空地图提示。',
  active: '源码分支：实际到访与计划路线并存；模式与范围分别选择。',
  coverage: '历史总览覆盖地图：复位、世界范围、区域着色与地区详情。底图几何为合成。',
  place: '地点详情分支：单个地点使用禁用标记；OpenFreeMap 详情图有 SDK 缩放控件。',
  atlas: '已在正式地区页点开「看地图」，看到了放大、缩小和复位。已核滇西北线路详情未出现这组控件。'
};
const airportA = {placeId: 'west-airport', name: '合成西港机场', localName: 'West Harbour Airport', pinCategory: 'airport', x: 22, y: 65};
const airportB = {placeId: 'east-airport', name: '合成东湾机场', localName: 'East Bay Airport', pinCategory: 'airport', x: 77, y: 50};
const park = {placeId: 'bay-park', name: '合成海湾公园', localName: 'Bay Park', image:'assets/unsplash-olympic.jpg', imageAlt:'公开山林示意照片', pinCategory: 'sight', x: 61, y: 70};
const lodging = {placeId: 'north-lodging', name: '合成北岸旅馆', pinCategory: 'lodging', x: 69, y: 58};
const mainPlace = {placeId: 'east-area', name: '合成东湾片区', pinCategory: 'destination', x: 89, y: 66};
const samples = [
  {flight: true, direction: 'out', endpoints:true, path: 'M22 65 Q43 34 77 50', arrowAt:0.38},
  {flight: true, direction: 'back', endpoints:true, path: 'M77 50 Q52 34 22 65', arrowAt:0.38},
  {name:'out', endpoints:true, evidence:'recorded', path:'M77 50 L74 61 65 63 61 70'},
  {name:'back', endpoints:true, evidence:'recorded', path:'M61 70 L55 60 36 59 22 65'},
  {planned:true, endpoints:true, path:'M61 70 Q71 58 89 66'},
  {planned:true, endpoints:false, path:'M22 65 Q35 30 61 70'}
];
let scope = 'day';
let mode = 'actual';
let provider = 'open';
let world = false;
let zoom = 1;
let pan = [0, 0];
let timelinePlaces;
let timelineRoutes;
let timelineSelectedPlace;

function mapLayers() {
  if (scope === 'flights') return samples.slice(0, 2);
  if (scene.value === 'planning' || (scene.value === 'active' && mode === 'plan')) {
    return scope === 'all' ? samples.filter(line => line.planned || line.flight) : [samples[4], samples[0]];
  }
  return scope === 'day' ? [samples[0], samples[2]] : samples.slice(0, 4);
}
function actionButton(text, action, value, pressed) {
  return button(text, action, value, `aria-pressed="${pressed}"`);
}
function zoomButtons(action = 'map-zoom') {
  return button('＋', action, 'in', 'class="ui-button ui-icon-button" aria-label="放大地图"')
    + button('−', action, 'out', 'class="ui-button ui-icon-button" aria-label="缩小地图"');
}
function legendAll() { return reviewRouteLegend(samples); }
function toolbar(routes, empty, failed) {
  const editing = scene.value === 'active';
  const modes = editing
    ? actionButton('实际到访', 'trip-map-mode', 'actual', mode === 'actual') + actionButton('计划路线', 'trip-map-mode', 'plan', mode === 'plan')
    : '';
  const ranges = actionButton('当天', 'map-scope', 'day', scope === 'day')
    + actionButton('全览', 'map-scope', 'all', scope === 'all')
    + actionButton('航段', 'map-scope', 'flights', scope === 'flights');
  const providerControl = empty ? '' : `<select class="ui-control map-provider" aria-label="选择底图" data-provider>
    <option value="amap" ${provider === 'amap' ? 'selected' : ''}>高德</option>
    <option value="open" ${provider === 'open' ? 'selected' : ''}>OpenFreeMap</option></select>`;
  const note = failed ? `<p class="ui-body-description" role="status">${provider === 'open' ? 'OpenFreeMap' : '高德'}暂时无法加载，可以切换底图。</p>` : '';
  return tripMapToolbar(`<div class="trips-actions route-layers" aria-label="地图范围">${modes}${ranges}</div>`,
    providerControl, empty || failed ? '' : `<div class="map-zoom">${zoomButtons()}</div>`, note + reviewRouteLegend(routes));
}
function shapeLayer(routes, coverage, atlas) {
  const paths = reviewRouteMarkup(routes);
  const areas = '<path class="coverage-area" data-area tabindex="0" role="button" aria-label="查看合成东湾地区" d="M49 41 65 27 82 31 91 63 74 77 57 69Z"/>';
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="抽象底图">
    <path fill="#eef0e7" d="M0 0H100V52L91 56 83 47 76 60 68 57 61 64 53 56 49 61 36 54 31 66 21 60 12 75 0 70Z"/>
    <g fill="none" stroke="#fff" stroke-width=".55">
      <path d="M0 50 22 36 46 43 62 36 82 41 100 32M0 25 29 17 51 24 69 17 98 23M13 0 19 35 32 61M69 0 73 19 82 41 87 51"/>
    </g>
    ${condition.value === 'complex' ? '<g stroke="#718987" opacity=".6" stroke-width=".5"><path d="M0 22H100m-100 9H100m-100 8H100m-100 8H100m-100 8H100m-100 8H100m-100 8H100M8 10v80m8-80v80m9-80v80m12-80v80m7-80v80m9-80v80m9-80v80m9-80v80m12-80v80m8-80v80"/></g>' : ''}
    ${coverage || atlas ? areas : ''}${paths}</svg>`;
}
function setCamera() {
  const layer = stage.querySelector('.map-layer');
  layer.style.transform = `translate(${pan[0]}px, ${pan[1]}px) scale(${zoom})`;
  syncReviewRouteArrows(layer);
}
function placeAt(element, x, y) {
  element.style.left = x + '%';
  element.style.top = y + '%';
}
function openPoint(pin, item, notify = true) {
  timelineSelectedPlace = item.placeId;
  if (notify) stage.dispatchEvent(new CustomEvent('trips-place-selected', {detail:{placeId:item.placeId}}));
  stage.querySelectorAll('.ui-map-pin[aria-pressed]').forEach(point => point.setAttribute('aria-pressed', String(point === pin)));
  stage.querySelector('.synthetic-popup')?.remove();
  const canvas = stage.querySelector('.synthetic-canvas');
  stage.reviewPopup = openReviewMapPopup({
    canvas,pin,item,
    panBy:(x,y)=>{pan = [pan[0]+x,pan[1]+y];setCamera();},
    safeBounds:box=>{
      const toolbarBottom = stage.querySelector('.map-toolbar')?.getBoundingClientRect().bottom ?? box.top;
      return {left:8,right:box.width-8,top:Math.max(8,toolbarBottom-box.top+8),bottom:box.height-8};
    }
  });
}

function regionClick(area) {
  area.classList.add('active');
  const canvas = stage.querySelector('.synthetic-canvas');
  canvas.querySelector('.review-popup')?.remove();
  const old = canvas.querySelector('.synthetic-popup');
  if (old) old.remove();
  const popup = document.createElement('div');
  popup.className = 'synthetic-popup region-popup';
  popup.innerHTML = mapPlacePopup({name: '地区详情', localName: '合成东湾地区'});
  canvas.append(popup);
  popup.querySelector('button').setAttribute('aria-label', '关闭区域详情');
  popup.querySelector('button').onclick = () => {
    popup.remove();
    area.classList.remove('active');
    const key = stage.querySelector('[data-key-selected]');
    if (key) key.hidden = true;
    area.focus();
  };
}
function render() {
  const type = scene.value;
  const coverage = type === 'coverage';
  const atlas = type === 'atlas';
  const single = type === 'place';
  const detail = !coverage && !atlas && !single;
  const empty = condition.value === 'empty' || timelinePlaces?.length === 0;
  const failed = condition.value === 'failure';
  const routes = detail && !empty
    ? timelineRoutes ? samples.filter(line => timelineRoutes.includes(mapRouteKind(line)) &&
      (scope !== 'flights' || line.flight)) : mapLayers()
    : [];
  let pins = single ? [park] : !detail ? [] : scope === 'flights' ? [airportA, airportB] : [airportA, airportB, park, lodging];
  if (detail && scope === 'all' && (type === 'planning' || (type === 'active' && mode === 'plan'))) pins.push(mainPlace);
  if (condition.value === 'edge') pins = pins.map((point, index) => index ? point : {...point, x: 96, y: 35});
  if (condition.value === 'overlap') pins = pins.map((point, index) => index === 1 ? {...point, x: pins[0].x, y: pins[0].y} : point);
  document.querySelector('#scene-note').textContent = descriptions[type];
  stage.classList.toggle('map-empty', empty || failed);
  stage.innerHTML = `<div class="map-frame"><div class="synthetic-canvas" role="region" aria-label="合成地图"><div class="map-layer"></div>
    <span class="ui-secondary-text map-sample-note ${type === 'planning' ? 'map-source-inset' : ''}">${type === 'planning' && scope === 'all' ? '主要地点 · 全览可见' : '合成底图'}</span>
    ${empty ? '<p class="ui-body-description map-stage-message">' + (type === 'planning' ? '当天暂无可定位的计划地点或已安排航段。' : '当天没有可显示的地点或路线。') + '</p>' : ''}
    ${failed && !detail ? '<div class="map-stage-message" role="status">地图暂时无法加载。' + (coverage ? button('重试', 'coverage-retry', '') : '') + '</div>' : ''}
    </div>${detail ? toolbar(routes, empty, failed) : ''}</div>`;
  const frame = stage.querySelector('.map-frame');
  const layer = stage.querySelector('.map-layer');
  layer.innerHTML = shapeLayer(routes, coverage, atlas);
  layer.insertAdjacentHTML('afterend','<p class="review-map-detail-status ui-secondary-text" role="status"></p>');
  activateReviewRoutes(layer,stage.querySelector('.review-map-detail-status'));
  if (!empty && !failed) {
    for (const item of pins) {
      const pin = mapMarker(item, single, () => openPoint(pin, item));
      pin.dataset.place = item.placeId;
      placeAt(pin, item.x, item.y);
      layer.append(pin);
    }

  }
  if (coverage || atlas) {
    const reset = button('复位', 'coverage-zoom', 'reset', 'class="ui-button" aria-label="恢复地图范围"');
    const controls = zoomButtons('coverage-zoom') + reset;
    if (coverage) {
      frame.insertAdjacentHTML('beforeend', `<div class="coverage-tools">${controls}${actionButton(world ? '返回示例地区' : '世界', 'coverage-scope', '', world)}</div>`);
      stage.insertAdjacentHTML('beforeend', `<div id="coverage-key" class="ui-secondary-text"><span><i style="--key-color:${world ? 'var(--atlas-world)' : 'var(--atlas-country)'}"></i>${world ? '世界' : '所选国家'}</span>
        ${world ? '<span><i style="--key-color:var(--atlas-country)"></i>到访过的国家</span>' : ''}
        <span><i style="--key-color:var(--atlas-visited)"></i>到访过的地区</span><span hidden data-key-selected><i style="--key-color:var(--atlas-selected)"></i>当前选中</span></div>`);
    } else stage.insertAdjacentHTML('beforeend', `<div class="atlas-controls">${controls}</div>`);
    const area = layer.querySelector('[data-area]');
    if (coverage) {
      area.addEventListener('pointerenter', () => {
        layer.insertAdjacentHTML('afterend', '<div class="ui-card trip-coverage-tooltip synthetic-tooltip" role="tooltip">合成东湾地区</div>');
      });
      area.addEventListener('pointerleave', () => stage.querySelector('.synthetic-tooltip')?.remove());
    }
    const revealRegion = () => {
      regionClick(area);
      const key = stage.querySelector('[data-key-selected]');
      if (key) key.hidden = false;
    };
    area.addEventListener('click', revealRegion);
    area.addEventListener('keydown', event => {
      if (!['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      revealRegion();
    });
  }
  if (single && !empty && !failed) frame.insertAdjacentHTML('beforeend', `<div class="coverage-tools">${zoomButtons()}</div>`);
  setCamera();
  markTimelinePlace();
}

stage.addEventListener('click', event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const {action, id} = control.dataset;
  if (action === 'toggle-map-size') {
    const full = stage.dataset.mapSize !== 'full';
    stage.dataset.mapSize = full ? 'full' : 'preview';
    control.setAttribute('aria-label', full ? '退出全屏地图' : '最大化地图');
    control.title = control.getAttribute('aria-label');
    return;
  }
  if (action === 'map-zoom' || action === 'coverage-zoom') {
    stage.querySelector('.review-popup')?.remove();
    stage.querySelector('.synthetic-popup')?.remove();
    if (id === 'reset') { zoom = 1; pan = [0,0]; }
    else zoom = Math.max(0.7, Math.min(2.2, zoom * (id === 'in' ? 1.2 : 1 / 1.2)));
    setCamera();
    return;
  }
  if (action === 'trip-map-mode') mode = id;
  if (action === 'map-scope') scope = id;
  if (action === 'coverage-scope') world = !world;
  if (action === 'coverage-retry') condition.value = 'normal';
  zoom = 1;
  pan = [0,0];
  const strip = stage.querySelector('.map-toolbar-controls');
  const scroll = strip?.scrollLeft ?? 0;
  render();
  const newStrip = stage.querySelector('.map-toolbar-controls');
  if (newStrip) newStrip.scrollLeft = scroll;
  stage.querySelector(`[data-action="${action}"][data-id="${id}"]`)?.focus({preventScroll: true});
});
stage.addEventListener('change', event => {
  if (!event.target.matches('[data-provider]')) return;
  provider = event.target.value;
  if (condition.value === 'failure') condition.value = 'normal';
  render();
  stage.querySelector('[data-provider]').focus({preventScroll: true});
});
let drag;
stage.addEventListener('pointerdown', event => {
  if (event.target.closest('button,select,.synthetic-popup,.review-popup,[data-area],.review-route-hit') || !event.target.closest('.synthetic-canvas')) return;
  event.target.setPointerCapture(event.pointerId);
  drag = {x: event.clientX - pan[0], y: event.clientY - pan[1]};
  stage.querySelector('.review-popup')?.remove();
  stage.querySelector('.synthetic-popup')?.remove();
});
stage.addEventListener('pointermove', event => {
  if (!drag) return;
  pan = [event.clientX - drag.x, event.clientY - drag.y];
  setCamera();
});
for (const name of ['pointerup','pointercancel']) stage.addEventListener(name, () => { drag = undefined; });
for (const picker of [scene, condition]) picker.addEventListener('change', () => {
  scope = 'day'; mode = 'actual'; zoom = 1; pan = [0,0]; stage.dataset.mapSize = 'preview'; render();
});
function renderMapComparison() {
  if (!document.querySelector('#toolbar-comparison')) return;
  document.querySelector('#toolbar-comparison').innerHTML = '<div class="pin-comparison" inert>'
  + [button('当天','sample','', 'aria-pressed="true"'), button('全览','sample','', 'aria-pressed="false"'),
    button('＋','sample','', 'class="ui-button ui-icon-button" aria-label="放大地图外观"')].join('')
  + '</div>';
const pinExamples = document.querySelector('#pin-comparison');
for (const kind of Object.keys(timelineCategories)) {
  const wrapper = document.createElement('span');
  const label = timelineCategories[kind][0];
  wrapper.append(mapMarker({name: '样式对照', pinCategory: kind}, true), label);
  pinExamples.append(wrapper);
}
document.querySelector('#line-comparison').innerHTML = legendAll();
}
function markTimelinePlace() {
  for (const pin of stage.querySelectorAll('.ui-map-pin[data-place]')) {
    pin.hidden = Boolean(timelinePlaces && !timelinePlaces.includes(pin.dataset.place));
    pin.setAttribute('aria-pressed', String(pin.dataset.place === timelineSelectedPlace));
  }
}
function setTimelineMapPlaces(ids, routes = []) {
  timelinePlaces = ids;
  timelineRoutes = routes;
  timelineSelectedPlace = undefined;
  scope = 'day';
  zoom = 1;
  pan = [0, 0];
  render();
}
function selectTimelineMapPlace(placeId) {
  const pin = [...stage.querySelectorAll('.ui-map-pin:not([hidden])')].find(el => el.dataset.place === placeId);
  const item = [airportA, airportB, park, lodging, mainPlace].find(el => el.placeId === placeId);
  if (!pin || !item) return false;
  openPoint(pin,item,false);
  return true;
}
renderMapComparison();
render();

window.addEventListener('resize',()=>{syncReviewRouteArrows(stage);stage.reviewPopup?.layout();});

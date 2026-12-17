// Trips before3/app.js: map toolbar, marker, legend and popup fragments.
const timelineCategories={
  destination:['主要地点','<path d="M5 22V3h14l-3 5 3 5H5"/>'],
  airport:['机场','<path d="m2 16 9-4V5a1 1 0 0 1 2 0v7l9 4v2l-9-2v3l2 1v2l-3-1-3 1v-2l2-1v-3l-9 2z"/>'],
  transport:['交通','<path d="M3 16v-4l2-5h14l2 5v4H3Zm2 0v2m14-2v2M3 12h18"/><path d="M7 14h1m8 0h1"/>'],
  residence:['固定住所','<path d="m3 10 9-7 9 7v10H3zM9 20v-6h6v6"/>'],
  lodging:['住宿','<path d="M3 19V6m18 13v-6a2 2 0 0 0-2-2h-8v6M3 17h18M3 13h8"/><circle cx="7" cy="10" r="2"/>'],
  food:['餐饮','<path d="M5 3v6a2 2 0 0 0 4 0V3M7 3v18m10 0V3c-3 2-4 6-4 9h4"/>'],
  sight:['景点','<path d="m3 19 6-10 4 5 3-4 5 9H3Z"/><circle cx="17" cy="5" r="2"/>'],
  shopping:['购物','<path d="M5 8h14l1 12H4L5 8Zm4 0V6a3 3 0 1 1 6 0v2"/>'],
  place:['地点','<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2"/>']
};

function tripMapSizeButton() {
  return button('<svg class="map-enter-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/></svg>'
    +'<svg class="map-exit-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5"/></svg>',
    'toggle-map-size','','class="map-size-toggle ui-button ui-icon-button" aria-label="最大化地图" title="最大化地图"');
}
function tripMapToolbar(scope,provider='',zoom='',status='') {
  return '<div class="map-toolbar"><div class="map-toolbar-controls" role="group" aria-label="地图工具栏">'
    +scope+provider+zoom+tripMapSizeButton()+'</div>'
    +(status?'<div class="map-toolbar-notes">'+status+'</div>':'')+'</div>';
}

function mapMarker(item,single,select) {
  const marker=document.createElement('button');
  marker.type='button';
  marker.className='ui-map-pin';
  const [type,icon]=timelineCategories[item.pinCategory||'place'];
  marker.innerHTML='<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+icon+'</svg>';
  const label=type+'，'+item.name;
  marker.setAttribute('aria-label',label);
  marker.title=label;
  if (single) marker.disabled=true;
  else {
    marker.setAttribute('aria-pressed','false');
    marker.addEventListener('click',select);
  }
  return marker;
}
const mapRoutePatterns={
  out:{label:'去程',dash:[]},
  back:{label:'返程',dash:[]},
  'flight-out':{label:'去程航线',dash:[8,6]},
  'flight-back':{label:'返程航线',dash:[8,6]},
  inferred:{label:'示意连线',dash:[2,4]},
  planned:{label:'规划顺序示意',dash:[5,4]}
};
const mapRouteKind=route=>route.planned?'planned':route.flight?'flight-'+(route.direction||'out'):route.name==='back'?'back':'out';
function mapRoutePaint(kind,container) {
  const tokens=getComputedStyle(container);
  const widthToken=kind==='inferred'?'--ui-map-route-inferred-width':'--ui-map-route-width';
  return {
    color:tokens.getPropertyValue('--ui-map-route-'+kind).trim(),
    width:Number(tokens.getPropertyValue(widthToken)),
    dash:mapRoutePatterns[kind].dash
  };
}
function mapRouteKey(lines) {
  const kinds=new Set(lines.map(mapRouteKind));
  if (!kinds.size) return '';
  return '<div class="ui-map-route-key" role="group" aria-label="路线图例">'
    +[...kinds].map(kind=>'<span data-route="'+kind+'"><svg viewBox="0 0 24 10" aria-hidden="true"><line x1="0" y1="5" x2="24" y2="5"/></svg>'+(kind==='flight-out'&&lines.some(l=>l.flight&&!l.direction)?'航段示意':mapRoutePatterns[kind].label)+'</span>').join('')
    +'</div>';
}
function flightDirectionMarker(route) {
  const mid=Math.floor(route.geometry.length/2);
  const [lng,lat]=route.geometry[mid-1], [nextLng,nextLat]=route.geometry[mid+1];
  const dx=((nextLng-lng+540)%360)-180;
  const angle=Math.atan2(lat-nextLat,dx*Math.cos(lat*Math.PI/180))*180/Math.PI;
  const element=document.createElement('span');
  element.className='ui-map-direction';
  element.dataset.route=mapRouteKind(route);
  element.setAttribute('aria-hidden','true');
  element.innerHTML='<svg viewBox="0 0 20 20" width="19" height="19" style="rotate:'+angle+'deg" aria-hidden="true">'
    +'<path d="M4 10h11m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return {element,position:route.geometry[mid]};
}
function mapPlacePopup(item) {
  const cover=coverImage(item.cover,item.name);
  const photo=cover||escImg(item.image).replace('alt="测试照片"','alt="到访照片"');
  const image=photo.replace('<img ', '<img class="ui-card-image" ');
  return '<article class="ui-card ui-map-popup">'+image+'<div class="ui-card-body">'
    +'<div class="ui-card-heading"><div class="ui-card-header"><strong class="ui-card-title">'+e(item.name)+'</strong>'
    +(item.localName&&item.localName!==item.name?'<p class="ui-card-subtitle">'+e(item.localName)+'</p>':'')+'</div>'
    +'<button type="button" class="ui-button ui-icon-button ui-icon-button--bare ui-map-popup-close" aria-label="关闭地点信息">'
    +'<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div>'
    +(cover?thumbnailCredit(item.cover):'')+'</div></article>';
}

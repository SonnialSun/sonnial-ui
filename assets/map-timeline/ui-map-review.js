/* Candidate presentation. The application supplies verified endpoints, geometry and the camera adapter. */
function reviewLineKind(route) {
  return route.endpoints !== true || !route.path ? '' : route.evidence === 'recorded' ? 'recorded' : 'estimated';
}

function reviewRouteMarkup(routes) {
  return routes.filter(reviewLineKind).map((route, index) => {
    const kind = reviewLineKind(route);
    const label = kind === 'recorded' ? '有依据的路径' : '端点示意';
    return `<g class="review-route" data-line-type="${kind}" data-arrow-at="${route.arrowAt ?? 0.5}">
      <path class="review-route-halo" d="${route.path}" vector-effect="non-scaling-stroke"/>
      <path class="review-route-visible" d="${route.path}" vector-effect="non-scaling-stroke"/>
      <path class="review-route-hit" d="${route.path}" vector-effect="non-scaling-stroke" role="button" tabindex="0" aria-label="${label} ${index + 1}"/>
      <g class="review-route-arrow" aria-hidden="true"><foreignObject x="-10" y="-10" width="20" height="20"><div class="review-direction-disc" xmlns="http://www.w3.org/1999/xhtml"></div></foreignObject><path d="M-4 0h8m-3-3 3 3-3 3"/></g>
    </g>`;
  }).join('');
}

function reviewRouteLegend(routes) {
  const kinds = new Set(routes.map(reviewLineKind).filter(Boolean));
  return kinds.size ? '<div class="ui-map-route-key" role="group" aria-label="路线图例">' +
    [...kinds].map(kind => `<span data-line-type="${kind}"><svg viewBox="0 0 24 10" aria-hidden="true"><line class="review-legend-line" x1="0" y1="5" x2="24" y2="5"/></svg>${kind === 'recorded' ? '有依据的路径' : '端点示意'}</span>`).join('') + '</div>' : '';
}

function syncReviewRouteArrows(root) {
  for (const route of root.querySelectorAll('.review-route')) {
    const path = route.querySelector('.review-route-visible');
    const arrow = route.querySelector('.review-route-arrow');
    const matrix = path.getScreenCTM();
    if (!matrix?.a || !matrix.d) continue;
    const length = path.getTotalLength();
    const at = length * Number(route.dataset.arrowAt);
    const position = path.getPointAtLength(at);
    const before = path.getPointAtLength(Math.max(0, at - 0.12));
    const after = path.getPointAtLength(Math.min(length, at + 0.12));
    const degrees = Math.atan2((after.y - before.y)*matrix.d, (after.x - before.x)*matrix.a)*180/Math.PI;
    arrow.setAttribute('transform', `translate(${position.x} ${position.y}) scale(${1/matrix.a} ${1/matrix.d}) rotate(${degrees})`);
  }
}

function activateReviewRoutes(root, status) {
  for (const hit of root.querySelectorAll('.review-route-hit')) {
    const activate = () => {status.textContent = hit.getAttribute('aria-label');};
    hit.addEventListener('click',activate);
    hit.addEventListener('keydown',event=>{
      if (!['Enter',' '].includes(event.key)) return;
      event.preventDefault();
      activate();
    });
  }
}

const reviewMapPopups = new WeakMap();
const reviewPopupCanvases = new WeakSet();
let reviewPopupId = 0;

function closeReviewMapPopup(canvas,{restoreFocus = false} = {}) {
  const previous = reviewMapPopups.get(canvas);
  if (!previous) return;
  reviewMapPopups.delete(canvas);
  previous.element.remove();
  previous.pin.removeAttribute('aria-describedby');
  if (previous.describedBy) previous.pin.setAttribute('aria-describedby',previous.describedBy);
  if (restoreFocus && previous.pin.isConnected) previous.pin.focus({preventScroll:true});
}

function bindReviewPopupDismissal(canvas) {
  if (reviewPopupCanvases.has(canvas)) return;
  reviewPopupCanvases.add(canvas);
  canvas.addEventListener('click',event=>{
    if (!event.target.closest('.ui-map-pin,.review-popup')) closeReviewMapPopup(canvas);
  });
  canvas.addEventListener('keydown',event=>{
    if (event.key !== 'Escape' || !reviewMapPopups.get(canvas)?.element.isConnected) return;
    event.preventDefault();
    closeReviewMapPopup(canvas,{restoreFocus:true});
  });
}

function openReviewMapPopup({canvas,pin,item,panBy,safeBounds}) {
  const previous = reviewMapPopups.get(canvas);
  const toggle = previous?.element.isConnected && previous.pin === pin;
  closeReviewMapPopup(canvas,{restoreFocus:toggle});
  if (toggle) return;
  bindReviewPopupDismissal(canvas);
  const popup = document.createElement('article');
  popup.className = 'ui-card review-popup';
  popup.id = 'ui-map-preview-'+(++reviewPopupId);
  const content = document.createElement('div');
  content.className = 'review-popup-content';
  const media = document.createElement('div');
  media.className = 'ui-card-image review-popup-media';
  function placeholder() {
    media.classList.add('ui-card-image-placeholder');
    media.textContent = '暂无照片';
  }
  if (item.image) {
    const image = document.createElement('img');
    image.src = item.image;
    image.alt = item.imageAlt || '';
    image.addEventListener('error',placeholder,{once:true});
    media.append(image);
  } else placeholder();
  const copy = document.createElement('div');
  copy.className = 'ui-card-header review-popup-copy';
  const title = document.createElement('h3');
  title.className = 'ui-card-title';
  title.textContent = item.name;
  copy.append(title);
  if (item.localName) {
    const subtitle = document.createElement('p');
    subtitle.className = 'ui-card-subtitle';
    subtitle.textContent = item.localName;
    copy.append(subtitle);
  }
  content.append(media);
  popup.append(content,copy);
  canvas.append(popup);
  const describedBy = pin.getAttribute('aria-describedby');
  pin.setAttribute('aria-describedby',[describedBy,popup.id].filter(Boolean).join(' '));

  function layout() {
    if (!popup.isConnected || !pin.isConnected) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const safe = safeBounds(box);
    const anchor = pin.getBoundingClientRect();
    const radius = anchor.width / 2;
    const style = getComputedStyle(popup);
    const tipLength = parseFloat(style.getPropertyValue('--review-tip-length'));
    const tipHalfWidth = parseFloat(style.getPropertyValue('--review-tip-half-width'));
    const cornerRadius = parseFloat(style.borderTopLeftRadius);
    const clamp = (value, lower, upper) => Math.max(lower, Math.min(upper, value));
    popup.style.setProperty('--review-popup-max', Math.max(0,safe.right-safe.left)+'px');
    popup.style.setProperty('--review-popup-max-height', Math.max(0,safe.bottom-safe.top-2*radius-tipLength)+'px');

    const x = anchor.left + radius - box.left;
    const y = anchor.top + anchor.height/2 - box.top;
    const edge = Math.max(radius,Math.min(popup.offsetWidth/2,cornerRadius+tipHalfWidth));
    const fitX = clamp(x,safe.left+edge,safe.right-edge);
    const aboveMin = safe.top + popup.offsetHeight + tipLength + radius;
    const belowMax = safe.bottom - popup.offsetHeight - tipLength - radius;
    const above = y >= aboveMin || (y > belowMax && y >= (safe.top+safe.bottom)/2);
    const fitY = above ? clamp(y,aboveMin,safe.bottom-radius) : clamp(y,safe.top+radius,belowMax);
    if (fitX !== x || fitY !== y) panBy(fitX-x,fitY-y);

    const moved = pin.getBoundingClientRect();
    const centerX = moved.left+moved.width/2-box.left;
    const centerY = moved.top+moved.height/2-box.top;
    const left = clamp(centerX-popup.offsetWidth/2,safe.left,safe.right-popup.offsetWidth);
    popup.dataset.placement = above ? 'above' : 'below';
    popup.style.left = left+'px';
    popup.style.top = (above
      ? centerY-moved.height/2-tipLength-popup.offsetHeight
      : centerY+moved.height/2+tipLength)+'px';
    popup.style.setProperty('--review-tip-x',(centerX-left)+'px');
  }
  layout();
  pin.focus({preventScroll:true});
  const entry = {element:popup,pin,describedBy,layout};
  reviewMapPopups.set(canvas,entry);
  return entry;
}

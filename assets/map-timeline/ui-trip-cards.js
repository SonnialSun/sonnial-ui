/* Shared card renderers based on the existing route card and side-image card layouts. */
function tripCardElement(tag, css, text) {
  const element = document.createElement(tag);
  if (css) element.className = css;
  if (text) element.textContent = text;
  return element;
}

function tripCardIcon(path) {
  const template = document.createElement('template');
  template.innerHTML = '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>';
  return template.content.firstElementChild;
}

const tripCardPlane = 'm2 16 9-4V5a1 1 0 0 1 2 0v7l9 4v2l-9-2v3l2 1v2l-3-1-3 1v-2l2-1v-3l-9 2z';
const tripCardRail = 'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Zm-3 8h16M8 15h1m6 0h1M8 18l-3 3m11-3 3 3';
const tripCardLocate = 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM12 7v6m-3-3h6';

function tripCardEndpoint(label, point, css, showCode = false) {
  const element = tripCardElement('div', css);
  element.append(tripCardElement('span', 'ui-body-description', label));
  if (point?.code && showCode) element.append(tripCardElement('strong', '', point.code));
  element.append(tripCardElement('div', '', [point?.name,point?.terminal].filter(Boolean).join(' ') || '待安排'));
  if (point?.time) {
    const time = tripCardElement('time', 'ui-secondary-text', [point.date,point.time,point.zone].filter(Boolean).join(' · '));
    time.dateTime = point.date ? point.date + 'T' + point.time : point.time;
    element.append(time);
  }
  return element;
}

function createTripCard(data, {onLocate} = {}) {
  const flight = data.family === 'flight';
  const transport = data.family === 'transport';
  const routeCard = flight || transport;
  const routeIcon = flight ? tripCardPlane : tripCardRail;
  if (!flight && !transport && data.family !== 'media') throw new TypeError('Unknown trip card family');
  const article = tripCardElement('article', 'ui-card ' + (routeCard ? 'ui-flight-card' : 'ui-card--media'));
  article.dataset.cardFamily = data.family;
  article.dataset.eventCategory = data.category;
  article.setAttribute('aria-current','false');

  const heading = tripCardElement('div', routeCard ? 'ui-flight-card-heading' : 'ui-card-heading');
  const titles = tripCardElement('div', 'ui-card-header');
  titles.append(tripCardElement('h4', 'ui-card-title', data.title));
  const subtitle = [data.state, data.subtitle].filter(Boolean).join(' · ');
  if (subtitle) titles.append(tripCardElement('p','ui-card-subtitle',subtitle));
  heading.append(titles);
  let locate;
  if (onLocate) {
    locate = tripCardElement('button','ui-button ui-button--text ui-button--with-icon ' + (flight ? 'ui-flight-card-action' : 'ui-card-locate'));
    locate.type = 'button';
    locate.setAttribute('aria-label','在地图定位'+data.title);
    locate.setAttribute('aria-pressed','false');
    locate.append(tripCardIcon(flight ? tripCardPlane : tripCardLocate),tripCardElement('span','',flight ? '查看航段' : '定位'));
    locate.addEventListener('click',onLocate);
    if (routeCard) heading.append(locate);
  }

  const body = tripCardElement('div','ui-card-body');
  const copy = tripCardElement('div', data.family === 'media' ? 'ui-card-media-copy' : 'ui-stack');
  if (data.detail) copy.append(tripCardElement('p','ui-body-description',data.detail));

  if (routeCard) {
    article.append(heading);
    if (!data.arrivalOnly) {
      const route = tripCardElement('div','ui-flight-card-route');
      route.append(tripCardEndpoint('出发',data.departure,'ui-flight-card-endpoint',true), tripCardIcon(routeIcon),
        tripCardEndpoint('抵达',data.arrival,'ui-flight-card-endpoint',true));
      article.append(route);
    } else article.append(tripCardEndpoint('抵达',data.arrival,'ui-flight-card-endpoint',true));
    if (data.operator || data.number) {
      const operator = tripCardElement('div','ui-flight-card-operator');
      operator.append(tripCardElement('span','ui-flight-card-brand',data.operator),tripCardElement('strong','',data.number));
      article.append(operator);
    }
    article.append(copy);
  } else {
    body.append(heading);
    body.append(copy);
    let footer;
    if (locate) {
      footer = tripCardElement('div','ui-card-footer');
      const actions = tripCardElement('div','ui-card-actions');
      actions.append(locate);
      footer.append(actions);
    }
    const layout = tripCardElement('div','ui-card-media-layout');
    const photo = tripCardElement('div','ui-card-photo');
    if (data.image) {
      const image = tripCardElement('img','ui-card-image');
      image.src = data.image;
      image.alt = data.imageAlt || '';
      image.addEventListener('error',()=>image.replaceWith(tripCardElement('div','ui-card-image ui-card-image-placeholder','暂无照片')), {once:true});
      photo.append(image);
    } else {
      photo.append(tripCardElement('div','ui-card-image ui-card-image-placeholder','暂无照片'));
    }
    const badge = tripCardElement('span','ui-label ui-card-type',data.category);
    badge.dataset.tone = 'strong';
    photo.append(badge);
    layout.append(photo,body);
    if (footer) layout.append(footer);
    article.append(layout);
  }

  return {
    element:article,
    setSelected(selected) {
      article.setAttribute('aria-current',String(selected));
      locate?.setAttribute('aria-pressed',String(selected));
    }
  };
}

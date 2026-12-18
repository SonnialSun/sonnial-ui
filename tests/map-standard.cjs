const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const base = new URL(process.env.UI_TEST_URL || 'http://127.0.0.1:8000/');

async function checkPopup(page, container, pin, withPhoto) {
  const popup = container.locator('.review-popup');
  await popup.waitFor();
  if (withPhoto) await popup.locator('img').evaluate(image=>image.decode());
  const geometry = await popup.evaluate((card, expectedPhoto) => {
    const marker = card.parentElement.querySelector('.ui-map-pin[aria-pressed="true"]');
    const image = card.querySelector('.review-popup-media');
    const position = card.dataset.placement;
    const box = card.getBoundingClientRect();
    const anchor = marker.getBoundingClientRect();
    const photo = image.getBoundingClientRect();
    const style = getComputedStyle(card);
    const tip = getComputedStyle(card,'::after');
    const probe = document.createElement('article');
    probe.className = 'ui-card';
    card.parentElement.append(probe);
    const padding = getComputedStyle(probe).paddingTop;
    probe.remove();
    const expectedX = anchor.left + anchor.width/2;
    const expectedY = position === 'above' ? anchor.top : anchor.bottom;
    const actualX = box.left + parseFloat(style.getPropertyValue('--review-tip-x'));
    const actualY = position === 'above' ? box.bottom + parseFloat(tip.borderTopWidth) : box.top - parseFloat(tip.borderBottomWidth);
    return {
      position, pointError: [Math.abs(actualX-expectedX),Math.abs(actualY-expectedY)],
      gap: position === 'above' ? anchor.top-box.bottom : box.top-anchor.bottom,
      cardPad: style.paddingTop, padding,
      photoInsets:[photo.left-box.left,box.right-photo.right,photo.top-box.top],
      expectedInset:parseFloat(padding)+parseFloat(style.borderTopWidth),
      ratio:photo.width/photo.height,
      hasPhoto: Boolean(image.querySelector('img')) === expectedPhoto,
      actions:card.querySelectorAll("button,a,input,[role=button]").length,
      placeholder: image.classList.contains('ui-card-image-placeholder'),
      pinVisible: marker.contains(document.elementFromPoint(expectedX,anchor.top+anchor.height/2)),
      noHorizontalOverflow: card.scrollWidth <= card.clientWidth,
      insideMap: box.left >= card.parentElement.getBoundingClientRect().left-1 &&
        box.right <= card.parentElement.getBoundingClientRect().right+1 &&
        box.top >= card.parentElement.getBoundingClientRect().top-1 &&
        box.bottom <= card.parentElement.getBoundingClientRect().bottom+1
    };
  },withPhoto);
  assert(geometry.pointError.every(error=>error<1.1),JSON.stringify(geometry));
  assert(geometry.gap>0 && geometry.pinVisible,JSON.stringify(geometry));
  assert.equal(geometry.cardPad,geometry.padding);
  assert(geometry.photoInsets.every(inset=>Math.abs(inset-geometry.expectedInset)<1.1),JSON.stringify(geometry));
  assert(Math.abs(geometry.ratio-16/9)<0.025,JSON.stringify(geometry));
  assert(geometry.hasPhoto && geometry.placeholder===!withPhoto);
  assert.equal(geometry.actions,0);
  assert(geometry.insideMap && geometry.noHorizontalOverflow,JSON.stringify(geometry));
  const toolbar = page.locator('#map-sample .map-toolbar:visible, [data-tools]:visible');
  const toolbarBounds = await toolbar.boundingBox();
  const popupBounds = await popup.boundingBox();
  assert(popupBounds.y>=toolbarBounds.y+toolbarBounds.height-1);
  assert(await pin.evaluate(element=>element.getAttribute('aria-describedby')===element.ownerDocument.querySelector('.review-popup').id));
  await pin.press('Escape');
  assert.equal(await popup.count(),0);
  assert(await pin.evaluate(element=>element===document.activeElement && !element.hasAttribute('aria-describedby')));
  return geometry.position;
}

async function dismissOnBlank(page,canvas,width) {
  const point = await canvas.evaluate(element=>{
    const box = element.getBoundingClientRect();
    for(let y=Math.max(0,box.top)+8;y<Math.min(innerHeight,box.bottom)-8;y+=12) {
      for(let x=Math.max(0,box.left)+8;x<Math.min(innerWidth,box.right)-8;x+=12) {
        const hit = document.elementFromPoint(x,y);
        if (hit && element.contains(hit) &&
          !hit.closest('button,a,.review-popup,.review-route-hit,.map-sample-note,.review-map-detail-status')) return {x,y};
      }
    }
    throw new Error('no visible blank map point');
  });
  if(width<800) await page.touchscreen.tap(point.x,point.y);
  else await page.mouse.click(point.x,point.y);
  assert.equal(await canvas.locator('.review-popup').count(),0);
}

async function verify(engine,width) {
  const browser = await engine.launch(engine===chromium ? {channel:'chrome'} : {});
  try {
    const page = await browser.newPage({viewport:{width,height:800},isMobile:width<800,hasTouch:width<800});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(new URL('maps.html',base).href);
    const stage = page.locator('#map-sample');
    await stage.scrollIntoViewIfNeeded();
    const routes = await stage.locator('.review-route-visible').evaluateAll(lines=>lines.map(line=>{
      const style=getComputedStyle(line);
      return {color:style.stroke,width:style.strokeWidth,kind:line.parentElement.dataset.lineType,
        textColor:getComputedStyle(document.body).getPropertyValue('--ui-text').trim()};
    }));
    assert.equal(routes.length,2);
    assert(routes.every(route=>route.color==='rgb(23, 24, 26)' && route.textColor==='#17181a'));
    assert.deepEqual(routes.map(route=>[route.kind,route.width]),[['estimated','2px'],['recorded','2.5px']]);
    const glyphs = page.locator('#pin-comparison .ui-map-pin .ui-icon');
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('#pin-comparison .ui-map-pin use')).every(use=>use.getBBox().width>0));
    const icons = await glyphs.evaluateAll(list=>list.map(icon=>{
      const rect = icon.getBoundingClientRect();
      const pin = icon.closest('.ui-map-pin').getBoundingClientRect();
      const style = getComputedStyle(icon);
      const use = icon.querySelector('use');
      return {symbol:use.getAttribute('href').split('#')[1],size:[rect.width,rect.height],
        center:[rect.left+rect.width/2-pin.left-pin.width/2,rect.top+rect.height/2-pin.top-pin.height/2],
        stroke:style.strokeWidth,cap:style.strokeLinecap,join:style.strokeLinejoin,bounds:use.getBBox().width};
    }));
    assert.deepEqual(icons.map(icon=>icon.symbol),['flag','plane','car','home','bed','utensils','sight','shopping-bag','location']);
    assert(icons.every(icon=>icon.size[0]===20 && icon.size[1]===20 && icon.center.every(value=>Math.abs(value)<0.6) &&
      icon.stroke==='1.75px' && icon.cap==='round' && icon.join==='round' && icon.bounds>0),JSON.stringify(icons));
    const park = stage.getByRole('button',{name:/合成海湾公园/});
    const sizes = await park.evaluate(pin=>({width:pin.getBoundingClientRect().width,height:pin.getBoundingClientRect().height,background:getComputedStyle(pin).backgroundColor}));
    assert.deepEqual(sizes,{width:32,height:32,background:'rgb(255, 255, 255)'});
    await park.click();
    assert.equal(await park.getAttribute('aria-pressed'),'true');
    assert.equal(await park.evaluate(pin=>getComputedStyle(pin).backgroundColor),'rgb(23, 24, 26)');
    assert.equal(await park.locator('.ui-icon').evaluate(icon=>getComputedStyle(icon).stroke),'rgb(255, 255, 255)');
    const first = await checkPopup(page,stage,park,true);
    await park.click();
    await dismissOnBlank(page,stage.locator('.synthetic-canvas'),width);
    await park.click();
    await park.click();
    assert.equal(await stage.locator('.review-popup').count(),0);
    await park.click();
    const next = stage.getByRole('button',{name:/合成西港机场/});
    await next.click();
    assert.equal(await stage.locator('.review-popup').count(),1);
    assert(await stage.locator('.review-popup h3').getByText('合成西港机场').isVisible());
    await next.press('Escape');
    await page.locator('#condition').selectOption('edge');
    await stage.scrollIntoViewIfNeeded();
    const airport = stage.getByRole('button',{name:/合成西港机场/});
    await airport.click();
    const second = await checkPopup(page,stage,airport,false);
    assert(first==='above' && second==='below',`placements ${first}/${second}`);
    await page.locator('#condition').selectOption('complex');
    await stage.scrollIntoViewIfNeeded();
    await stage.getByRole('button',{name:'放大地图'}).click();
    await park.click();
    await checkPopup(page,stage,park,true);

    await page.goto(new URL('map-timeline-detail.html',base).href);
    const map = page.locator('[data-viewport]');
    const marker = map.getByRole('button',{name:/松林观察台/});
    await marker.scrollIntoViewIfNeeded();
    await marker.click();
    await checkPopup(page,map,marker,true);
    await marker.click();
    await dismissOnBlank(page,map,width);
    await marker.click();
    await marker.click();
    assert.equal(await map.locator('.review-popup').count(),0);
    await page.goto(new URL('index.html#icons',base).href);
    const catalogSymbols = await page.locator('.icon-list use').evaluateAll(nodes=>nodes.map(node=>node.getAttribute('href').split('#')[1]));
    assert(icons.every(icon=>catalogSymbols.includes(icon.symbol)));
    assert.deepEqual(errors,[]);
    console.log(`${engine.name()} ${width}: pin 32px, nine centered standard 20px icons, deep routes 2.5/2px, card 16:9, edge-to-tip, no overlap, no popup actions, blank/toggle/switch/Escape, zoom and map template passed`);
  } finally { await browser.close(); }
}
(async()=>{
  for(const [engine,width] of [[chromium,1280],[chromium,390],[chromium,320],[webkit,360]]) await verify(engine,width);
})().catch(error=>{console.error(error);process.exitCode=1;});

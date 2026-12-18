const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const base = new URL(process.env.UI_TEST_URL || 'http://127.0.0.1:8000/');

const geometry = page => page.evaluate(() => {
  const box = selector=>{const r=document.querySelector(selector).getBoundingClientRect(); return [r.left,r.top,r.width,r.height];};
  return {map:box('[data-viewport]'),left:box('.map-shell-context'),content:box('.map-shell-content'),tools:box('[data-tools]'),pageWidth:document.documentElement.scrollWidth,windowWidth:innerWidth};
});
async function checkMap(page,width,adjacent) {
  const layout = await geometry(page);
  assert.equal(layout.pageWidth,layout.windowWidth);
  if(width >= 1100) {
    assert.deepEqual(layout.map,[0,0,width,800]);
    assert.equal(layout.left[0],0);
    if(adjacent) {
      assert.equal(layout.content[0],layout.left[2]);
      assert(layout.tools[0]>=layout.content[0]+layout.content[2]);
    } else assert.equal(layout.content[0]+layout.content[2],width);
  } else {
    assert.equal(layout.map[0],16);
    assert.equal(layout.map[2],width-32);
    assert(layout.content[1]>=layout.map[1]+layout.map[3]);
  }
  return layout;
}
async function checkMarkers(page, count) {
  const map = page.locator('[data-viewport]');
  await map.scrollIntoViewIfNeeded();
  const markers = map.locator('.ui-map-pin');
  assert.equal(await markers.count(),count);
  assert(await markers.evaluateAll(pins=>pins.every(pin=>{
    const r=pin.getBoundingClientRect(); return !pin.hidden&&pin.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
  })));
}
async function checkHeader(page, groups, current) {
  assert.deepEqual(await page.locator('.map-shell-context .ui-section-title').allTextContents(),groups);
  assert.equal(await page.locator('.map-shell-context .ui-menu-item, [data-scene], [data-layout]').count(),0);
  assert.deepEqual(await page.getByRole('navigation',{name:'面包屑'}).locator('li').allTextContents(),['组件库','页面模板',current]);
  const rhythm = await page.evaluate(()=>{
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    return [box('#page-title').top-box('.ui-breadcrumbs').bottom,box('#page-subtitle').top-box('#page-title').bottom];
  });
  assert.deepEqual(rhythm,[8,4]);
}
async function checkCollapse(page,width) {
  if(width >= 1100) return;
  const toggle = page.getByRole('button',{name:'筛选条件',exact:true});
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  assert(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight));
}
async function openTemplate(page,name,url) {
  const [template] = await Promise.all([page.waitForEvent('popup'),page.getByRole('link',{name,exact:true}).click()]);
  await template.waitForURL(new URL(url,base).href);
  return template;
}
async function checkDrawer(page,width,trigger,title,placeholder=false) {
  await trigger.click();
  const drawer = page.getByRole('dialog',{name:title});
  await drawer.waitFor();
  const bounds = await drawer.boundingBox();
  assert(Math.abs(bounds.x+bounds.width-(width-16))<2 || width<800);
  if(width>=800) {
    assert(Math.abs(bounds.y-16)<2);
    assert(Math.abs(bounds.height-768)<2);
  } else {
    assert(Math.abs(bounds.x-(width-bounds.width)/2)<2);
    assert(bounds.width<=width-30);
  }
  assert.equal(await drawer.locator('[data-detail-placeholder]').isVisible(),placeholder);
  if(!placeholder) await drawer.locator('img').evaluate(image=>image.decode());
  assert.equal(await drawer.locator('#place-detail-title').evaluate(el=>getComputedStyle(el).outlineStyle),'none');
  return drawer;
}
async function checkSplit(page,width) {
  const frame = page.locator('[data-viewport]');
  const cards = page.locator('[data-results] button');
  await cards.last().waitFor({state:'attached'});
  await page.locator('[data-results] img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
  await checkHeader(page,['地点类别','所在区域'],'地图详情');
  const rhythm = await page.evaluate(()=>{
    const box=selector=>document.querySelector(selector).getBoundingClientRect();
    return [box('[data-count]').top-box('#results-title').bottom,box('[data-results] .ui-card').top-box('[data-count]').bottom];
  });
  assert.deepEqual(rhythm,[12,8]);
  assert.equal(await page.locator('[data-timeline]').count(),0);
  const layout = await checkMap(page,width,false);
  if(width >= 1100) {
    const panel=page.locator('.map-shell-content');
    assert(await panel.evaluate(el=>el.scrollHeight>el.clientHeight));
    await panel.evaluate(el=>el.scrollTop=150);
    assert(await panel.evaluate(el=>el.scrollTop>0));
    await panel.evaluate(el=>el.scrollTop=0);
  }
  await checkCollapse(page,width);
  await checkMarkers(page,9);
  const pin = frame.getByRole('button',{name:/松林观察台/});
  if(width>=1100) await pin.click(); else await pin.tap();
  const close = frame.getByRole('button',{name:'关闭地点信息'});
  await close.waitFor();
  const popup = await frame.locator('.review-popup').boundingBox();
  const tools = await page.locator('[data-tools]').boundingBox();
  assert(popup.y>=tools.y+tools.height-1);
  if(width>=1100) {assert(popup.x>=layout.left[2]); assert(popup.x+popup.width<=layout.content[0]);}
  const popupDetails = frame.getByRole('button',{name:'查看地点详情：松林观察台'});
  if (width >= 1100) {
    const column = page.locator('#place-detail-column');
    const panel = page.locator('.map-shell-content');
    const first = cards.first();
    const second = cards.nth(1);
    const waitClosed = () => page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('.map-shell')).gridTemplateColumns.split(' ')[2])<1);
    async function verifyColumn(trigger,title,index) {
      await trigger.click();
      await page.waitForFunction(() => {
        const list = document.querySelector('.map-shell-content').getBoundingClientRect();
        const column = document.querySelector('#place-detail-column').getBoundingClientRect();
        const expected = Math.min(440,Math.max(280,innerWidth*.25));
        return Math.abs(column.width-expected)<1 && Math.abs(column.right-list.left)<1 && Math.abs(list.right-innerWidth)<1;
      });
      assert.equal(await column.locator('#place-detail-title').innerText(),title);
      assert.equal(await page.locator('dialog[open]').count(),0);
      assert.equal(await cards.count(),9);
      assert.equal(await cards.nth(index).getAttribute('aria-expanded'),'true');
      assert.equal(await panel.locator('[aria-current="true"]').count(),1);
      const listBounds = await panel.boundingBox();
      assert.equal(Math.round(listBounds.width),Math.round(layout.content[2]));
      assert.equal(Math.round(listBounds.x),Math.round(layout.content[0]));
      assert.equal(await column.locator('.ui-breadcrumbs').count(),0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await column.locator('img').evaluate(image=>image.decode());
      assert(await column.getByRole('button',{name:'关闭地点详情'}).isVisible());
    }
    await verifyColumn(popupDetails,'松林观察台',0);
    await column.getByRole('button',{name:'关闭地点详情'}).click();
    await waitClosed();
    assert(await pin.evaluate(el=>document.activeElement===el));
    await page.getByRole('button',{name:'恢复地图范围'}).click();
    await verifyColumn(first,'松林观察台',0);
    await checkMarkers(page,9);
    await second.scrollIntoViewIfNeeded();
    const scrolled = await panel.evaluate(el=>el.scrollTop);
    await verifyColumn(second,'湖畔步道',1);
    assert.equal(await first.getAttribute('aria-expanded'),'false');
    assert.equal(await panel.evaluate(el=>el.scrollTop),scrolled);
    await column.getByRole('button',{name:'定位',exact:true}).click();
    await close.waitFor();
    const bounds = await frame.locator('.review-popup').boundingBox();
    const detailBounds = await column.boundingBox();
    assert(bounds.x+bounds.width<=detailBounds.x);
    await close.press('Escape');
    assert(await column.isVisible());
    await page.keyboard.press('Escape');
    await waitClosed();
    assert(await second.evaluate(el=>document.activeElement===el));
    await verifyColumn(first,'松林观察台',0);
    await page.setViewportSize({width:390,height:800});
    await page.getByRole('dialog',{name:'松林观察台'}).waitFor();
    await page.setViewportSize({width,height:800});
    await column.waitFor();
    await column.getByRole('button',{name:'关闭地点详情'}).click();
    await waitClosed();
    await verifyColumn(first,'松林观察台',0);
    await page.getByRole('group',{name:'地点类别'}).getByRole('button',{name:'休息区'}).click();
    assert(!(await column.isVisible()));
    await waitClosed();
    await page.getByRole('group',{name:'地点类别'}).getByRole('button',{name:'全部',exact:true}).click();
  } else {
    const popupDrawer = await checkDrawer(page,width,popupDetails,'松林观察台');
    assert.equal(await popupDrawer.locator('.ui-breadcrumbs').count(),0);
    await popupDrawer.getByRole('button',{name:'关闭地点详情'}).click();
    assert(await popupDetails.evaluate(el=>document.activeElement===el));
    await close.press('Escape');
    assert(await pin.evaluate(el=>document.activeElement===el));
    await page.getByRole('button',{name:'放大地图'}).click();
    await page.getByRole('button',{name:'恢复地图范围'}).click();
    const drawer = await checkDrawer(page,width,cards.first(),'松林观察台');
    await page.keyboard.press('Escape');
    assert(await cards.first().evaluate(el=>document.activeElement===el));
    await checkDrawer(page,width,cards.first(),'松林观察台');
    await drawer.getByRole('button',{name:'定位',exact:true}).click();
    await close.waitFor(); await close.press('Escape');
  }
  const categories = page.getByRole('group',{name:'地点类别'});
  const regions = page.getByRole('group',{name:'所在区域'});
  await categories.getByRole('button',{name:'休息区'}).click();
  assert.equal(await cards.count(),4);
  assert.equal(await frame.locator('.ui-map-pin').count(),4);
  await regions.getByRole('button',{name:'北区'}).click();
  assert.equal(await cards.count(),0);
  assert.equal(await frame.locator('.ui-map-pin').count(),0);
  assert(await page.getByText('没有符合筛选条件的地点。').isVisible());
  await categories.getByRole('button',{name:'全部',exact:true}).click();
  assert.equal(await cards.count(),3);
  await regions.getByRole('button',{name:'全部',exact:true}).click();
  assert.equal(await cards.count(),9);
  await page.getByRole('navigation',{name:'面包屑'}).getByRole('link',{name:'页面模板',exact:true}).click();
  await page.waitForURL(new URL('templates.html',base).href);
}
async function checkAdjacent(page,width) {
  const frame = page.locator('[data-viewport]');
  const timeline = page.locator('#map-timeline');
  const dateButtons = timeline.locator('.timeline-date-strip input');
  const cards = timeline.locator('.ui-card--media');
  const scroller = timeline.locator('.timeline-panel-body');
  await dateButtons.last().waitFor();
  await checkHeader(page,['事件类别','地图范围'],'行程详情');
  assert.equal(await page.locator('[data-list]').count(),0);
  assert.equal(await page.locator('.map-shell-content').getByRole('heading',{name:'时间轴',exact:true}).count(),0);
  assert.equal(await timeline.evaluate(el=>el.firstElementChild.classList.contains('timeline-date-strip')),true);
  assert.equal(await cards.count(),9);
  assert.equal(await scroller.evaluate(el=>el.scrollHeight>el.clientHeight),true);
  const scrollStyle = await scroller.evaluate(el=>{const s=getComputedStyle(el);return {left:s.paddingInlineStart,right:s.paddingInlineEnd,width:el.offsetWidth-el.clientWidth,bar:s.scrollbarWidth};});
  assert.deepEqual(scrollStyle,{left:'12px',right:'12px',width:0,bar:'none'});
  await scroller.evaluate(el=>el.scrollTop=150);
  assert(await scroller.evaluate(el=>el.scrollTop>0));
  await scroller.evaluate(el=>el.scrollTop=0);
  const cardInset = await scroller.evaluate(el=>el.getBoundingClientRect().right-el.querySelector('.ui-card').getBoundingClientRect().right);
  assert(cardInset>=12,`card trailing space ${cardInset}`);
  await checkMap(page,width,true); await checkCollapse(page,width); await checkMarkers(page,3);
  await dateButtons.nth(1).click();
  assert.ok(await dateButtons.nth(1).isChecked());
  assert.equal(await frame.getByRole('button',{name:/山谷入口/}).count(),1);
  const detail = page.getByRole('button',{name:'查看地点详情：山谷入口'});
  await detail.scrollIntoViewIfNeeded();
  if (width >= 1100) {
    const panel = page.locator('#place-detail-column');
    const parent = page.locator('.map-shell-content');
    const original = await parent.boundingBox();
    const waitOpen = () => page.waitForFunction(()=>{
      const r = document.querySelector('#place-detail-column').getBoundingClientRect();
      return Math.abs(r.width-Math.min(440,Math.max(280,innerWidth*.25)))<1 && Math.abs(r.right-innerWidth)<1;
    });
    const waitClosed = () => page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('.map-shell')).gridTemplateColumns.split(' ')[3])<1);
    const oldScroll = await scroller.evaluate(el=>el.scrollTop);
    assert.equal(await detail.locator('span').innerText(),'地点');
    const title = detail.locator('xpath=ancestor::article').locator('.ui-card-title');
    const textStyle = await title.evaluate(el=>getComputedStyle(el).whiteSpace);
    await detail.click(); await waitOpen();
    assert.equal(await title.evaluate(el=>getComputedStyle(el).whiteSpace),textStyle);
    assert.equal(await panel.locator('#place-detail-title').innerText(),'山谷入口');
    assert.equal(await panel.locator('.ui-breadcrumbs').count(),0);
    assert.equal(await page.locator('dialog[open]').count(),0);
    assert.deepEqual(await parent.boundingBox(),original);
    assert.equal(await scroller.evaluate(el=>el.scrollTop),oldScroll);
    assert.equal(await detail.getAttribute('aria-expanded'),'true');
    await panel.locator('img').evaluate(image=>image.decode());
    await checkMarkers(page,3);
    const detailBounds = await panel.boundingBox();
    const toolBounds = await page.locator('[data-tools]').boundingBox();
    assert(toolBounds.x>=original.x+original.width);
    assert(toolBounds.x+toolBounds.width<=detailBounds.x);
    await panel.getByRole('button',{name:'关闭地点详情'}).click(); await waitClosed();
    assert(await detail.evaluate(el=>document.activeElement===el));
    assert.equal(await scroller.evaluate(el=>el.scrollTop),oldScroll);
    assert.ok(await dateButtons.nth(1).isChecked());
    const emptyPhoto = page.getByRole('button',{name:'查看地点详情：东岸旅馆'});
    await emptyPhoto.click(); await waitOpen();
    assert(await panel.locator('[data-detail-placeholder]').isVisible());
    assert.equal(await panel.locator('#place-detail-title').innerText(),'东岸旅馆');
    await detail.click(); await waitOpen();
    assert.equal(await panel.locator('#place-detail-title').innerText(),'山谷入口');
    assert.equal(await emptyPhoto.getAttribute('aria-expanded'),'false');
    await panel.getByRole('button',{name:'定位',exact:true}).click();
    const popupClose = frame.getByRole('button',{name:'关闭地点信息'});
    await popupClose.waitFor();
    const popup = await frame.locator('.review-popup').boundingBox();
    assert(popup.x+popup.width<=detailBounds.x);
    await popupClose.press('Escape');
    assert(await panel.isVisible());
    await page.keyboard.press('Escape'); await waitClosed();
    assert(await detail.evaluate(el=>document.activeElement===el));
    await detail.click(); await waitOpen();
    await dateButtons.nth(2).click(); await waitClosed();
    assert(!(await panel.isVisible()));
    await dateButtons.nth(1).click();
    await detail.click(); await waitOpen();
    await page.setViewportSize({width:390,height:800});
    await page.getByRole('dialog',{name:'山谷入口'}).waitFor();
    await page.setViewportSize({width,height:800});
    await waitOpen();
    await panel.getByRole('button',{name:'关闭地点详情'}).click(); await waitClosed();
  } else {
    const oldScroll = await scroller.evaluate(el=>el.scrollTop);
    const drawer = await checkDrawer(page,width,detail,'山谷入口');
    await drawer.getByRole('button',{name:'关闭地点详情'}).click();
    assert(await detail.evaluate(el=>document.activeElement===el));
    assert.equal(await scroller.evaluate(el=>el.scrollTop),oldScroll);
    assert.ok(await dateButtons.nth(1).isChecked());
    const emptyPhoto = page.getByRole('button',{name:'查看地点详情：东岸旅馆'});
    await checkDrawer(page,width,emptyPhoto,'东岸旅馆',true);
    await page.keyboard.press('Escape');
    assert(await emptyPhoto.evaluate(el=>document.activeElement===el));
  }
  const locate = page.getByRole('button',{name:'在地图定位山谷入口'});
  await locate.click();
  const close = frame.getByRole('button',{name:'关闭地点信息'});
  await close.waitFor(); await close.press('Escape');
  assert(await frame.getByRole('button',{name:/山谷入口/}).evaluate(el=>document.activeElement===el));
  const scope = page.getByRole('group',{name:'地图范围'});
  await scope.getByRole('button',{name:'全行程'}).click();
  await checkMarkers(page,9);
  await frame.getByRole('button',{name:/东港站/}).click();
  assert.ok(await dateButtons.nth(2).isChecked());
  await close.press('Escape');
  await scope.getByRole('button',{name:'当天'}).click();
  assert.equal(await frame.locator('.ui-map-pin').count(),3);
  const categories = page.getByRole('group',{name:'事件类别'});
  await categories.getByRole('button',{name:'交通'}).click();
  assert.equal(await cards.count(),2);
  assert.equal(await frame.locator('.ui-map-pin').count(),1);
  assert.ok(await dateButtons.nth(2).isChecked());
  await categories.getByRole('button',{name:'全部'}).click();
  assert.equal(await cards.count(),9);
  assert.equal(await frame.locator('.ui-map-pin').count(),3);
}
async function verify(engine,width) {
  const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {});
  try {
    const page = await browser.newPage({viewport:{width,height:800},isMobile:width<1100,hasTouch:width<1100});
    const errors = [], requests = [], failed = [];
    page.on('pageerror',error=>errors.push(error.message));
    page.context().on('page',tab=>tab.on('pageerror',error=>errors.push(error.message)));
    page.context().on('request',request=>{if(/^https?:/.test(request.url()) && new URL(request.url()).origin !== base.origin) requests.push(request.url());});
    page.context().on('response',response=>{if(response.status()>=400) failed.push(response.url());});
    await page.goto(new URL('templates.html',base).href);
    const split = await openTemplate(page,'在新标签页打开：地图详情','map-detail.html');
    await checkSplit(split,width);
    const adjacent = await openTemplate(split,'在新标签页打开：地图详情左侧双列','map-timeline-detail.html');
    await checkAdjacent(adjacent,width);
    if(width===1280) {
      await adjacent.goto(new URL('map-timeline-detail.html?detail=drawer',base).href);
      const oldMode = await checkDrawer(adjacent,width,adjacent.getByRole('button',{name:'查看地点详情：松林观察台'}),'松林观察台');
      assert(await oldMode.evaluate(el=>el.matches(':modal')));
      assert.equal(await adjacent.locator('#place-detail-column').isVisible(),false);
      await oldMode.getByRole('button',{name:'关闭地点详情'}).click();
    }
    await adjacent.goto(new URL('map-detail.html?layout=adjacent',base).href);
    await adjacent.waitForURL(new URL('map-timeline-detail.html',base).href);
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]); assert.deepEqual(failed,[]);
    console.log(`${engine.name()} ${width}: independent templates, actual filters, title-free timeline, hidden scrollbar and map/date/detail interactions passed`);
  } finally {await browser.close();}
}
(async()=>{for(const [engine,width] of [[chromium,1100],[chromium,1280],[chromium,1920],[chromium,390],[chromium,320],[webkit,360]]) await verify(engine,width);})().catch(error=>{console.error(error);process.exitCode=1;});

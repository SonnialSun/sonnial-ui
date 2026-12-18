const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const base = new URL(process.env.UI_TEST_URL || 'http://127.0.0.1:8000/');
async function verify(engine,width) {
  const desktop = width >= 1100;
  const browser = await engine.launch(engine === chromium ? {channel:'chrome'} : {});
  try {
    let page = await browser.newPage({viewport:{width,height:800},isMobile:!desktop,hasTouch:!desktop});
    const errors = [], requests = [], failed = [];
    page.on('pageerror',error=>errors.push(error.message));
    page.context().on('page',tab=>tab.on('pageerror',error=>errors.push(error.message)));
    page.context().on('request',request=>{if(/^https?:/.test(request.url()) && new URL(request.url()).origin !== base.origin) requests.push(request.url());});
    page.context().on('response',response=>{if(response.status()>=400) failed.push(response.url());});
    await page.goto(new URL('templates.html',base).href);
    const [template] = await Promise.all([
      page.waitForEvent('popup'),
      page.getByRole('link',{name:'在新标签页打开：地图详情',exact:true}).click()
    ]);
    page = template;
    await page.waitForURL(new URL('map-detail.html',base).href);
    const frame = page.locator('[data-viewport]');
    await page.locator('[data-results] button').last().waitFor({state:'attached'});
    assert.equal(await page.locator('[data-results] button').count(),9);
    await page.locator('[data-results] img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
    assert.deepEqual(await page.locator('.map-shell-context .ui-section-title').allTextContents(),['布局样式','示例内容','类别筛选']);
    assert.equal(await page.locator('.map-shell-context .ui-menu-item').count(),0);
    assert.deepEqual(await page.getByRole('navigation',{name:'面包屑'}).locator('li').allTextContents(),['组件库','页面模板','地图详情']);
    const rhythm = await page.evaluate(()=>{
      const box = selector=>document.querySelector(selector).getBoundingClientRect();
      return [box('#page-title').top-box('.ui-breadcrumbs').bottom,box('#page-subtitle').top-box('#page-title').bottom,
        box('[data-count]').top-box('#results-title').bottom,box('[data-results] button').top-box('[data-count]').bottom];
    });
    assert.deepEqual(rhythm,[8,4,12,8]);
    const geometry = () => page.evaluate(() => {
      const box = selector=>{const r=document.querySelector(selector).getBoundingClientRect(); return [r.left,r.top,r.width,r.height];};
      return {map:box('[data-viewport]'),left:box('.map-shell-context'),right:box('.map-shell-content'),tools:box('[data-tools]'),pageWidth:document.documentElement.scrollWidth,windowWidth:innerWidth,header:box('#page-title')};
    });
    const first = await geometry();
    assert.equal(first.pageWidth,first.windowWidth);
    if(desktop) {
      assert.deepEqual(first.map,[0,0,width,800]);
      assert.equal(first.left[0],0);
      assert.equal(first.right[0]+first.right[2],width);
      assert(await page.locator('.map-shell-content').evaluate(el=>el.scrollHeight>el.clientHeight));
      await page.locator('.map-shell-content').evaluate(el=>el.scrollTop=150);
      assert(await page.locator('.map-shell-content').evaluate(el=>el.scrollTop>0));
      await page.locator('.map-shell-content').evaluate(el=>el.scrollTop=0);
    } else {
      assert.equal(first.map[0],16);
      assert.equal(first.map[2],width-32);
      assert(first.right[1]>=first.map[1]+first.map[3]);
      assert.equal(await page.locator('[aria-controls=filter-body]').getAttribute('aria-expanded'),'true');
      await page.locator('[aria-controls=filter-body]').tap();
      assert.equal(await page.locator('[aria-controls=filter-body]').getAttribute('aria-expanded'),'false');
      await page.locator('[aria-controls=filter-body]').tap();
      assert.equal(await page.locator('[aria-controls=filter-body]').getAttribute('aria-expanded'),'true');
      assert(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight));
      await frame.scrollIntoViewIfNeeded();
    }
    // All initial markers must have a reachable center within the map safe area.
    const markerHits = await frame.locator('.ui-map-pin').evaluateAll(pins=>pins.map(pin=>{
      const r=pin.getBoundingClientRect(); const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2); return !pin.hidden&&pin.contains(hit);
    }));
    assert(markerHits.every(Boolean),`initial map markers unobscured ${width}: ${markerHits}`);
    const pin = frame.getByRole('button',{name:/松林观察台/});
    if(desktop) await pin.click(); else await pin.tap();
    const close = frame.getByRole('button',{name:'关闭地点信息'});
    await close.waitFor();
    const popupBox = await frame.locator('.review-popup').boundingBox();
    const toolBox = await page.locator('[data-tools]').boundingBox();
    assert(popupBox.y >= toolBox.y+toolBox.height-1, 'popup below tools');
    if(desktop) {assert(popupBox.x>=first.left[2]); assert(popupBox.x+popupBox.width<=first.right[0]);}
    await close.press('Escape');
    assert(await pin.evaluate(el=>document.activeElement===el));
    await page.getByRole('button',{name:'恢复地图范围'}).click();
    await page.getByRole('button',{name:'放大地图'}).click();
    await page.getByRole('button',{name:'恢复地图范围'}).click();
    await page.locator('[data-results] button').first().click();
    assert.equal(await page.locator('#detail-title').innerText(),'松林观察台');
    await page.getByRole('button',{name:'定位',exact:true}).click();
    await close.waitFor();
    await close.press('Escape');
    await page.getByRole('button',{name:'返回列表'}).click();
    assert(await page.locator('[data-results] button').first().evaluate(el=>document.activeElement===el));
    await page.getByRole('button',{name:'恢复地图范围'}).click();
    await page.locator('[data-scene=monitoring]').click();
    assert.equal(await page.locator('#page-title').innerText(),'生态监测');
    assert.equal(await page.locator('[data-results] button').count(),9);
    const second = await geometry();
    assert.equal(first.map[2],second.map[2]); assert.equal(first.map[3],second.map[3]);
    if(desktop) {assert.deepEqual(first.map,second.map); assert.deepEqual(first.left,second.left); assert.deepEqual(first.right,second.right);}
    await page.getByRole('button',{name:'水域样地',exact:true}).click();
    assert.equal(await page.locator('[data-results] button').count(),4);
    assert.equal(await frame.locator('.ui-map-pin').count(),4);
    await page.getByRole('button',{name:'全部',exact:true}).click();
    if(desktop) {
      // Exercise the optional auxiliary slot independently of the two host datasets.
      await page.locator('.map-shell-content').evaluate(el=>el.hidden=true);
      await page.getByRole('button',{name:'恢复地图范围'}).click();
      assert.deepEqual((await geometry()).map, first.map);
      assert.equal((await geometry()).right[2],0);
      await page.locator('.map-shell-content').evaluate(el=>el.hidden=false);
      await page.getByRole('button',{name:'恢复地图范围'}).click();
      assert.deepEqual((await geometry()).right, first.right);
    }
    await page.getByRole('button',{name:'左侧双列',exact:true}).click();
    await page.waitForURL(new URL('map-detail.html?layout=adjacent',base).href);
    assert.equal(await page.locator('[data-timeline]').isVisible(),true);
    assert.equal(await page.locator('[data-list]').isVisible(),false);
    assert.equal(await page.locator('#map-timeline .timeline-date-strip button').count(),3);
    assert.equal(await page.locator('#map-timeline .ui-card--media').count(),9);
    assert.equal(await frame.locator('.ui-map-pin').count(),3);
    const adjacent = await geometry();
    assert.equal(adjacent.pageWidth,adjacent.windowWidth);
    if(desktop) {
      assert.deepEqual(adjacent.map,first.map);
      assert.equal(adjacent.right[0],adjacent.left[0]+adjacent.left[2]);
      assert(adjacent.tools[0]>=adjacent.right[0]+adjacent.right[2]);
      assert(await page.locator('#map-timeline .timeline-panel-body').evaluate(el=>el.scrollHeight>el.clientHeight));
    } else assert(adjacent.right[1]>=adjacent.map[1]+adjacent.map[3]);
    if(!desktop) await frame.scrollIntoViewIfNeeded();
    assert(await frame.locator('.ui-map-pin').evaluateAll(pins=>pins.every(pin=>{
      const r=pin.getBoundingClientRect(); return !pin.hidden && pin.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    })));
    const date = page.locator('#map-timeline .timeline-date-strip button').nth(1);
    await date.click();
    assert.equal(await date.getAttribute('aria-pressed'),'true');
    assert.equal(await frame.locator('.ui-map-pin').count(),3);
    assert.equal(await frame.getByRole('button',{name:/河谷观测点 D/}).count(),1);
    const locate = page.getByRole('button',{name:'在地图定位河谷观测点 D'});
    await locate.click();
    await close.waitFor();
    assert.equal(await frame.getByRole('button',{name:/河谷观测点 D/}).getAttribute('aria-pressed'),'true');
    await close.press('Escape');
    assert(await frame.getByRole('button',{name:/河谷观测点 D/}).evaluate(el=>document.activeElement===el));
    await page.getByRole('button',{name:'左右浮层',exact:true}).click();
    assert.equal(await page.locator('[data-list]').isVisible(),true);
    assert.equal(await frame.locator('.ui-map-pin').count(),9);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.getByRole('navigation',{name:'面包屑'}).getByRole('link',{name:'页面模板',exact:true}).click();
    await page.waitForURL(new URL('templates.html',base).href);
    const [adjacentTemplate] = await Promise.all([page.waitForEvent('popup'),page.getByRole('link',{name:'在新标签页打开：地图详情左侧双列',exact:true}).click()]);
    await adjacentTemplate.waitForURL(new URL('map-detail.html?layout=adjacent',base).href);
    await adjacentTemplate.locator('[data-timeline]').waitFor();
    assert.equal(await adjacentTemplate.locator('.map-shell').getAttribute('data-map-layout'),'adjacent');
    assert.deepEqual(errors,[]); assert.deepEqual(requests,[]);
    assert.deepEqual(failed,[]);
    console.log(`${engine.name()} ${width}: breadcrumb, grouped filters, 8/4/12/8 spacing, split and adjacent layouts, timeline/map selection and focus passed`);
  } finally {await browser.close();}
}
(async()=>{for (const [engine,width] of [[chromium,1100],[chromium,1280],[chromium,1920],[chromium,390],[chromium,320],[webkit,360]]) await verify(engine,width);})().catch(error=>{console.error(error);process.exitCode=1;});

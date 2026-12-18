const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const path = require('node:path');
const fs = require('node:fs');
const base = process.env.UI_TEST_URL || 'http://127.0.0.1:8271/';
const evidence = process.env.UI_EVIDENCE || path.join(__dirname,'../review-evidence');
fs.mkdirSync(evidence,{recursive:true});
const scenarios = [
  {key:'finished',timeline:true,filter:'景点',item:'山谷入口'},
  {key:'planning',timeline:true,filter:'景点',item:'山谷入口'},
  {key:'active',timeline:true,filter:'景点',item:'山谷入口'},
  {key:'history',timeline:false,filter:'2027',item:'森林小径'},
  {key:'explore',timeline:false,filter:'景点',item:'山谷入口'}
];
async function settle(page) { await page.waitForTimeout(320); }
async function action(locator,mobile) { await (mobile?locator.tap():locator.click()); }
const snapshot = page => page.evaluate(()=>({
  selected,activeDay,scope,filter:{...filters},camera:{...camera},
  scroll:root.querySelector('.timeline-panel-body,.map-result-list').scrollTop,
  strip:root.querySelector('.ui-date-jump')?.scrollLeft ?? null,
  view:mobileView,filterOpen:mobileFiltersOpen
}));
async function assertState(page,before,label) {
  const after=await snapshot(page);
  assert.deepEqual(after,before,label);
}
async function geometry(page) {
  return page.evaluate(()=>{
    const box=selector=>{const b=document.querySelector(selector).getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom};};
    return {map:box('[data-viewport]'),left:box('.map-shell-context'),list:box('.map-shell-content'),detail:box('#place-detail-column'),tools:box('[data-tools]'),
      document:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],viewport:[innerWidth,innerHeight]};
  });
}
async function assertMarkers(page) {
  const hits=await page.locator('.ui-map-pin:visible').evaluateAll(pins=>pins.map(pin=>{
    const b=pin.getBoundingClientRect();
    return [pin.getAttribute('aria-label'),pin.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))];
  }));
  assert(hits.length>0);
  assert(hits.every(([,hit])=>hit),JSON.stringify(hits));
}
async function detailGeometry(page,mobile,title) {
  const detail=mobile?page.getByRole('dialog',{name:title}):page.locator('#place-detail-column');
  await detail.waitFor(); await settle(page);
  assert.equal(await detail.locator('#place-detail-title').textContent(),title);
  assert.equal(await page.locator('#place-detail-title').evaluate(node=>document.activeElement===node),true);
  assert.equal(await detail.locator('.ui-breadcrumbs').count(),0);
  const layout=await geometry(page);
  if(mobile) {
    const b=await detail.boundingBox();
    assert.deepEqual([b.x,b.y,b.width,b.height],[0,0,...layout.viewport]);
    const inset=await detail.locator('.ui-dialog-header').evaluate(node=>parseFloat(getComputedStyle(node).paddingTop));
    assert(inset>=16);
  } else {
    assert.equal(layout.map.w,layout.viewport[0]);
    assert.equal(layout.map.h,layout.viewport[1]);
    assert(Math.abs(layout.detail.right-layout.viewport[0])<1);
    assert(layout.tools.x>=layout.list.right && layout.tools.right<=layout.detail.x+1);
    await assertMarkers(page);
  }
  return detail;
}
async function verify(browser,engine,width,scene) {
  const mobile=width<1100;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'map-timeline-detail.html?scene='+scene.key);
  await page.locator('.ui-map-pin').first().waitFor();
  await settle(page);
  const initial=await geometry(page);
  assert.deepEqual(initial.document,initial.viewport);
  assert(initial.map.h>250);
  if(mobile) {
    assert.equal(await page.locator('#map-results').evaluate(node=>node.inert),true);
    const material=await page.locator('#map-results').evaluate(node=>{
      const s=getComputedStyle(node);
      return {panel:node.classList.contains('ui-panel'),background:s.backgroundColor,shadow:s.boxShadow,border:s.borderTopWidth,padding:s.padding};
    });
    assert.deepEqual(material,{panel:false,background:'rgba(0, 0, 0, 0)',shadow:'none',border:'0px',padding:'0px'});
    assert.equal(await page.locator('[data-viewport]').evaluate(node=>getComputedStyle(node).touchAction),'none');
    await action(page.locator('[data-mobile-filter]'),true);
  } else {
    assert.deepEqual([initial.map.x,initial.map.y,initial.map.w,initial.map.h],[0,0,width,800]);
    assert.equal(initial.list.x,initial.left.right);
    assert.equal(await page.locator('#map-results').evaluate(node=>node.inert),false);
    assert.equal(await page.locator('#map-results').evaluate(node=>node.classList.contains('ui-panel')),true);
  }
  const group=page.getByRole('group',{name:scene.timeline?'事件类别':scene.key==='history'?'年份':'地点类别'});
  await action(group.getByRole('button',{name:scene.filter,exact:true}),mobile);
  if(mobile) {
    await action(page.getByRole('button',{name:'关闭筛选'}),true);
    await page.waitForFunction(()=>!history.state?.uiMapFilter);
  }
  if(scene.timeline) {
    const date=page.getByRole('radio',{name:/2027-04-10/});
    await action(date,mobile);
    assert(await date.isChecked());
  }
  await settle(page);
  await assertMarkers(page);
  const marker=page.getByRole('button',{name:new RegExp('，'+scene.item+'$')});
  await action(marker,mobile);
  await settle(page);
  const popup=page.locator('.review-popup');
  await popup.waitFor();
  assert.equal(await popup.getByRole('button').count(),0);
  assert.equal(await marker.getAttribute('aria-pressed'),'true');
  if((width===1280||width===390)&&scene.key==='finished') await page.screenshot({path:path.join(evidence,engine+'-'+width+'-map-selected.png')});
  const mapTrigger=page.locator('[data-map-detail]');
  assert(await mapTrigger.isVisible());
  const before=await snapshot(page);
  await action(mapTrigger,mobile);
  let panel=await detailGeometry(page,mobile,scene.item);
  if(width===1280||width===390) await page.screenshot({path:path.join(evidence,engine+'-'+width+'-'+scene.key+'-detail.png')});
  const back=panel.getByRole('button',{name:mobile?'返回地点详情之前的视图':'关闭地点详情'});
  await action(back,mobile);
  await panel.waitFor({state:'hidden'});
  if(mobile) await page.waitForFunction(()=>!history.state?.uiMapDetail);
  await settle(page);
  await assertState(page,before,'map detail return');
  assert(await mapTrigger.evaluate(node=>document.activeElement===node));
  assert.equal(await marker.getAttribute('aria-pressed'),'true');
  if(mobile) {
    await action(page.locator('[data-view=list]'),true);
    assert.equal(await page.locator('#map-workspace').evaluate(node=>node.inert),true);
    if(width===390) await page.screenshot({path:path.join(evidence,engine+'-'+width+'-'+scene.key+'-list.png')});
  }
  const cardTrigger=page.getByRole('button',{name:'查看地点详情：'+scene.item});
  await cardTrigger.scrollIntoViewIfNeeded();
  await settle(page);
  const listBefore=await snapshot(page);
  await action(cardTrigger,mobile);
  panel=await detailGeometry(page,mobile,scene.item);
  if(mobile) await page.goBack();
  else await page.keyboard.press('Escape');
  await panel.waitFor({state:'hidden'}); await settle(page);
  await assertState(page,listBefore,'list detail return');
  assert(await cardTrigger.evaluate(node=>document.activeElement===node));
  // Location action changes only the view and camera; the selected card/date/filter stay synchronized.
  await action(cardTrigger,mobile);
  panel=await detailGeometry(page,mobile,scene.item);
  await action(panel.getByRole('button',{name:'定位',exact:true}),mobile);
  if(mobile) await panel.waitFor({state:'hidden'});
  await popup.waitFor(); await settle(page);
  const located=await snapshot(page);
  assert.equal(located.selected,listBefore.selected);
  assert.equal(located.activeDay,listBefore.activeDay);
  assert.deepEqual(located.filter,listBefore.filter);
  assert.equal(located.view,'map');
  assert.equal(located.camera.zoom,1.4);
  await page.keyboard.press('Escape');
  await popup.waitFor({state:'hidden'});
  if(!mobile) {await page.keyboard.press('Escape'); await panel.waitFor({state:'hidden'});}
  // Keyboard map pan and toolbar reset preserve selection. The passive popup remains dismissed.
  await page.locator('[data-viewport]').focus();
  await page.keyboard.press('ArrowRight');
  const panned=await snapshot(page);
  assert(panned.camera.x>located.camera.x);
  await action(page.getByRole('button',{name:'恢复地图范围'}),mobile);
  assert.deepEqual((await snapshot(page)).camera,{zoom:1,x:50,y:50});
  assert.equal((await snapshot(page)).selected,located.selected);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width,scene.key,'map/detail, list/detail, return state/focus, locate, map pan/reset');
  await page.close();
}
async function crossWidth(browser) {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  await page.goto(base+'map-timeline-detail.html');
  const trigger=page.getByRole('button',{name:'查看地点详情：松林观察台'});
  await trigger.click();
  await detailGeometry(page,false,'松林观察台');
  const before=await snapshot(page);
  await page.setViewportSize({width:390,height:800});
  await detailGeometry(page,true,'松林观察台');
  await page.setViewportSize({width:1280,height:800});
  await detailGeometry(page,false,'松林观察台');
  const after=await snapshot(page);
  assert.deepEqual(after.camera,before.camera);
  assert.equal(after.selected,before.selected);
  assert.equal(after.activeDay,before.activeDay);
  await page.getByRole('button',{name:'关闭地点详情'}).click();
  await page.locator('#place-detail-column').waitFor({state:'hidden'});
  await page.waitForFunction(()=>!history.state?.uiMapDetail);
  assert(await trigger.evaluate(node=>document.activeElement===node));
  console.log('PASS chromium desktop/mobile/desktop detail state and close');
  await page.close();
}
async function replaceSelection(browser) {
  for(const [scene,first,second] of [['finished','西港站','松林观察台'],['history','山湖三日行','海岸周末'],['explore','松林观察台','湖畔步道']]){
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    await page.goto(base+'map-timeline-detail.html?scene='+scene);
    await page.getByRole('button',{name:'查看地点详情：'+first}).click();
    const panel=await detailGeometry(page,false,first);
    await page.getByRole('button',{name:'在地图定位'+second}).click();
    await page.locator('.review-popup').waitFor();
    await settle(page);
    assert.equal(await panel.locator('#place-detail-title').textContent(),second);
    assert.equal(await page.locator('.ui-map-pin[aria-pressed=true]').getAttribute('aria-label').then(x=>x.split('，').at(-1)),second);
    assert.match(await page.locator('.review-popup').textContent(),new RegExp(second));
    await page.keyboard.press('Escape');
    await page.locator('.review-popup').waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    console.log('PASS desktop replacement selection',scene,second);
    await page.close();
  }
}
(async()=>{
  for(const [engine,widths] of [[chromium,[1280,1100,390]],[webkit,[390,320]]]) {
    const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
    try {
      for(const width of widths) for(const scene of scenarios) await verify(browser,engine.name(),width,scene);
      if(engine===chromium) {await crossWidth(browser);await replaceSelection(browser);}
    } finally {await browser.close();}
  }
})().catch(e=>{console.error(e);process.exit(1)});

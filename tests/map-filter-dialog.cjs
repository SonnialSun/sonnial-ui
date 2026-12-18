const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const base=process.env.UI_TEST_URL || 'http://127.0.0.1:8273/';
const evidence=process.env.UI_EVIDENCE;
const dimensions=page=>page.evaluate(()=>{
 const rect=selector=>{const b=document.querySelector(selector).getBoundingClientRect();return [b.x,b.y,b.width,b.height];};
 return {map:rect('[data-viewport]'),list:rect('.map-shell-content'),context:rect('.map-shell-context'),root:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],viewport:[innerWidth,innerHeight]};
});
const state=page=>page.evaluate(()=>({selected,activeDay,scope,filters:{...filters},camera:{...camera},scroll:root.querySelector('.timeline-panel-body,.map-result-list').scrollTop,view:mobileView}));
async function closed(page,dialog,trigger){
 await dialog.waitFor({state:'hidden'});
 await page.waitForFunction(()=>!history.state?.uiMapFilter);
 assert.equal(await trigger.getAttribute('aria-expanded'),'false');
 assert(await trigger.evaluate(node=>node===document.activeElement));
}
async function verify(browser,engine,width,scene){
 const page=await browser.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try {
  await page.goto(base+'map-timeline-detail.html?scene='+scene,{waitUntil:'domcontentloaded'});
  const trigger=page.locator('[data-mobile-filter]');
  await trigger.waitFor();
  const dialog=page.getByRole('dialog',{name:'筛选条件'});
  const category=page.getByRole('group',{name:scene==='history'?'年份':scene==='explore'?'地点类别':'事件类别'});
  const option=scene==='history'?'2027':'景点';
  const before=await dimensions(page);
  const beforeState=await state(page);
  await trigger.tap(); await dialog.waitFor();
  assert.deepEqual(await dimensions(page),before,'filter must not resize workspace');
  assert.deepEqual(await state(page),beforeState,'opening filter preserves state');
  assert.equal(await trigger.getAttribute('aria-expanded'),'true');
  assert.equal(await dialog.locator('.ui-dialog-title').evaluate(node=>document.activeElement===node),true);
  assert.equal(await dialog.locator('.ui-dialog-title').evaluate(node=>getComputedStyle(node).outlineStyle),'none');
  const bounds=await dialog.boundingBox();
  assert(Math.abs(bounds.x+bounds.width/2-width/2)<1);
  assert(Math.abs(bounds.y+bounds.height/2-before.viewport[1]/2)<1);
  const trailingSpace=await dialog.evaluate(node=>{
    const body=node.querySelector('#filter-body');
    if(body.scrollHeight>body.clientHeight+1)return 0;
    const sections=[...body.querySelectorAll('.ui-section')].filter(section=>!section.hidden);
    return node.getBoundingClientRect().bottom-sections.at(-1).getBoundingClientRect().bottom;
  });
  assert(trailingSpace<=24,'Unnecessary blank space below filter controls: '+trailingSpace);

  assert(bounds.x>=15 && bounds.y>=15 && bounds.y+bounds.height<=before.viewport[1]-15);
  assert.equal(await page.locator('#filter-body').count(),1);
  assert.equal(await dialog.locator('#filter-body').count(),1);
  assert(await page.locator('.map-shell-filters').evaluate(node=>node.hidden));
  if(evidence && scene==='finished')await page.screenshot({path:evidence+'/'+engine+'-'+width+'-filter-dialog.png'});
  await category.getByRole('button',{name:option,exact:true}).tap();
  assert.equal(await category.getByRole('button',{name:option,exact:true}).getAttribute('aria-pressed'),'true');
  const chosen=await state(page);
  await dialog.getByRole('button',{name:'关闭筛选'}).tap();
  await closed(page,dialog,trigger);
  assert.deepEqual(await dimensions(page),before);
  assert.deepEqual(await state(page),chosen);
  await page.locator('[data-view=list]').tap();
  const listState=await state(page),listBox=await dimensions(page);
  await trigger.tap(); await dialog.waitFor();
  assert.deepEqual(await dimensions(page),listBox);
  assert.equal(await category.getByRole('button',{name:option,exact:true}).getAttribute('aria-pressed'),'true');
  await page.goBack(); await closed(page,dialog,trigger);
  assert.deepEqual(await state(page),listState);
  await page.goForward(); await dialog.waitFor();
  await page.keyboard.press('Escape'); await closed(page,dialog,trigger);
  assert.deepEqual(await state(page),listState);
  await trigger.tap(); await dialog.waitFor();
  await page.touchscreen.tap(5,5);
  await closed(page,dialog,trigger);
  assert.deepEqual(await state(page),listState);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,width,scene,'centered filter modal, unchanged geometry, choice, X/back/forward/Escape/backdrop, state and focus');
 }finally{await page.close();}
}
async function resize(browser) {
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 try{
  await page.goto(base+'map-timeline-detail.html');
  await page.locator('[data-mobile-filter]').tap();
  const dialog=page.getByRole('dialog',{name:'筛选条件'});
  await dialog.waitFor();
  await dialog.getByRole('button',{name:'景点',exact:true}).tap();
  await page.setViewportSize({width:1280,height:844});
  await dialog.waitFor({state:'hidden'});
  await page.waitForFunction(()=>!history.state?.uiMapFilter);
  assert.equal(await page.locator('.map-shell-filters #filter-body').count(),1);
  assert.equal(await page.locator('#filter-body').count(),1);
  assert(await page.locator('.map-shell-filters').isVisible());
  assert.equal(await page.getByRole('group',{name:'事件类别'}).getByRole('button',{name:'景点',exact:true}).getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-mobile-filter]').tap();
  await dialog.waitFor();
  assert.equal(await dialog.getByRole('button',{name:'景点',exact:true}).getAttribute('aria-pressed'),'true');
  await dialog.getByRole('button',{name:'关闭筛选'}).tap();
  await closed(page,dialog,page.locator('[data-mobile-filter]'));
  console.log('PASS mobile→desktop→mobile filter placement and single shared selection');
 }finally{await page.close();}
}
(async()=>{
 for(const [engine,widths] of [[chromium,[390]],[webkit,[390,320]]]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   for(const width of widths)for(const scene of ['finished','planning','active','history','explore'])await verify(browser,engine.name(),width,scene);
   if(engine===chromium)await resize(browser);
  }finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exit(1)});

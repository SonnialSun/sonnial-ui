const assert=require('node:assert/strict');
const {webkit,chromium}=require('playwright');
const base=process.env.UI_TEST_URL || 'http://127.0.0.1:8271/';
const state=page=>page.evaluate(()=>({selected,activeDay,filters:{...filters},scope,camera:{...camera},view:root.dataset.mobileView,scroll:root.querySelector('.timeline-panel-body,.map-result-list').scrollTop}));
async function dimensions(page,detail){
 const layout=await page.evaluate(()=>{
  const dialog=document.querySelector('dialog[open]');
  const b=dialog?.getBoundingClientRect();
  const content=document.querySelector('#map-results');
  const s=getComputedStyle(content);
  return {viewport:[innerWidth,innerHeight],doc:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
    dialog:b?[b.x,b.y,b.width,b.height]:null,container:[content.classList.contains('ui-panel'),s.backgroundColor,s.boxShadow,s.padding]};
 });
 assert.deepEqual(layout.viewport,layout.doc);
 assert.deepEqual(layout.container,[false,'rgba(0, 0, 0, 0)','none','0px']);
 if(detail)assert.deepEqual(layout.dialog,[0,0,...layout.viewport]);
}
(async()=>{
 for(const [engine,width] of [[chromium,320],[webkit,320],[webkit,390]]){
  const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{});
  try{
   for(const scene of ['finished','planning','active','history','explore']){
    const page=await browser.newPage({viewport:{width,height:568},hasTouch:true,isMobile:true});
    try{
     await page.goto(base+'map-timeline-detail.html?scene='+scene);
     await page.locator('[data-view=list]').tap();
     if(['finished','planning','active'].includes(scene))await page.getByRole('radio',{name:/2027-04-10/}).tap();
     const detail=page.locator('[data-place-detail]:visible').filter({hasNot:page.locator('[data-map-detail]')}).first();
     await detail.scrollIntoViewIfNeeded();
     const id=await detail.getAttribute('data-place-detail');
     await detail.tap();await page.locator('dialog[open]').waitFor();
     await page.waitForTimeout(350);
     const original=await state(page);
     assert.equal(original.selected,id);
     for(const height of [700,568]){
      await page.setViewportSize({width,height});
      await page.waitForTimeout(300);
      await dimensions(page,true);
     }
     await page.getByRole('button',{name:'返回地点详情之前的视图'}).tap();
     await page.locator('dialog[open]').waitFor({state:'hidden'});
     await page.waitForTimeout(350);
     const restored=await state(page);
     assert.deepEqual(restored,original,scene+' resized detail return');
     await dimensions(page,false);
     assert(await detail.evaluate(el=>el===document.activeElement));
     console.log('PASS',engine.name(),width,scene,'height change 568→700→568, detail and saved map/list state');
    }finally{await page.close();}
   }
  }finally{await browser.close();}
 }
})().catch(error=>{console.error(error);process.exit(1)});

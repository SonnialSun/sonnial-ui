const assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const base=process.env.UI_TEST_URL || 'http://127.0.0.1:8271/';
const evidence=process.env.UI_EVIDENCE || require('node:path').join(__dirname,'../review-evidence');
const snapshot=page=>page.evaluate(()=>({camera:{...camera},day:activeDay,selected,scroll:document.querySelector('.timeline-panel-body').scrollTop,pageScroll:scrollY}));
const pause=page=>page.waitForTimeout(400);
async function touchDrag(session,x,y,dx,dy) {
  await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=8;i++){
    await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:y+dy*i/8}]});
    // Keep touch events distinct so the browser handles a real synthetic gesture.
    await new Promise(resolve=>setTimeout(resolve,25));
  }
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
}
(async()=>{
  const chrome=await chromium.launch({channel:'chrome'});
  try{
    for(const size of [{width:390,height:844},{width:320,height:568}]) {
      const page=await chrome.newPage({viewport:size,isMobile:true,hasTouch:true});
      await page.goto(base+'map-timeline-detail.html');
      await pause(page);
      const session=await page.context().newCDPSession(page);
      const map=await page.locator('[data-viewport]').boundingBox();
      const point=await page.evaluate(()=>{
        const b=document.querySelector('[data-viewport]').getBoundingClientRect();
        for(let y=b.top+65;y<b.bottom-70;y+=10)for(let x=b.left+25;x<b.right-100;x+=10) {
          const n=document.elementFromPoint(x,y);
          if(n?.closest('[data-viewport]')&&!n.closest('.ui-map-pin,.review-route-hit,.review-popup'))return {x,y};
        }
      });
      assert(point,JSON.stringify(map));
      const before=await snapshot(page);
      await touchDrag(session,point.x,point.y,65,18);
      await pause(page);
      const panned=await snapshot(page);
      assert.notDeepEqual(panned.camera,before.camera);
      assert.equal(panned.scroll,before.scroll);
      assert.equal(panned.pageScroll,0);
      await page.getByRole('button',{name:'恢复地图范围'}).tap();
      await page.getByRole('button',{name:'时间轴',exact:true}).tap();
      const list=await page.locator('.timeline-panel-body').boundingBox();
      const preList=await snapshot(page);
      await touchDrag(session,list.x+list.width*0.55,list.y+list.height*0.55,0,-Math.min(180,list.height*.4));
      await pause(page);
      const scrolled=await snapshot(page);
      assert(scrolled.scroll>preList.scroll,JSON.stringify(scrolled));
      assert.deepEqual(scrolled.camera,preList.camera);
      assert.equal(scrolled.pageScroll,0);
      assert.equal(await page.locator('.map-shell-content').evaluate(node=>node.inert),false);
      await page.getByRole('radio',{name:/2027-04-10/}).tap();
      await pause(page);
      const detail=page.getByRole('button',{name:'查看地点详情：山谷入口'});
      await detail.scrollIntoViewIfNeeded();
      await pause(page);
      const datePosition=await snapshot(page);
      assert(datePosition.scroll>0);
      await detail.tap();
      const modal=page.getByRole('dialog',{name:'山谷入口'});
      await modal.waitFor();
      await pause(page);
      const selected=await snapshot(page);
      assert.equal(selected.day,datePosition.day);
      assert.equal(selected.scroll,datePosition.scroll);
      const rect=await modal.boundingBox();
      assert.deepEqual([rect.x,rect.y,rect.width,rect.height],[0,0,size.width,size.height]);
      await page.goBack();
      await modal.waitFor({state:'hidden'});
      await pause(page);
      assert.deepEqual(await snapshot(page),selected);
      await page.goForward();
      await modal.waitFor();
      await modal.getByRole('button',{name:'返回地点详情之前的视图'}).tap();
      await modal.waitFor({state:'hidden'});
      await page.waitForFunction(()=>!history.state?.uiMapDetail);
      assert(await detail.evaluate(node=>document.activeElement===node));
      await page.screenshot({path:evidence+'/chromium-'+size.width+'x'+size.height+'-touch-list-return.png'});
      console.log('PASS Chromium touch '+size.width+'x'+size.height+': single-finger pan, list scroll, no page scroll, date and list position, browser back/forward');
      await page.close();
    }
    const desktop=await chrome.newPage({viewport:{width:1920,height:1080}});
    await desktop.goto(base+'map-timeline-detail.html?scene=explore');
    await desktop.getByRole('button',{name:'查看地点详情：松林观察台'}).click();
    const panel=desktop.locator('#place-detail-column');
    await panel.waitFor();await pause(desktop);
    const layout=await desktop.evaluate(()=>{
      const r=s=>document.querySelector(s).getBoundingClientRect();
      return {map:[r('[data-viewport]').width,r('[data-viewport]').height],panel:[r('#place-detail-column').width,r('#place-detail-column').right],tools:r('[data-tools]').right};
    });
    assert.deepEqual(layout.map,[1920,1080]);assert.deepEqual(layout.panel,[440,1920]);assert(layout.tools<1480);
    await desktop.screenshot({path:evidence+'/chromium-1920-explore-detail.png'});
    await desktop.keyboard.press('Escape');
    await panel.waitFor({state:'hidden'});
    console.log('PASS Chromium 1920x1080 full map, 440px detail column, Escape');
    await desktop.close();
  }finally{await chrome.close();}
  const safari=await webkit.launch();
  try {
    const page=await safari.newPage({viewport:{width:320,height:568},isMobile:true,hasTouch:true});
    await page.goto(base+'map-timeline-detail.html?scene=finished');
    await pause(page);
    const dimensions=await page.evaluate(()=>({viewport:[innerWidth,innerHeight],page:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
      safe:getComputedStyle(document.querySelector('.map-shell')).padding,fit:document.querySelector('meta[name=viewport]').content}));
    assert.deepEqual(dimensions.viewport,dimensions.page);
    assert(dimensions.fit.includes('viewport-fit=cover'));
    const marker=page.getByRole('button',{name:'景点，松林观察台'});
    await marker.tap();
    const mapDetail=page.locator('[data-map-detail]');
    await mapDetail.tap();
    const modal=page.getByRole('dialog',{name:'松林观察台'});
    await modal.waitFor();
    await page.screenshot({path:evidence+'/webkit-320x568-detail.png'});
    await modal.getByRole('button',{name:'返回地点详情之前的视图'}).tap();
    await modal.waitFor({state:'hidden'});
    console.log('PASS WebKit 320x568: tap, detail back, viewport fit and no document overflow; safe area CSS '+dimensions.safe+' (simulated)');
    await page.close();
  }finally{await safari.close();}
})().catch(error=>{console.error(error);process.exit(1)});

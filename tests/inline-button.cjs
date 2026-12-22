const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const base = process.env.UI_TEST_URL || 'http://127.0.0.1:8260/';
const pages = ['index','layout','components','navigation','structure','dialogs','cards','data','feedback','examples','maps','timeline','templates','record-list','map-timeline-detail','practice-settings'];
const evidence = process.env.UI_EVIDENCE;

async function audit(page,id) {
  const report = await page.evaluate(() => {
    const visible = element => element.getClientRects().length && getComputedStyle(element).visibility !== 'hidden';
    const rect = element=>element.getBoundingClientRect();
    const rows = [...document.querySelectorAll('.ui-button--text')].filter(visible).map(button=>{
      const style=getComputedStyle(button), box=rect(button);
      const first=[...button.children].find(visible);
      const range=document.createRange();
      if(!first)range.selectNodeContents(button);
      const start=first?rect(first).left:range.getBoundingClientRect().left;
      const selected=button.getAttribute('aria-pressed')==='true';
      const focus=button.matches(':focus-visible')||button.dataset.uiPreview==='focus';
      return {name:button.getAttribute('aria-label')||button.textContent.trim(),selected,focus,icon:Boolean(button.querySelector('.ui-icon')),outline:style.outlineStyle,underlineColor:style.borderBottomColor,
        padding:[style.paddingLeft,style.paddingRight],border:[style.borderTopWidth,style.borderRightWidth,style.borderBottomWidth,style.borderLeftWidth],
        color:style.color,background:style.backgroundColor,shadow:style.boxShadow,line:style.lineHeight,radius:style.borderRadius,
        start:start-box.left,margin:[style.marginLeft,style.marginRight],height:box.height};
    });
    const groups = [...document.querySelectorAll('.ui-inline-actions,.ui-card-actions')].filter(visible).map(group=>{
      const style=getComputedStyle(group), first=[...group.querySelectorAll('.ui-button--text')].find(visible);
      return {classes:group.className,margin:[style.marginLeft,style.marginRight],padding:[style.paddingLeft,style.paddingRight],
        start:first?rect(first).left-rect(group).left:null};
    });
    const cards = [...document.querySelectorAll('.ui-card--with-footer,.ui-card--media')].filter(visible).map(card=>{
      const title=card.querySelector('.ui-card-title');
      const action=card.querySelector('.ui-card-footer .ui-button--text');
      return title&&action&&visible(action)?{name:title.textContent,delta:rect(action).left-rect(title).left}:null;
    }).filter(Boolean);
    return {total:document.querySelectorAll('.ui-button--text').length,rows,groups,cards,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  for(const row of report.rows) {
    assert.deepEqual(row.padding,['0px','0px'],JSON.stringify(row));
    assert.deepEqual(row.border,['0px','0px',row.focus?'1px':'0px','0px'],JSON.stringify(row));
    assert(row.icon,JSON.stringify(row));
    assert.equal(row.outline,'none',JSON.stringify(row));
    if(row.focus) assert.equal(row.underlineColor,'rgb(23, 24, 26)',JSON.stringify(row));
    assert.equal(row.background,'rgba(0, 0, 0, 0)',JSON.stringify(row));
    assert.equal(row.shadow,'none',JSON.stringify(row));
    assert.equal(row.line,'20px',JSON.stringify(row));
    assert(Math.abs(row.start)<0.6 && row.margin.every(value=>value==='0px') && row.height>=24,JSON.stringify(row));
  }
  for(const group of report.groups) {
    assert.deepEqual(group.margin,['0px','0px'],JSON.stringify(group));
    assert.deepEqual(group.padding,['0px','0px'],JSON.stringify(group));
    assert(group.start===null||Math.abs(group.start)<0.6,JSON.stringify(group));
  }
  for(const card of report.cards) assert(Math.abs(card.delta)<0.6,JSON.stringify(card));
  assert(!report.overflow,id+' horizontal overflow');
  console.log(id,JSON.stringify({total:report.total,visible:report.rows.length,selected:report.rows.filter(row=>row.selected).length,groups:report.groups.length,alignedCards:report.cards.length}));
  return report;
}

async function verify(engine,width) {
  const options=engine===chromium&&process.env.UI_TEST_CHROMIUM_PATH?{executablePath:process.env.UI_TEST_CHROMIUM_PATH}:{};
  const browser=await engine.launch(options);
  const id=engine.name()+'-'+width;
  try {
    const page=await browser.newPage({baseURL:base,viewport:{width,height:820},isMobile:width<800,hasTouch:width<800});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    for(const name of pages) {
      await page.goto(name+'.html');
      await audit(page,id+' '+name);
      if(name==='components') {
        const first=page.locator('main .ui-button--text').first();
        const normal=await first.boundingBox();
        await first.click();
        assert.equal(await first.getAttribute('aria-pressed'),null);
        assert.deepEqual(await first.boundingBox(),normal);
        await audit(page,id+' components-action');
        await first.focus();
        await page.keyboard.press(engine===webkit&&process.platform==='darwin'?'Alt+Tab':'Tab');
        const focused=await page.locator('main .ui-button--text').nth(1).evaluate(button=>({focus:button.matches(':focus-visible'),outline:getComputedStyle(button).outlineStyle,underline:getComputedStyle(button).borderBottomWidth}));
        assert.deepEqual(focused,{focus:true,outline:'none',underline:'1px'});
        const baseline=await page.locator('#inline-baseline').evaluate(paragraph=>{
          paragraph.style.whiteSpace='nowrap';
          const glyphTop=node=>{const range=document.createRange();range.selectNodeContents(node);return range.getBoundingClientRect().top;};
          const measure=()=>{
            const labels=[...paragraph.querySelectorAll(':scope > span,button > span')].map(glyphTop);
            return labels.map(top=>top-labels[0]);
          };
          const normal=measure();
          const buttons=[...paragraph.querySelectorAll('button')];
          buttons.forEach(button=>button.dataset.uiPreview='focus');
          const focus=measure();
          buttons.forEach(button=>delete button.dataset.uiPreview);
          paragraph.style.whiteSpace='';
          return {normal,focus};
        });
        assert([...baseline.normal,...baseline.focus].every(delta=>Math.abs(delta)<0.5),JSON.stringify({id,baseline}));
        const search=page.locator('#gallery-search');
        await search.fill('搜索测试');
        await page.locator('#clear-gallery-search').waitFor();
        await audit(page,id+' clear-search');
        const alignment=await page.evaluate(()=>document.querySelector('#clear-gallery-search').getBoundingClientRect().left-document.querySelector('#gallery-search').getBoundingClientRect().left);
        assert(Math.abs(alignment)<0.6);
        await page.locator('#clear-gallery-search').click();
        assert.equal(await search.inputValue(),'');
        if(evidence){await page.locator('#button-status').scrollIntoViewIfNeeded();await page.screenshot({path:evidence+'/'+id+'-buttons.png'});}
      }
      if(name==='cards') {
        const action=page.locator('.ui-card--media [data-demo-favorite]').first();
        const normal=await action.boundingBox();
        await action.click();
        assert.equal(await action.getAttribute('aria-pressed'),'true');
        assert(Math.abs((await action.boundingBox()).height-normal.height)<0.2);
        await audit(page,id+' card-selected');
        await action.click();
        for(const state of ['计划中','进行中','已完成','待安排']){
          await page.locator('#trip-event-cards select').selectOption({label:state});
          await audit(page,id+' cards-'+state);
        }
        if(evidence){await page.locator('.ui-card--media').first().scrollIntoViewIfNeeded();await page.screenshot({path:evidence+'/'+id+'-side-card.png'});}
      }
      if(name==='templates'&&evidence) await page.screenshot({path:evidence+'/'+id+'-templates.png'});
      if(name==='timeline') {
        for(const state of ['planning','active','finished']){
          await page.locator('#timeline-scene').selectOption(state);
          await audit(page,id+' timeline-'+state);
        }
      }
      if(name==='map-timeline-detail') {
        const marker=page.locator('[data-viewport]').getByRole('button',{name:/松林观察台/});
        await marker.scrollIntoViewIfNeeded();await marker.click();
        await page.locator('.review-popup').waitFor();
        await audit(page,id+' map-preview');
        const action=page.locator('#map-timeline .ui-card').filter({hasText:'松林观察台'}).getByRole('button',{name:'查看地点详情：松林观察台'});
        assert.equal(await page.locator('.review-popup').locator('button,a,input,[role=button]').count(),0);
        await marker.press('Escape');
        await page.locator('.review-popup').waitFor({state:'hidden'});
        if(width<1100) await page.locator('[data-view=list]').click();
        await action.click();
        const locate=page.locator('[data-drawer-locate]:visible');
        await locate.waitFor();
        if(width>=1100)await page.waitForFunction(()=>Math.abs(document.querySelector('#place-detail-column').getBoundingClientRect().width-Math.min(440,Math.max(280,innerWidth*.25)))<1);
        await audit(page,id+' map-detail');
        const pos=await locate.evaluate(button=>button.getBoundingClientRect().left-button.closest('.ui-section-content').querySelector('[data-detail-region]').getBoundingClientRect().left);
        assert(Math.abs(pos)<0.6, 'map detail locate aligns with region');
      }
      if(name==='practice-settings') {
        await page.waitForFunction(()=>typeof deck!=='undefined'&&deck.length>0);
        await page.locator('[data-section=phrases]').check();
        await page.waitForFunction(()=>activeSection==='phrases');
        for(let attempt=0;attempt<66;attempt++){
          if(await page.evaluate(()=>Boolean(card?.dialogue)))break;
          await page.locator('#next').click();
          await page.waitForTimeout(280);
        }
        await page.evaluate(()=>showAnswer());
        await page.locator('#dialogueButton').waitFor();
        await audit(page,id+' practice-dialogue');
        await page.locator('#dialogueButton').click();
        assert(await page.locator('#dialoguePanel').isVisible());
      }
    }
    assert.deepEqual(errors,[]);
  } finally {await browser.close();}
}
(async()=>{
  for(const width of [1280,390,320]) await verify(chromium,width);
  await verify(webkit,390);
})().catch(error=>{console.error(error);process.exitCode=1;});

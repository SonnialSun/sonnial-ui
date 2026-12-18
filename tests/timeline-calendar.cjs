const assert = require('node:assert/strict');
const {chromium,webkit} = require('playwright');
const baseURL = process.env.UI_TEST_URL || 'http://127.0.0.1:8265/';
const evidence = process.env.UI_EVIDENCE;
const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

async function waitHints(page, expected) {
  await page.waitForFunction(value=>{
    const frame = document.querySelector('.ui-date-jump-frame');
    return ['left','right'].every((direction,index)=>
      (getComputedStyle(frame.querySelector('[data-direction="'+direction+'"]')).visibility==='visible' &&
        getComputedStyle(frame.querySelector('[data-direction="'+direction+'"]')).display!=='none')===value[index]);
  },expected);
  const slot = await page.locator('.ui-date-jump-frame').evaluate(frame=>{
    const rect=frame.getBoundingClientRect();
    return frame.querySelector('.ui-date-jump').getBoundingClientRect().left-rect.left;
  });
  assert(Math.abs(slot-(expected[0]?16:0))<0.5,JSON.stringify({slot,expected}));
}

async function verifyDates(page) {
  const result = await page.locator('.ui-date-jump .ui-choice').evaluateAll(choices=>choices.map(choice=>{
    const date = choice.querySelector('time');
    const caption=choice.querySelector('.ui-choice-caption');
    return {date:date.dateTime,day:date.textContent,weekday:caption.textContent,
      gap:caption.getBoundingClientRect().top-date.getBoundingClientRect().bottom,
      label:choice.querySelector('input').getAttribute('aria-label')};
  }));
  for(const entry of result) {
    assert.equal(entry.day,String(Number(entry.date.slice(8))));
    assert.equal(entry.weekday,weekdays[new Date(entry.date+'T00:00:00Z').getUTCDay()]);
    assert.equal(entry.label,entry.date+' '+entry.weekday);
    assert(Math.abs(entry.gap)<0.5,JSON.stringify(entry));
  }
  const sections = await page.locator('.timeline-day[data-dated]').evaluateAll(days=>days.map(day=>({
    date:day.querySelector('h3 time').textContent, title:day.querySelector('h3').textContent,
    range:day.querySelector('.timeline-day-range').textContent,
    eventTimes:[...day.querySelectorAll('.timeline-event-time time, time.timeline-event-time')].map(t=>t.textContent).filter(Boolean).sort()
  })));
  const ordinals=['一','二','三','四','五','六','七','八','九','十'];
  assert.equal(sections.length,result.length);
  for(const [index,day] of sections.entries()) {
    assert.equal(day.date,result[index].date);
    assert(day.title.includes('第'+ordinals[index]+'天'),day.title);
    if(day.eventTimes.length) {
      assert(day.range.includes(day.eventTimes[0]),JSON.stringify(day));
      assert(day.range.includes(day.eventTimes.at(-1)),JSON.stringify(day));
    } else assert.match(day.range,/时间待安排|时间未知|时间未定/);
  }
}

async function verifyRail(page) {
  const report = await page.locator('.timeline-panel-body').evaluate(body=>{
    const rail=body.querySelector('.timeline-rail');
    const rect=rail.getBoundingClientRect();
    const nodes=[...body.querySelectorAll('[data-dated] :is(.timeline-day-node, .timeline-event-node)')];
    const centers=nodes.map(node=>{
      const r=node.getBoundingClientRect(), style=getComputedStyle(node,'::before');
      const isDay=node.classList.contains('timeline-day-node');
      const header=isDay?node.parentElement.getBoundingClientRect():null;
      return {x:r.left+parseFloat(style.left)+parseFloat(style.width)/2,
        y:r.top+parseFloat(style.top)+parseFloat(style.height)/2,day:node.closest('.timeline-day').id,
        isDay,headerCenter:header?header.top+header.height/2:null,headerHeight:header?header.height:null,
        width:parseFloat(style.width),height:parseFloat(style.height),border:style.borderTopWidth,borderColor:style.borderTopColor,radius:style.borderRadius};

    });
    const left=body.getBoundingClientRect().left+body.clientLeft+parseFloat(getComputedStyle(body).paddingLeft);
    const headers=[...body.querySelectorAll('.timeline-day-header')].map(header=>({
      title:header.querySelector('h3').getBoundingClientRect().left,
      range:header.querySelector('.timeline-day-range').getBoundingClientRect().left
    }));
    const rows=[...body.querySelectorAll('.timeline-event')].map(row=>{
      const time=row.querySelector('.timeline-event-time'), slot=row.querySelector('.timeline-event-body');
      const t=time.getBoundingClientRect(), card=slot.getBoundingClientRect();
      return {time:t.left,slot:card.left,gap:card.top-t.bottom,empty:!time.textContent};
    });
    const strip=body.parentElement.querySelector('.ui-date-jump') || document.querySelector('.map-mobile-dates .ui-date-jump');
    const frame=strip.parentElement, hint=frame.querySelector('[data-direction="left"]');
    const leftHint=hint.hasAttribute('data-visible');
    const dateLeading=leftHint ? hint.getBoundingClientRect().left : strip.getBoundingClientRect().left+parseFloat(getComputedStyle(strip).paddingLeft);
    const leftSlot=strip.getBoundingClientRect().left-frame.getBoundingClientRect().left;
    return {rail:{x:rect.left+rect.width/2,top:rect.top,bottom:rect.bottom,width:rect.width},
      centers,hidden:rail.hidden,extra:body.querySelectorAll('.timeline-rail').length,left,headers,rows,dateLeading,leftHint,leftSlot,bodyLeft:body.getBoundingClientRect().left};
  });
  assert.equal(report.extra,1);
  assert(report.centers.length>1);
  assert(!report.hidden);
  assert.equal(report.rail.width,1);
  assert(Math.abs(report.left-report.rail.x-12)<0.5,JSON.stringify(report.rail));
  assert(report.dateLeading < report.rail.x,JSON.stringify({date:report.dateLeading,rail:report.rail.x}));
  assert(Math.abs(report.leftSlot-(report.leftHint?16:0))<0.5,JSON.stringify(report.leftSlot));
  assert(Math.abs(report.rail.x-report.bodyLeft-8)<0.5,JSON.stringify(report.rail));
  for(const header of report.headers) {
    assert(Math.abs(header.title-report.left)<0.5,JSON.stringify(header));
    assert(Math.abs(header.range-report.left)<0.5,JSON.stringify(header));
  }
  for(const row of report.rows) {
    assert(Math.abs(row.slot-report.left)<0.5,JSON.stringify(row));
    if(!row.empty) {
      assert(Math.abs(row.time-row.slot)<0.5,JSON.stringify(row));
      assert(Math.abs(row.gap-4)<0.5,JSON.stringify(row));
    }
  }
  assert.equal(report.centers.filter(c=>c.isDay).length,report.headers.length);
  for(const c of report.centers) {
    assert.equal(c.width,c.isDay?6:8);
    assert.equal(c.border,'1px');
    assert.equal(c.borderColor,'rgb(255, 255, 255)');
    if(c.isDay) {
      assert(Math.abs(c.height-c.headerHeight)<0.5,JSON.stringify(c));
      assert(Math.abs(c.y-c.headerCenter)<1,JSON.stringify(c));
      assert.equal(c.radius,'999px');
    } else {
      assert.equal(c.height,8);
      assert.equal(c.radius,'50%');
    }
    assert(Math.abs(c.x-report.rail.x)<1);
    assert(c.y>=report.rail.top-1 && c.y<=report.rail.bottom+1);
  }
  assert(Math.abs(report.rail.top-report.centers[0].y)<1);
  assert(Math.abs(report.rail.bottom-report.centers.at(-1).y)<1);
  assert(report.centers.some((c,i)=>i>0&&c.day!==report.centers[i-1].day));
  return report.centers.filter(c=>!c.isDay).length;
}
async function verify(engine,width) {
  const browser=await engine.launch();
  const id=engine.name()+'-'+width;
  try {
    const page=await browser.newPage({baseURL,viewport:{width,height:844},isMobile:width<800,hasTouch:width<800});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('timeline.html');
    await page.selectOption('#timeline-scene','finished');
    const root=page.locator('#timeline-demo');
    const strip=page.locator('.ui-date-jump');
    await verifyDates(page);
    await page.waitForTimeout(100);
    const cards=await verifyRail(page);
    assert.equal(await page.locator('.timeline-day-range').first().textContent(),'08:10 – 12:05');
    if(evidence) await page.screenshot({path:evidence+'/'+id+'-finished-calendar.png'});
    if(width<800) {
      await strip.evaluate(el=>el.scrollLeft=(el.scrollWidth-el.clientWidth)/2);
      await waitHints(page,[true,true]);
      if(evidence) await page.screenshot({path:evidence+'/'+id+'-both-arrows.png'});
      await strip.evaluate(el=>el.scrollLeft=0);
      await waitHints(page,[false,true]);
    }
    // Force a narrow containing element even at desktop viewport size.
    await root.evaluate(el=>el.style.maxWidth='220px');
    await waitHints(page,[false,true]);
    await strip.evaluate(el=>el.scrollLeft=(el.scrollWidth-el.clientWidth)/2);
    await waitHints(page,[true,true]);
    await strip.evaluate(el=>el.scrollLeft=el.scrollWidth);
    await waitHints(page,[true,false]);
    await strip.evaluate(el=>el.scrollLeft=0);
    await waitHints(page,[false,true]);
    await root.evaluate(el=>el.style.maxWidth='');
    if(width>=800) await waitHints(page,[false,false]);
    else await waitHints(page,[false,true]);
    await page.selectOption('#timeline-scene','planning');
    await verifyDates(page);
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.timeline-day-range').first().textContent(),'21:20（单个时间点）');
    assert.equal(await page.locator('.timeline-day-range').nth(1).textContent(),'07:05（单个时间点）');
    await verifyRail(page);
    if(width>=800) await waitHints(page,[false,false]);
    if(evidence) await page.screenshot({path:evidence+'/'+id+'-timeline.png'});
    await page.locator('.ui-date-jump input').nth(1).click();
    assert(await page.locator('.ui-date-jump input').nth(1).isChecked());
    await page.locator('.ui-date-jump input').nth(1).press('End');
    assert(await page.locator('.ui-date-jump input').last().isChecked());
    await page.selectOption('#timeline-scene','pending');
    assert.equal(await strip.count(),0);
    assert(await page.locator('.timeline-rail').evaluate(el=>el.hidden));
    await page.selectOption('#timeline-scene','empty');
    assert.equal(await strip.count(),0);
    assert(await page.locator('.timeline-rail').evaluate(el=>el.hidden));
    await page.goto('map-timeline-detail.html');
    if(width<1100) await page.locator('[data-view=list]').tap();
    await verifyDates(page);
    await page.waitForTimeout(100);
    await verifyRail(page);
    assert.deepEqual(await page.locator('.timeline-day-range').allTextContents(),Array(3).fill('09:00 – 16:00'));
    await page.locator('.ui-date-jump input').nth(1).click();
    assert(await page.locator('.ui-date-jump input').nth(1).isChecked());
    assert.match(await page.locator('[data-map-status]').textContent(),/2027-04-10/);
    assert.match(await page.locator('#page-subtitle').textContent(),/2027-04-09 至 2027-04-11/);
    await verifyRail(page);
    if(evidence) await page.screenshot({path:evidence+'/'+id+'-map-timeline.png'});
    assert.deepEqual(errors,[]);
    console.log(id, 'calendar labels, all overflow directions + container resizing, rail through '+cards+' dated events, date/time formats, selection and map passed');
  } finally {await browser.close();}
}
(async()=>{for(const width of [1280,390,320])await verify(chromium,width);await verify(webkit,390)})().catch(error=>{console.error(error);process.exitCode=1;});

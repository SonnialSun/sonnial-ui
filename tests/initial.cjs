const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
(async()=>{for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try{
 const p=await browser.newPage({baseURL:process.env.UI_TEST_URL || 'http://127.0.0.1:8000/',viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 for(const [key,count] of [['words',169],['phrases',66]]){
 let resume;
 const release=new Promise(r=>resume=r);
 await p.route('**/practice.js*',async route=>{await release;await route.continue()},{times:1});
 await p.goto('practice-settings.html',{waitUntil:'commit'});
 await p.tap('[data-section='+key+']');
 assert.equal(await p.innerText('#counter'),'');
 await p.tap('#settingsButton');
 resume();
 await p.waitForLoadState();
 assert.equal(await p.innerText('#counter'),'1 / '+count);
 assert(await p.isVisible('#practiceSettings'));
 assert(await p.locator('#scopeChoices [value='+key+'-all]').isChecked());
 console.log(engine.name(),key,count,'early tap preserved');
 }
 }finally{await browser.close()}
}})()

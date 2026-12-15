// Phone notifications: the Settings page, turning on and off, test message, sign-out cleanup, and the pull-to-update look.
// The browser's push service is stood in for, so nothing leaves this computer.
const {chromium}=require('playwright');const {spawn}=require('child_process');const {makeDB,attach}=require('./fake-supabase.js');
const srv=spawn('python3',['-m','http.server','8774','--directory',__dirname+'/../build/site'],{stdio:'ignore'});
(async()=>{await new Promise(r=>setTimeout(r,800));const b=await chromium.launch();const db=makeDB();const errs=[];const W=ms=>new Promise(r=>setTimeout(r,ms));
const ok=(n,c,x='')=>console.log((c?'PASS ':'FAIL ')+n+(x?'  '+x:''));
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,permissions:['notifications']});
await ctx.addInitScript(()=>{const fake={endpoint:'https://push.example/abc123',toJSON(){return {endpoint:this.endpoint,keys:{p256dh:'x',auth:'y'}}},unsubscribe:async()=>{localStorage.removeItem('fake-push');return true}};
  PushManager.prototype.getSubscription=async function(){return localStorage.getItem('fake-push')?fake:null};
  PushManager.prototype.subscribe=async function(o){if(!(o.applicationServerKey instanceof Uint8Array)||o.applicationServerKey.length!==65)throw new Error('bad key');localStorage.setItem('fake-push','1');return fake};
  const m=window.matchMedia.bind(window);window.matchMedia=q=>q.includes('standalone')?{matches:true,addEventListener(){},addListener(){}}:m(q);});
const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await attach(ctx,db,p);await p.goto('http://localhost:8774/index.html');await W(1000);
await p.fill('#g-name0','Claire Morgan');await p.fill('#g-email','claire@x.com');await p.fill('#g-pw','password123');await p.click('[data-g=signup]');await W(500);
await p.click('[data-g=role][data-v=bride]');await W(150);await p.click('[data-g=start]');await W(1500);
await p.evaluate(()=>settingsSheet());await W(300);ok('settings row',await p.locator('.sheet [data-k=push]').count()===1,await p.textContent('.sheet [data-k=push] .m'));
await p.click('.sheet [data-k=push]');await W(400);await p.screenshot({path:__dirname+'/../build/notify-1-off.png'});
await p.click('[data-act=pushon]');await W(800);ok('turn on saves this phone',db.push.length===1&&db.push[0].prefs.morning===true&&!!db.push[0].tz,JSON.stringify(db.push[0]&&{tz:db.push[0].tz,w:!!db.push[0].wedding_id}));
await p.screenshot({path:__dirname+'/../build/notify-2-on.png'});
await p.click('[data-act=pushpref][data-k=change]');await W(500);ok('pref saved to server',db.push[0].prefs.change===false);
await p.click('[data-act=pushtest]');await W(400);ok('test calls wd-notify',db.calls.some(c=>c.name==='wd-notify'&&c.body.kind==='test'),await p.textContent('.toast').catch(()=>''));
await p.click('[data-act=pushoff]');await W(500);ok('turn off removes it',db.push.length===0);
await p.click('[data-act=pushon]');await W(800);ok('on again',db.push.length===1);
// pull to update: logo and words
await p.evaluate(()=>{closeSheet();document.querySelectorAll('.toast').forEach(x=>x.remove())});await W(300);const cdp=await ctx.newCDPSession(p);const tp=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:200,y}]});
await tp('touchStart',150);for(let y=160;y<=330;y+=20)await tp('touchMove',y);ok('pull shows logo',await p.evaluate(()=>document.querySelector('.ptr .ptrmark')?.textContent==='WD'),await p.evaluate(()=>document.querySelector('.ptrword')?.textContent));
await p.screenshot({path:__dirname+'/../build/notify-3-pull.png',clip:{x:0,y:0,width:390,height:220}});
await tp('touchMove',420);await tp('touchEnd');await W(150);ok('release says Updating',/Updating/.test(await p.evaluate(()=>document.querySelector('.ptrword')?.textContent||'')));
await p.screenshot({path:__dirname+'/../build/notify-4-updating.png',clip:{x:0,y:0,width:390,height:220}});await W(1500);ok('indicator gone after',await p.locator('.ptr').count()===0);
// sign out removes this phone so it stops getting the wedding's reminders
await p.evaluate(()=>cloudSignOut());await W(1500);ok('sign out removes phone',db.push.length===0);
console.log('errs',errs);await b.close();srv.kill();})();

// Help Center pictures: the example wedding at phone size, saved as PNG in build/help-shots.
// Usage: node tests/help-pictures.js [name prefix]. Then convert the ones you need to help/img/<name>.webp, about 600px wide.
// The sign-in and sharing pictures (acct-*, share-code, share-party) are crops of the screenshots tests/sign-in.js and tests/sharing.js save in build/.
require('fs').mkdirSync(__dirname+'/../build/help-shots',{recursive:true});
const {chromium}=require('playwright');const only=process.argv[2]||'';
(async()=>{const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:1000},deviceScaleFactor:2});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{window.open=()=>null;window.print=()=>{};});
await p.goto('file://'+__dirname+'/../build/preview.html');await p.evaluate(()=>{localStorage.clear()});await p.reload();await p.evaluate(()=>{S.seenWelcome=true;save();render()});
const W=ms=>p.waitForTimeout(ms),E=(f,a)=>p.evaluate(f,a);
const reset=async()=>{await E(()=>{document.querySelectorAll('.toast,.cfm,.hzoom').forEach(x=>x.remove());closeSheet();window.scrollTo(0,0)});await W(350)};
async function shot(name,sel,maxH=560,top=0){if(only&&!name.startsWith(only))return;await W(450);const el=await p.$(sel);if(!el){console.log('MISSING',name,sel);return}
 let bx=await el.boundingBox();if(bx.y+top+Math.min(bx.height-top,maxH)>1000){await p.evaluate(d=>window.scrollBy(0,d),bx.y+top-120);await W(250);bx=await el.boundingBox();}const clip={x:Math.max(0,bx.x),y:Math.max(0,bx.y+top),width:Math.min(390,bx.width),height:Math.min(bx.height-top,maxH)};
 await p.screenshot({path:__dirname+`/../build/help-shots/${name}.png`,clip});}
const sheetShot=(name,maxH=620,top=12)=>shot(name,'#layer .sheet',maxH,top);
// navigation
await reset();await shot('nav-tabs','#tabs',120);
await shot('nav-home','.top',330);
await E(()=>go('plan','tasks'));await shot('nav-page','.top',200);
await E(()=>guestSheet(0));await sheetShot('nav-sheet',520);
// search
await reset();await E(()=>{UI.gq='morgan';searchSheet()});await sheetShot('search-results',640);
await E(()=>{UI.gq='';});
// settings
await reset();await E(()=>settingsSheet());await sheetShot('set-menu',700);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('wed')});await sheetShot('set-wed',620);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('contacts')});await sheetShot('set-contacts',520);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('appver')});await sheetShot('set-appver',520);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('data')});await sheetShot('set-data',460);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('remind')});await sheetShot('set-remind',360);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('auto')});await sheetShot('set-auto',520);
await E(()=>{closeSheet();settingsSheet();VER.state='same';setPage('party')});await sheetShot('set-party',420);
// tasks
await reset();await E(()=>go('plan','tasks'));await shot('task-list','#view',560);
await E(()=>taskForm(0));await sheetShot('task-form',620);
await reset();await E(()=>{UI.showDone=true;go('plan','tasks')});await shot('task-done','#view .donecard',360);await E(()=>{UI.showDone=false;render()});
// decisions
await reset();await E(()=>go('plan','questions'));await shot('dec-list','#view',600);
await E(()=>{const i=S.questions.findIndex(q=>q.Status!=='Decided'&&q.Status!=='Done');rowForm('questions',i<0?0:i)});await sheetShot('dec-form',620);
// schedule and lists
await reset();await E(()=>go('plan','dayof'));await shot('sched-list','#view',560);
await E(()=>{const i=S.planner.length-8;rowForm('planner',i)});await sheetShot('sched-form',560);
await reset();await E(()=>go('plan','lists'));await shot('lists','#view',520);
// guests
await reset();await E(()=>go('guests','list'));await shot('guest-top','.top',330);await shot('guest-list','#view',560);
await E(()=>guestSheet(0));await sheetShot('guest-card',600);
await E(()=>guestForm(2));await sheetShot('guest-form',620);
await reset();await E(()=>go('guests','list'));await shot('rsvp-bar','#view .rsvpbar',260);
await E(()=>{document.querySelector('#view .rsvpbar [data-act=rsvp]')?.click()});await W(300);await sheetShot('rsvp-compose',620);
await reset();await E(()=>repliesSheet());await sheetShot('rsvp-replies',520);
await reset();await E(()=>go('guests','seating'));await shot('seat-list','#view',600);
await E(()=>tableSheet(S.people.find(p=>p.Table)?.Table||1));await sheetShot('seat-table',520);
await reset();await E(()=>go('guests','stay'));await shot('stay','#view',520);
// money
await reset();await E(()=>go('money','budget'));await shot('money-budget','#view',600);
await reset();await E(()=>go('money','payments'));await shot('money-pay','#view',560);
await E(()=>payForm());await sheetShot('pay-form',560);
// vendors
await reset();await E(()=>go('vendors','vendors'));await shot('vend-list','#view',600);
await E(()=>vendorSheet(S.vendors.findIndex(v=>v.Phone&&v.Email)));await sheetShot('vend-card',600);
await E(()=>vendorForm(S.vendors.findIndex(v=>v.Phone&&v.Email)));await W(300);await E(()=>{const el=document.getElementById('vf-pw');if(el){el.scrollIntoView({block:'center'})}});await W(400);if(!only||only.startsWith('vend')){const bx=await (await p.$('#vf-pw')).boundingBox();await p.screenshot({path:__dirname+'/../build/help-shots/vend-login.png',clip:{x:0,y:Math.max(0,bx.y-300),width:390,height:420}});}
await reset();await E(()=>go('vendors','places'));await shot('places','#view',480);
await reset();await E(()=>go('vendors','rentals'));await shot('rentals','#view',480);
// share
await reset();await E(()=>go('plan','tasks'));await E(()=>document.querySelector('.top [data-act=share]').click());await W(300);await sheetShot('share-sheet',620);
await reset();await E(()=>go('vendors','vendors'));await E(()=>document.querySelector('.top [data-act=share]').click());await W(300);await sheetShot('share-vendors',560);
// contact windows
await reset();await E(()=>guestSheet(0));await W(200);await E(()=>document.querySelector('#layer .reachln')?.click());await W(300);await sheetShot('reach',560);
// home
await reset();await E(()=>go('home'));await shot('home-week','#view > .card.focus',420);await shot('home-glance','#view > .glance',260);
if(!only||only==='desk'){const d=await b.newPage({viewport:{width:1280,height:800}});await d.goto('file://'+__dirname+'/../build/preview.html');await d.evaluate(()=>{S.seenWelcome=true;save();render()});await d.waitForTimeout(600);await d.screenshot({path:__dirname+'/../build/help-shots/desk-home.png'});}
await reset();console.log('errors',errs);await b.close()})();

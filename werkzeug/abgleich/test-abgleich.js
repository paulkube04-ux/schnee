const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),{Pool}=require('pg');
// Abgleich zwischen Geraeten, mit Testkonto gegen ein lokales Postgres (Socket /tmp/pg, Port 5544) mit supabase-setup.sql + supabase-abgleich.sql.
// node test-abgleich.js offline|online · braucht playwright, pg, three@0.128 (THREE=Pfad zu three.min.js)
const R=path.join(__dirname,'../..'),ED=process.argv[2],U=ED==='online'?'/online/':'/',PORT=ED==='online'?8131:8132,NM='Test-'+ED;
const pool=new Pool({host:'/tmp/pg',port:5544,user:'postgres'});let down=false,loseAnswer=false;
http.createServer((q,s)=>{let p=q.url.split('?')[0];if(p.endsWith('/'))p+='index.html';try{s.end(fs.readFileSync(path.join(R,p)))}catch(e){s.writeHead(404);s.end()}}).listen(PORT);
const rpc=async(f,a)=>{const k=Object.keys(a),r=await pool.query(`select ${f}(${k.map((x,i)=>x+'=>$'+(i+1)).join(',')}) r`,k.map(x=>a[x]&&typeof a[x]==='object'?JSON.stringify(a[x]):a[x]));return r.rows[0].r};
const sv=async()=>{const r=(await pool.query('select data,online,revs from saves where name=$1',[NM])).rows[0];return r};
const col=ED==='online'?'online':'data';const sn=async(i=1)=>{const r=await sv();const s=(r[col].slots||{})[i];return s?s.night:null};
let bad=0;const ok=(w,c,x)=>{console.log((c?'ok     ':'FEHLER ')+w+(x!==undefined?' '+JSON.stringify(x):''));if(!c)bad=1};
let b;async function dev(seed,url=U){const c=await b.newContext();
 await c.addInitScript(s=>{if(!localStorage.getItem('_i')){localStorage.setItem('_i','1');for(const k in s)localStorage.setItem(k,s[k])}},seed||{});
 await c.route('**/*',async r=>{const u=r.request().url();if(u.startsWith('http://localhost:'+PORT))return r.continue();
  if(u.includes('three'))return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(process.env.THREE)});
  const m=u.match(/rpc\/(\w+)/);if(m){if(down)return r.abort();try{const o=await rpc(m[1],r.request().postDataJSON());if(loseAnswer&&m[1]==='schnee_sync'){loseAnswer=false;return r.abort()}return r.fulfill({json:o})}catch(e){console.log('SQLERR',m[1],e.message);return r.abort()}}
  return r.abort()});
 const p=await c.newPage();p.on('pageerror',e=>{console.log('PAGEERR',e.message.slice(0,200));bad=1});await p.goto('http://localhost:'+PORT+url,{waitUntil:'commit'});
 await p.waitForFunction(()=>{try{return G.mode==='title'&&!!P&&!!$('cl-sync').onclick}catch(e){return false}},null,{timeout:60000});await p.evaluate(()=>{window.requestAnimationFrame=()=>0});return p}
const N=p=>p.evaluate(()=>P.night),login=p=>p.evaluate(n=>cloudLogin(n,'1234',false),NM),sync=p=>p.evaluate(()=>cloudSync());
const night=(p,n)=>p.evaluate(async n=>{P.tut=2;P.night=n;await new Promise(r=>setTimeout(r,3));saveGame(false);nightBackup();await cloudSync()},n);
const wake=p=>p.evaluate(async()=>{document.dispatchEvent(new Event('visibilitychange'));await cloudSync()});
const alt=p=>p.evaluate(()=>readAlt(1).map(x=>x.p.night));
module.exports=(async()=>{b=await chromium.launch();
 await rpc('schnee_register',{p_name:NM,p_pin:'1234'});const pre=ED==='online'?'schnee-online':'schneetreiben';
 // old world: server (normal game) at night 3 with the LATER time, laptop night 5 only local, phone 3
 const T=Date.now()-1e6;const q=await dev({});const base=await q.evaluate(()=>newProfile());await q.context().close();const mk=(n,at)=>JSON.stringify(Object.assign({},base,{tut:2,night:n,at}));
 await rpc('schnee_save',{p_name:NM,p_pin:'1234',p_data:{v:1,slots:{1:JSON.parse(mk(3,T+500000)),2:null,3:null},bak:{}}});
 const cl=JSON.stringify({n:NM,p:'1234'});
 const [h,a]=await Promise.all([dev({[pre+'-s1']:mk(3,T+500000),[pre+'-online']:cl}),dev({[pre+'-s1']:mk(5,T),[pre+'-online']:cl})]);
 await sync(h);await sync(a);
 ok('Laptop hat Nacht 5 nur lokal, Server Nacht 3 mit spaeterer Uhrzeit: Laptop bleibt 5',await N(a)===5&&await sn()===5,[await N(a),await sn()]);
 await wake(h);ok('Handy zieht beim Zurueckkehren nach',await N(h)===5,await N(h));
 if(ED==='online')ok('Normales Spiel unveraendert',(await sv()).data.slots[1].night===3);else ok('Alte Seite wird abgewiesen',(await rpc('schnee_save',{p_name:NM,p_pin:'1234',p_data:{slots:{}}})).err==='netz'&&await sn()===5);
 await night(a,6);await h.evaluate(()=>{saveGame(false)});await sync(h);
 ok('Veraltetes Handy speichert: Nacht 6 bleibt, Handy bekommt sie, sein Stand bleibt unter Backups',await sn()===6&&await N(h)===6&&(await alt(h))[0]===5,[await sn(),await N(h),await alt(h)]);
 // running night on phone while laptop goes on
 await h.evaluate(()=>{G.live=true;G.mode='play';G.money=P.money;G.startMoney=P.money});await night(a,7);await h.evaluate(()=>saveGame());await sync(h);
 ok('Laufende Nacht wird nicht gestoert, Hinweis',await N(h)===6&&await sn()===7&&await h.evaluate(()=>CL.late&&CL.told));
 await h.evaluate(async()=>{toTitle();await cloudSync()});ok('Im Hauptmenue geholt',await N(h)===7,await N(h));
 // restored backup stays restored
 await a.evaluate(async()=>{const p=readBak(1)[1].p;localStorage.setItem(SLOTKEY+1,JSON.stringify(p));useSlot(1);saveGame(false);await cloudSync()});await wake(h);
 ok('Zurueckgeladenes Backup gilt ueberall',await sn()===6&&await N(h)===6,[await sn(),await N(h)]);
 // offline, lost answer
 down=true;await night(a,8);ok('Ohne Netz: Hinweis',await a.evaluate(()=>/keine Verbindung/.test($('t-cloud').textContent)&&!!CL.name));down=false;await wake(a);ok('Danach hochgeladen',await sn()===8);
 loseAnswer=true;await night(a,9);await night(a,10);ok('Verlorene Antwort: kein falscher Konflikt',await sn()===10&&!(await alt(a)).includes(9),[await sn(),await alt(a)]);
 await wake(h);await a.evaluate(()=>{for(let i=0;i<3;i++){P.night=11+i;P.at=0;saveGame(false);cloudSync()}return cloudSync()});ok('Schnell hintereinander gespeichert',await sn()===13,await sn());
 await a.evaluate(()=>$('cl-sync').click());await a.waitForTimeout(300);ok('Knopf',await a.evaluate(()=>$('cl-msg').textContent)==='Online gespeichert.');
 // wiped device
 const c=await dev({});await login(c);ok('Leeres Geraet holt den Stand',await N(c)===13&&await sn()===13);
 // somebody else's account on this device: theirs stays theirs
 await rpc('schnee_register',{p_name:NM+'-2',p_pin:'1234'});await rpc('schnee_sync',{p_name:NM+'-2',p_pin:'1234',p_ed:ED,p_slots:{1:{base:0,p:JSON.parse(mk(2,T))}}});
 await c.evaluate(n=>{cloudOut();return cloudLogin(n,'1234',false)},NM+'-2');const o2=(await pool.query('select data,online from saves where name=$1',[NM+'-2'])).rows[0][col].slots[1].night;
 ok('Anderes Konto auf demselben Geraet: dessen Stand gilt, der alte bleibt als Kopie',await N(c)===2&&o2===2&&(await alt(c)).includes(13)&&await sn()===13,[await N(c),o2,await alt(c)]);
 // delete
 await wake(h);await a.evaluate(async()=>{localStorage.removeItem(SLOTKEY+1);const m=clMeta();m.s[1].del=1;clMetaSave(m);useSlot(1);await cloudSync()});await wake(h);
 ok('Loeschen gilt ueberall, Kopie bleibt auf dem Handy',await sn()===null&&await h.evaluate(()=>!readSlot(1))&&(await alt(h))[0]===13,[await sn(),await alt(h)]);
 const r=await h.evaluate(async()=>{const o={};await cloudLogin('Test-gibtsnicht','1234',false);o.t=$('cl-msg').textContent;o.n=CL.name;return o});ok('Falscher Name',/gibt es noch nicht/.test(r.t)&&!r.n,r);
 await h.evaluate(()=>{renderOpts();renderBak()});ok('Liste zeigt Stand vom anderen Geraet',await h.evaluate(()=>/Anderes Gerät/.test($('bk-list').textContent)));
 await b.close();process.exit(bad)})().catch(e=>{console.log(e);process.exit(1)});

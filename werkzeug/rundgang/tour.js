// node tour.js <root> <outdir> <pers|elev|luft> [von] [bis] [filterName]
const L = require('./lib'), fs = require('fs');(async()=>{const [,,ROOT,OUT,WAS,VON,BIS,NAME]=process.argv;fs.mkdirSync(OUT,{recursive:true});
const {pg,done}=await L(ROOT);
const N=await pg.evaluate(([WAS,NAME])=>{
  const S=[]; const inP=(x,y)=>x>W.play.x0-60&&x<W.play.x1+60&&y>W.play.y0-60&&y<W.play.y1+60;
  if(WAS==='luft'){ for(let y=W.play.y1-110;y>W.play.y0;y-=220) for(let x=W.play.x0+180;x<W.play.x1+100;x+=360) S.push({x,y,n:Math.round(x)+','+Math.round(y)}); }
  else { const step=WAS==='pers'?75:92; const sts=W.streets.filter(s=>s.segs.some(g=>!g.out)&&(WAS==='pers'||s.c<4)).slice().sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
    for(const s of sts){ if(NAME&&!s.name.includes(NAME))continue; const G=s.segs; let L=0; for(const g of G)L+=g.len; if(L<(WAS==='pers'?35:22))continue; const n=Math.max(1,Math.round(L/step));
      for(let i=0;i<n;i++){ let h=L*(WAS==='pers'?(i+.12)/n:(i+.5)/n),g=G[G.length-1]; for(const q of G){ if(h<=q.len){g=q;break;} h-=q.len; } if(g.out)continue; const x=g.ax+g.dx*Math.min(h,g.len),y=g.ay+g.dy*Math.min(h,g.len); if(!inP(x,y))continue;
        if(WAS==='pers')S.push({x,y,dx:g.dx,dy:g.dy,n:s.name+' '+Math.round(x)+','+Math.round(y)}); else for(const k of [1,-1]) S.push({x,y,nx:-g.dy*k,ny:g.dx*k,hw:Math.min(48,L/2+3),n:s.name+(k>0?' L ':' R ')+Math.round(x)+','+Math.round(y)+' '+['O','NO','N','NW','W','SW','S','SO'][((Math.round(Math.atan2(g.dx*k,-g.dy*k)/Math.PI*4)%8)+8)%8]}); } } }
  window.ST=S;
  if(WAS==='elev')for(const k of ['crown','bush','trunk','parked','parkedK','parkedH','parkedS','parkedV'])if(I[k]&&I[k].ch)for(const c of I[k].ch.values())c.mesh&&c.mesh.layers.set(5);
  if(WAS==='elev')for(const f of FAR)f.mesh.layers.set(5);
  return S.length;},[WAS,NAME]);
const cfg={pers:[520,292,3,5],elev:[780,212,2,7],luft:[780,520,2,3]}[WAS],per=cfg[2]*cfg[3],P=Math.ceil(N/per);console.log(N,'Bilder',P,'Bögen');
const idx=[];
for(let p=+(VON||0);p<Math.min(P,+(BIS||P));p++){
  const u=await pg.evaluate(([p,per,cfg,WAS])=>{const S=T.sheet(...cfg),K=WAS==='luft'?1.5:1.6;T.size(Math.round(cfg[0]*K),Math.round(cfg[1]*K));
    for(const s of ST.slice(p*per,p*per+per)){ if(WAS==='pers')T.pers(s.x,s.y,s.dx,s.dy,4.6,0,68); else if(WAS==='elev'){T.elev(s.x,s.y,s.nx,s.ny,48,25);} else { const c=T.pc||(T.pc=new THREE.PerspectiveCamera(60,1.5,1,1500)); c.fov=50;c.aspect=1.5;c.updateProjectionMatrix();c.position.set(s.x,270,-(s.y-165));c.lookAt(s.x,0,-s.y);T.draw(c,s.x,s.y,700);} T.put(S,s.n,WAS==='pers'?1.3:1.2);} return T.url(S);},[p,per,cfg,WAS]);
  fs.writeFileSync(OUT+'/'+WAS+String(p).padStart(3,'0')+'.jpg',Buffer.from(u.split(',')[1],'base64'));
}
await done()})().catch(e=>{console.error(e);process.exit(1)});

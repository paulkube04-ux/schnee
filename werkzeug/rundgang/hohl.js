// Hohle Häuser: Boden jedes Hauses leuchtet mit seiner Nummer; alles, was man davon sieht, ist ein Loch
const L=require('./lib'),fs=require('fs');(async()=>{const [,,ROOT,OUT,teil,von]=process.argv;const {pg,done}=await L(ROOT);
const r=await pg.evaluate(([teil,von])=>{
 const g=new THREE.BufferGeometry(),p=[],c=[];const skip=new Set(W.durchH.keys());let hi=-1;window.HC2=[];
 for(const h of W.d.hs){hi++;const rs=h[7].map(hsRing);HC2.push([...centroid(rs[0]),h[3]/10,h[0]]);if(skip.has(hi)||Math.abs(ringArea(rs[0]))<12)continue;
  const sh=rs.map((r,ri)=>{const n=r.length/2,o=[],s=(ringArea(r)>0)===(ri===0)?1:-1;for(let k=0;k<n;k++){const a=[r[2*((k+n-1)%n)],r[2*((k+n-1)%n)+1]],b=[r[2*k],r[2*k+1]],d=[r[2*((k+1)%n)],r[2*((k+1)%n)+1]];let x1=b[0]-a[0],y1=b[1]-a[1],l=hyp(x1,y1)||1;x1/=l;y1/=l;let x2=d[0]-b[0],y2=d[1]-b[1];l=hyp(x2,y2)||1;x2/=l;y2/=l;let nx=-(y1+y2)*s,ny=(x1+x2)*s;l=hyp(nx,ny)||1;o.push(b[0]+nx/l*.45,b[1]+ny/l*.45);}return o;});
  const T=triangulate(sh),z=terrH(...centroid(rs[0]))+.9,id=hi+1;for(const f of T.faces)for(const i of f){p.push(T.vx[i],z,-T.vy[i]);c.push((id&255)/255,(id>>8&255)/255,1);}}
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
 const mk=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false}));mk.frustumCulled=false;const S2=new THREE.Scene();S2.add(mk);
 for(const k of ['glow'])for(const q of I[k].ch.values())q.mesh.layers.set(5);
 const blk=new THREE.MeshBasicMaterial({color:0,side:THREE.DoubleSide,fog:false});scene.background=new THREE.Color(0);
 const WW=640,HH=360;T.size(WW,HH);renderer.shadowMap.autoUpdate=false;const gl=renderer.getContext(),buf=new Uint8Array(WW*HH*4),hit=new Map();
 T.draw=(cam,x,y)=>{camera.position.copy(cam.position);cam.updateMatrixWorld();sqTick([cam]);scene.overrideMaterial=blk;renderer.autoClear=true;renderer.render(scene,cam);renderer.autoClear=false;renderer.render(S2,cam);renderer.autoClear=true;gl.readPixels(0,0,WW,HH,gl.RGBA,gl.UNSIGNED_BYTE,buf);const m=new Map();for(let i=0;i<buf.length;i+=4)if(buf[i+2]===255){const id=buf[i]+buf[i+1]*256-1;m.set(id,(m.get(id)||0)+1);}
  for(const [id,n] of m)if(n>5){let h=hit.get(id);if(!h)hit.set(id,h=[0,0,0]);h[2]++;if(n>h[0]){h[0]=n;h[1]=T.lab;}}};
 let n=0;
 if(teil==='oben'){const o=T.ortho;for(let y=W.play.y0-40;y<W.play.y1+40;y+=50)for(let x=W.play.x0-40;x<W.play.x1+40;x+=80){o.left=-40;o.right=40;o.top=25;o.bottom=-25;o.near=1;o.far=200;o.updateProjectionMatrix();o.up.set(0,0,-1);o.position.set(x,120,-y);o.lookAt(x,0,-y);T.lab='o '+x+','+y;T.draw(o,x,y);n++;}}
 else for(const s of W.segs){if(s.out||s.i%2!=von)continue;for(let h=6;h<s.len;h+=24){const x=s.ax+s.dx*h,y=s.ay+s.dy*h;for(const k of [0,1,2,3]){const a=[[s.dx,s.dy],[-s.dy,s.dx],[-s.dx,-s.dy],[s.dy,-s.dx]][k];T.lab=k+' '+Math.round(x)+','+Math.round(y)+' '+s.st.name;T.pers(x,y,a[0],a[1],5,0,70,k%2?8:5);n++;}}}
 return {n,hit:[...hit].map(([i,h])=>[i,...h,HC2[i].map(v=>Math.round(v))]).sort((a,b)=>b[1]-a[1])};
},[teil,+von]);fs.writeFileSync(OUT,JSON.stringify(r));console.log(teil,von,r.n,r.hit.length,JSON.stringify(r.hit.slice(0,25)));await done()})()

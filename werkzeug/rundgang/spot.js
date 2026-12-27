// node spot.js root out.jpg cols w h "p x y dx dy h fov" | "o x y halbe" ...
const L=require('./lib'),fs=require('fs');(async()=>{const [,,ROOT,OUT,cols,w,h,...V]=process.argv;const {pg,done}=await L(ROOT);
const u=await pg.evaluate(([V,cols,w,h])=>{const S=T.sheet(w,h,cols,Math.ceil(V.length/cols));T.size(w*1.6|0,h*1.6|0);for(const v of V){const a=v.split(' '),n=a.slice(1).map(Number);if(a[0]==='p')T.pers(n[0],n[1],n[2],n[3],n[4]||4.6,0,n[5]||68,n[6]);
else if(a[0]==='q'){const c=T.pc||(T.pc=new THREE.PerspectiveCamera(60,16/9,.3,1200));c.fov=n[6]||60;c.aspect=w/h;c.updateProjectionMatrix();c.position.set(n[0],n[2],-n[1]);c.lookAt(n[3],n[5],-n[4]);T.draw(c,n[3],n[4],600);}
else{const o=T.ortho,k=n[2]||30;o.left=-k;o.right=k;o.top=k*h/w;o.bottom=-k*h/w;o.near=1;o.far=250;o.updateProjectionMatrix();o.up.set(0,0,-1);o.position.set(n[0],150,-n[1]);o.lookAt(n[0],0,-n[1]);T.draw(o,n[0],n[1],600);}T.put(S,v,1.3);}return T.url(S);},[V,+cols,+w,+h]);
fs.writeFileSync(OUT,Buffer.from(u.split(',')[1],'base64'));await done()})()

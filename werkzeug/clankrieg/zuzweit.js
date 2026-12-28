/* ================= zu zweit an einem Rechner, jeder mit eigenem Konto =================
   "Zweiten Spieler hinzufügen" opens zu-zweit.html: the same page twice, side by side. The two halves know nothing of each other,
   they meet in the city over the server like two computers would. What keeps them apart is in the head of the page (ZZ). */
function zzGo() { $('p-zz').textContent = 'Speichert …'; const go = () => { if (G.live && G.mode === 'pause') $('p-menu').click(); location.href = 'zu-zweit.html'; }; zzSave().then(go, go); }
/* everything on its way to the server, but never longer than three seconds */
function zzSave() {
  if (G.live) { saveGame(); clearTimeout(RVK.saveT); }
  const push = async () => { while (RVK.pushing) await new Promise(ok => setTimeout(ok, 50)); await rvkPush(); };
  const w = []; if (G.rvk) w.push(push()); if (CL.name) w.push(cloudSync());
  return Promise.race([Promise.all(w), new Promise(ok => setTimeout(ok, 3000))]);
}
const zzCan = () => cloudOn() && !TCH.on;          // a computer thing: on a phone there is no room for two
let _zzSure = 0;
function zzQuit(b) {
  if (Date.now() - _zzSure > 4000) { _zzSure = Date.now(); b.textContent = 'Für beide beenden? Nochmal drücken'; setTimeout(() => { b.textContent = 'Zu zweit beenden'; }, 4000); return; }
  b.textContent = 'Speichert …'; ZZ.host.quit();
}
function zzPause() {
  $('p-zz').hidden = !ZZ && (!zzCan() || G.tutor || !!G.rm || G.admin); $('p-zz').textContent = ZZ ? 'Zu zweit beenden' : 'Zweiten Spieler hinzufügen';
  $('p-zzpad').hidden = !ZZ; _zzSure = 0;
  if (ZZ) { $('p-coop').hidden = true; $('p-coopcar').hidden = true; } else if (G.rvk && !CO.on) $('p-coop').textContent = 'Zu zweit auf diesem Konto';
}
/* Start on a second controller in the clan city: ask, never join by itself */
function zzAsk() { setPause(true); if ($('p-zz').hidden) return; PAD.focus = '#p-zz'; padUI(true); $('p-zz').focus(); }
function zzTitle() { $('t-zz').hidden = !!ZZ || !zzCan(); }
function zzBoot() {
  $('t-zz').onclick = zzGo; $('p-zz').onclick = () => ZZ ? zzQuit($('p-zz')) : zzGo(); $('p-zzpad').onclick = () => ZZ.host.swap(); zzTitle();
  if (!ZZ) return;
  document.documentElement.classList.add('zz'); ZZ.styles();
  if (!SPAR) { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25)); resize(); }          // two cities on one graphics card
  OPT.quer = ZZ.host.quer(); ZZ.split = q => { OPT.quer = q; saveOpt(); splitShow(); }; splitShow();          // the frame around both halves decides, see splitSet
  ZZ.wake = () => { auInit(); }; ZZ.save = zzSave; ZZ.name = () => CL.name; ZZ.live = () => G.live;
  if (CL.name) rvkMenu();
  ZZ.host.ready(ZZ.n);
}
/* each half belongs to the account it was opened for: its storage carries that name, and the same account in both halves would be one player in two cars */
function zzOther(name) { return !!ZZ && String(name).trim().toLowerCase() !== ZZ.host.name(ZZ.n).toLowerCase(); }


/* ============================================================
   CONTROLLER AND TIME: what a race against another player needs on a controller, and nothing online that stops the clock.
   - a race with the buttons that take an order: yes offers or accepts, no declines, left and right change the stake
   - the map, the menu, the messages, a scratch card, a talk: the city goes on behind them. The car rolls to a stop, the police keep
     coming, and whoever is caught there finds himself back on the street. Only the workshop is a roof over your head, and nobody gets
     in there with somebody on his heels. The clock runs in it too
   Hooked in by controller.py, which bauen.py runs after zuzweit.py. dlgLive() is true for all of it, not just for windows at a pillar.
   ============================================================ */
const CK = { aim: 0, rc: null, at: 0, keys: '', on: false, chip: '' };

/* ---------- the clock ---------- */
/* a window over the running city. Two on one account share the screen: a talk or a scratch card of theirs still stops the game, map and menu do not */
const ckOver = () => !!(G.rvk && G.live && !G.over && (G.mode === 'map' || G.mode === 'pause' || G.mode === 'inbox' || (!CO.on && (G.mode === 'los' || G.mode === 'talk' || G.mode === 'gift' || G.mode === 'info'))));
const ckGarage = () => !!(G.rvk && G.live && !G.over && G.mode === 'garage' && GAR_UI.ctx === 'shift');
const ckBusy = () => G.rvk && G.mode !== 'play';          // eyes elsewhere: no new order rings and the one that rings waits
/* somebody is after me: no way into the workshop */
const ckHunted = () => !!(G.rvk && (G.heat > 0 || (G.rev && G.rev.chase) || (G.inkasso && GOONS.some(g => g.on && !g.leave && g.near < 120))));
/* nobody is at the wheel: roll out gently, then hold. The handbrake at full speed would throw the car across the road */
function ckRoll() { const v = PL.vf; return Math.abs(v) < 1.5 ? [0, true] : [v > 0 ? -.35 : .35, false]; }
/* in the workshop: off the street, so no traffic and no police, but the clock, the orders and the Reviere go on */
function ckInside(dt) { G.clock += dt * .75; revTick(dt); if (ckGarage()) updJobs(dt); }
/* something on the street needs me now (stopped, caught, wrecked, six o'clock): whatever lies over it goes away */
function ckShut(all) {
  if (!G.rvk) return; if (all && ckGarage()) closeGarage(); if (!ckOver()) return;
  if (!$('opts').hidden) closeOpts(); if (!$('sound').hidden) closeSound(); if (!$('career').hidden) closeCareer(); if (!$('help').hidden) closeHelp(); if (!$('lb').hidden) closeLb();
  if (G.mode === 'map') toggleMap(); else if (G.mode === 'pause') setPause(false); else if (G.mode === 'inbox') closeInbox(); else if (G.mode === 'talk') talkClear();
  else if (G.mode === 'info') infoClose(); else if (G.mode === 'gift') closeGift();
  else if (G.mode === 'los') { if (LOS.cur && !LOS.cur.done) revealLos(); LOS.cur = null; $('los').hidden = true; G.mode = 'play'; }          // the card counts, win or lose
  G.mode = 'play';
}
/* a first-time hint stops nobody in a city that does not wait: it comes as a message and can be read again on the phone */
function ckTip(it) { sms('Kurz erklärt', it.t + ': ' + it.l.join(' ')); }
/* over the map, the menu and the workshop: that the city goes on, and who is coming. The messages of the street show there as well */
/* the race bar and the rows of the running job share the bottom of the screen: the bar goes on top of them */
function ckLift() {
  if ((CK.lt = (CK.lt || 0) + 1) % 6) return; const j = $('job').getBoundingClientRect(), row = [...$('job').children].some(e => e.offsetHeight), up = row && !$('duel-bar').hidden, y = up ? Math.round(innerHeight - j.top + 8) + 'px' : '';
  document.body.classList.toggle('ck-job', row); document.body.classList.toggle('ck-lift', up); if (CK.ly !== y) { CK.ly = y; $('duel-bar').style.bottom = y; }
}
function ckFrame() {
  ckLift();
  if (CK.back) { CAM.oy *= .88; CAM.op *= .88; if (Math.abs(CAM.oy) + Math.abs(CAM.op) < .02) { CAM.oy = CAM.op = 0; CK.back = false; } }          // the finger is off the street: the view swings back behind the car
  const over = ckOver(), on = over || ckGarage();
  if (on !== CK.on) { CK.on = on; document.body.classList.toggle('ck-over', on); const t = $('toasts'); if (on) document.body.append(t); else $('hud').insertBefore(t, $('pops')); }
  document.body.classList.toggle('ck-map', over && G.mode === 'map');          // the map has its own line at the top
  let txt = '', bad = false;
  if (on) {
    const rc = DUEL.rc; let near = 1e9; for (const c of COPS) if (c.on && c.mode === 'chase') near = Math.min(near, c.near);
    const C = G.rev && G.rev.chase; let gn = 1e9; if (C) for (const c of C.cars) if (c.on && !c.leave) gn = Math.min(gn, c.near);
    if (over && G.heat > 0) { bad = true; txt = near < 250 ? 'Polizei hinter dir · ' + m10(near) : 'Die Polizei sucht dich'; }
    else if (over && C) { bad = true; txt = 'Sie sind hinter dir her' + (gn < 400 ? ' · ' + m10(gn) : ''); }
    else if (rc && rc.st === 'asked') { const p = NET.peers.get(rc.id); txt = (p ? p.n : 'Jemand') + ' will ein Rennen um ' + eur0(rc.bet) + ' · zurück auf die Straße zum Antworten'; }
    else txt = over ? 'Die Stadt läuft weiter' : 'Die Uhr läuft weiter';
  }
  const key = (bad ? '!' : '') + txt; if (key === CK.chip) return; CK.chip = key; const el = $('ck-chip'); el.textContent = txt; el.hidden = !txt; el.classList.toggle('bad', bad);
}

/* ---------- a race on the buttons ---------- */
/* what the bar offers me right now: 'asked' = somebody wants an answer, 'near' = I could offer one */
function ckRaceSt() {
  if (!NET.sb || !NET.ws || !G.rvk || !G.live || G.mode !== 'play' || DLG || duelOn() && !DUEL.rc) return ''; const rc = DUEL.rc, now = performance.now();
  if (rc) return rc.st === 'asked' && now < rc.until ? 'asked' : ''; return now >= DUEL.askT && duelMax() >= 10 && duelNear() ? 'near' : '';
}
const ckAim = () => CK.aim > performance.now();
/* yes, no, less, more: true if the race took the button, false if it means what it always means.
   Offering takes two presses: the first picks up the bar and gives left and right to the stake, the second sends it. An order that is ringing goes first.
   A question that has only just come up does not take a press that was meant for the order */
function ckRace(a) {
  const st = ckRaceSt(), now = performance.now(); if (!st) return false;
  if (st === 'asked') {
    if (now - CK.at < 700) return !G.offer;
    if (a === 'yes') duelAsk(); else if (a === 'no') duelNo(); else duelStep(a === 'more' ? 1 : -1); return true;
  }
  if (!ckAim()) { if (a !== 'yes' || G.offer) return false; CK.aim = now + 8000; sfx('click'); return true; }
  if (a === 'yes') { CK.aim = 0; duelAsk(); } else if (a === 'no') { CK.aim = 0; sfx('click'); } else { CK.aim = now + 8000; duelStep(a === 'more' ? 1 : -1); }
  return true;
}
/* the controller: which buttons the race has just taken, so they do not change the radio as well */
function ckPad(hit, B) {
  const eat = {}, on = (k, a) => { if (k && !eat[k] && hit(k) && ckRace(a)) eat[k] = 1; };
  on(B.yes || 'up', 'yes'); on(B.no || 'down', 'no'); on('left', 'less'); on('right', 'more'); return eat;
}
/* the bar shows which button does what, for the device in use */
function ckKeys() {
  const rc = DUEL.rc; if (rc !== CK.rc) { CK.rc = rc; CK.at = performance.now(); if (rc) CK.aim = 0; if (rc && rc.st === 'asked') rumble(.5, .6, 260); }
  const st = ckRaceSt(), asked = st === 'asked', aim = asked || (st === 'near' && ckAim()), pad = PAD.act, L = PLBL[PAD.kind], off = !st || (TCH.on && !pad);
  const yes = off || (st === 'near' && !aim && G.offer) ? '' : pad ? L[OPT.pad.yes || 'up'] : hint('yes'), no = off || !aim ? '' : pad ? L[OPT.pad.no || 'down'] : hint('no'), key = [yes, no, aim, pad, off, asked].join('|');
  if (key === CK.keys) return; CK.keys = key;
  const set = (el, k) => { if (k) el.dataset.k = k; else delete el.dataset.k; }, bar = $('duel-bar');
  set($('duel-btn'), yes); set($('duel-no'), no); set($('duel-less'), aim && pad && !off ? '←' : ''); set($('duel-more'), aim && pad && !off ? '→' : '');
  bar.classList.toggle('ck-quiet', !off && pad && !aim); document.body.classList.toggle('ck-race', asked && !off);
  const h = $('duel-help'), t = off || asked || !aim ? '' : (pad ? '← → Einsatz' : '− + Einsatz') + ' · ' + yes + ' anfragen · ' + no + ' doch nicht'; h.textContent = t; h.hidden = !t;
}

/* ---------- text fields on the controller: a keyboard on the screen ---------- */
const CKT = { el: null, find: null, up: false };
const ckText = el => !!el && !el.readOnly && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|password|search|)$/.test(el.getAttribute('type') || '')));
/* the field may be drawn anew while the keyboard is open: look for its twin then */
function ckField() { if (CKT.el && !CKT.el.isConnected) CKT.el = [...document.querySelectorAll('input, textarea')].find(x => (CKT.id ? x.id === CKT.id : x.placeholder === CKT.ph)) || null; return CKT.el; }
function ckType(el) {
  CKT.el = el; CKT.id = el.id; CKT.ph = el.placeholder; CKT.num = el.inputMode === 'numeric'; CKT.up = !CKT.num && !el.value && el.getAttribute('autocapitalize') !== 'off'; CKT.was = document.activeElement;
  $('ck-kb-t').textContent = el.getAttribute('aria-label') || el.placeholder || 'Name'; ckKeysDraw(); $('ck-kb').hidden = false; focusEl($('ck-kb').querySelector('[data-c]'));
}
function ckKeysDraw() {
  const box = $('ck-kb-k'), cur = document.activeElement, was = cur && cur.dataset ? cur.dataset.c : null; box.textContent = '';
  for (const r of CKT.num ? ['123', '456', '789', '0'] : ['1234567890', 'qwertzuiopü', 'asdfghjklöä', 'yxcvbnmß-_.']) {
    const row = document.createElement('div'); for (const c of r) { const b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; b.textContent = CKT.up && c !== 'ß' ? c.toUpperCase() : c; row.append(b); } box.append(row);
  }
  $('ck-kb-up').hidden = $('ck-kb-sp').hidden = CKT.num; $('ck-kb-up').classList.toggle('on', CKT.up); if (was != null) { const b = box.querySelector('[data-c="' + was + '"]'); if (b) focusEl(b); } ckShow();
}
function ckShow() { const el = ckField(); $('ck-kb-v').textContent = el ? (el.type === 'password' ? '•'.repeat(el.value.length) : el.value) || ' ' : ' '; }
function ckPut(c) {
  const el = ckField(); if (!el) return ckTypeEnd(); let v = el.value;
  if (c === '<') v = v.slice(0, -1); else { if (el.maxLength > 0 && v.length >= el.maxLength) { sfx('bad'); return; } v += CKT.up && c !== 'ß' ? c.toUpperCase() : c; }
  el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); sfx('click'); if (CKT.up && c !== '<') { CKT.up = false; ckKeysDraw(); } ckShow();
}
function ckTypeEnd() { const el = ckField(); $('ck-kb').hidden = true; CKT.el = null; if (el) { el.dispatchEvent(new Event('change', { bubbles: true })); if (el.offsetParent) focusEl(el); } }
function ckTypeInit() {
  $('ck-kb').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.c) ckPut(b.dataset.c); else if (b.id === 'ck-kb-del') ckPut('<'); else if (b.id === 'ck-kb-sp') ckPut(' '); else if (b.id === 'ck-kb-up') { CKT.up = !CKT.up; ckKeysDraw(); } else if (b.id === 'ck-kb-ok') ckTypeEnd();
  });
}

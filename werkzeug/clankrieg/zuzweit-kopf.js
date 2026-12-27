/* Zu zweit an einem Rechner: diese Seite läuft dann zweimal nebeneinander in zu-zweit.html (?sp=1 links, ?sp=2 rechts), jede Hälfte mit
   eigenem Konto. Dieser Kopf läuft vor allem anderen und gibt jeder Hälfte ihren eigenen Speicher, ihren eigenen Controller und ihren
   eigenen Fokus. Allein gespielt ist ZZ null, und nichts davon passiert. */
window.ZZ = (() => {
  const n = +new URLSearchParams(location.search).get('sp') || 0; let host = null;
  try { host = (n === 1 || n === 2) && parent !== window && parent.ZZP || null; } catch (e) { }
  if (!host) return null;
  const Z = { n, host };

  // player two keeps everything under his own name on this computer, so neither half ever reads or writes the other one's saves
  if (n === 2) {
    const wrap = (real, pre) => ({
      getItem: k => k === host.KEY ? host.keyGet() : real.getItem(pre + k),
      setItem: (k, v) => { if (k === host.KEY) host.keySet(v); else real.setItem(pre + k, v); },
      removeItem: k => { if (k === host.KEY) host.keySet(null); else real.removeItem(pre + k); }
    });
    const pre = 'zz:' + host.name(2).toLowerCase() + ':', ls = wrap(window.localStorage, pre), ss = wrap(window.sessionStorage, pre);
    Object.defineProperty(window, 'localStorage', { value: ls, configurable: true }); Object.defineProperty(window, 'sessionStorage', { value: ss, configurable: true });
    ls.setItem('schnee-online-sender', 'aus');          // one radio is enough, it plays on the left. He can still switch his own on
  }

  // each half only sees its own controller
  Object.defineProperty(navigator, 'getGamepads', { value: () => host.pads(n), configurable: true });
  addEventListener('gamepadconnected', e => { if (!host.owns(n, e.gamepad.index)) e.stopImmediatePropagation(); }, true);
  addEventListener('gamepaddisconnected', e => { if (!host.lost(n, e.gamepad.index)) e.stopImmediatePropagation(); }, true);

  // the browser has one focus for the whole window. Controller menus therefore mark their button themselves, or the two would keep taking it from each other
  const text = el => !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(range|checkbox|button)$/.test(el.type)));
  const real = Object.getOwnPropertyDescriptor(Document.prototype, 'activeElement').get, focus = HTMLElement.prototype.focus; let mark = null;
  const setMark = el => { if (mark === el) return; if (mark) mark.removeAttribute('zzf'); mark = el; if (el) el.setAttribute('zzf', ''); };
  HTMLElement.prototype.focus = function (o) { const a = real.call(document); if (text(this)) { setMark(null); focus.call(this, o); return; } if (text(a)) a.blur(); setMark(this); };
  Object.defineProperty(document, 'activeElement', { get: () => { const a = real.call(document); return !text(a) && mark && mark.isConnected ? mark : a; }, configurable: true });
  addEventListener('pointerdown', () => setMark(null), true);
  Z.styles = () => {          // whatever the page does for :focus also counts for the marked button
    for (const sh of document.styleSheets) {
      let rs; try { rs = sh.cssRules; } catch (e) { continue; }
      for (let i = rs.length - 1; i >= 0; i--) { const t = rs[i].selectorText; if (t && /:focus/.test(t)) try { sh.insertRule(rs[i].cssText.replace(t, t.replace(/:focus-within/g, ':has([zzf])').replace(/:focus(-visible)?/g, '[zzf]')), i + 1); } catch (e) { } }
    }
  };

  // the keyboard belongs to one player, wherever was clicked last. Only text fields keep what is typed into them
  const key = e => {
    if (!e.isTrusted || host.kb === n || text(e.target) || e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); host.key(e);
  };
  addEventListener('keydown', key, true); addEventListener('keyup', key, true);
  // a click in the other half is not leaving the game. The frame around both says when the window really loses the keyboard
  let gone = false; addEventListener('blur', e => { if (e.target === window && !gone) e.stopImmediatePropagation(); }, true);
  Z.blur = () => { gone = true; try { dispatchEvent(new Event('blur')); } finally { gone = false; } };

  // full screen is for both halves together
  Element.prototype.requestFullscreen = Element.prototype.webkitRequestFullscreen = () => host.full();
  document.exitFullscreen = () => Promise.resolve();
  return Z;
})();

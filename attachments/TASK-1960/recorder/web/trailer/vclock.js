// 宣傳片的虛擬時鐘（trailer.html；錄影不掉格的核心）
//   Tim 2026-10-27：「錄製時可以掉fps 但是要能還原回去(包含聲音)」⇒ 錄影時遊戲每一格只往前走固定的 1/fps 秒，機器算一格要 200 ms 也一樣；
//   影片的時間戳 ＝ 第幾格 ÷ fps，聲音照同一個鐘算（trailer/vaudio.js）⇒ 輸出是穩的 60 fps、聲音對得上。
//   作法：父頁把每一個同源的 iframe（含巢狀的：地球儀裡的 Blockside #bf）的
//     requestAnimationFrame／cancelAnimationFrame、setTimeout／setInterval／clearTimeout／clearInterval、performance.now、Date.now
//   換成照這一個鐘走的版本（⛔ MessageChannel、Promise、Worker 不換：Blockside 用 MessageChannel 讓出主執行緒，跟時間無關；換了載入會停）。
//   兩種模式：
//     real  照實際時間走（播放、錄影中間載入下一場）：鐘 ＝ 實際時間 ＋ off；rAF 照真的 rAF 一格一格發、計時器照真的 setTimeout 到時發
//     step  只有 advance(ms) 才往前走；run() 先發到時的計時器、再發排著的 rAF（時間戳 ＝ 鐘）；performance.now 在這一步裡是定住的
//           ⇒ 遊戲照時間切的工作（背景預算 8 ms、帆的接觸 1.5 ms…）每一格都做完，不會因為機器慢跳過（Blockside 只有 ?lab=fleet 會卡住，宣傳片不開）
//   兩種切換時鐘是連續的（step ⇒ real：off ＝ 停下來的那一刻 − 實際時間）⇒ 遊戲看到的時間只會往前，不會往回跳（90_main.js 的 dt 只夾上限）。
//   Blockside、地球儀都沒有先存起來的 rAF、performance.now 參照（每次都去 window 上拿）⇒ 晚一點裝也接得到；裝之前排的真 rAF 會照實際時間再發一次，之後就都是這裡的。
(function (G) {
  'use strict';

  var P = G.performance, realNow = P.now.bind(P), realRaf = G.requestAnimationFrame.bind(G);
  var C = { mode: 'real', off: 0, t: 0, wins: [], dateSkew: 0 };

  /** 鐘（父頁的 performance.now 那一套毫秒） */
  C.now = function () { return C.mode === 'step' ? C.t : realNow() + C.off; };
  C.setMode = function (m) {
    if (m === C.mode) return;
    if (m === 'step') { C.t = C.now(); C.mode = 'step'; return; }
    C.off = C.t - realNow(); C.mode = 'real';
    live().forEach(function (w) { armTimers(w); if (w.__vt.raf.size) armRaf(w); });
  };
  function alive(w) { try { return !!(w.__vt && w.document && w.document.defaultView === w); } catch (e) { return false; } }
  /** 凍結（沒上鏡頭的場景：不發 rAF、不發計時器 ⇒ 不畫、模擬不走；巢狀的跟著）；解凍時 dt 一次跳一大段，Blockside、地球儀都夾在 0.1 秒 */
  function frozen(w) { for (var x = w, i = 0; x && i < 8; i++) { try { if (x.__vt && x.__vt.frozen) return true; if (x.parent === x) return false; x = x.parent; } catch (e) { return false; } } return false; }
  C.freeze = function (w, on) {
    if (!w || !w.__vt || !!w.__vt.frozen === !!on) return;
    w.__vt.frozen = !!on;
    if (!on && C.mode === 'real') live().forEach(function (x) { if (!frozen(x)) { armTimers(x); if (x.__vt.raf.size) armRaf(x); } });
  };
  C.frozen = frozen;
  function live() { C.wins = C.wins.filter(alive); return C.wins; }

  /** step 模式：鐘往前走 ms 毫秒（還不發 rAF —— 先讓聲音算到這一刻，再 run()） */
  C.advance = function (ms) { if (C.mode !== 'step') C.setMode('step'); C.t += ms; };
  /** step 模式：每一個 window 先發到時的計時器、再發 rAF（這一格的畫面就在這裡畫好） */
  C.run = function () {
    var W = live();
    W.forEach(function (w) { runTimers(w); });
    W.forEach(function (w) { scan(w); });
    W.forEach(function (w) { flushRaf(w); });
  };
  /** step 模式：格與格之間讓出主執行緒的時候，把這一刻已經到時的計時器發完（setTimeout(0) 一路接著排的那種讓步，不要等到下一格） */
  C.drain = function () { var n = 0; live().forEach(function (w) { n += runTimers(w); }); return n; };

  /** 裝到一個 window（同源）；巢狀的 iframe 之後自己會跟著裝 */
  C.install = function (w) {
    if (!w || w.__vt) return;
    var st = w.__vt = { raf: new Map(), rafId: 0, rafReal: 0, tm: [], tmId: 1e6, tmReal: 0, tmDue: Infinity, watching: new WeakSet() };
    var wp = w.performance, wDate = w.Date;
    st.real = { raf: w.requestAnimationFrame.bind(w), st: w.setTimeout.bind(w), ct: w.clearTimeout.bind(w), now: wp.now.bind(wp), dnow: wDate.now };
    // 每個 window 從裝上那一刻自己的真時間起算，之後照鐘走（⛔ 不能共用父頁的原點：錄影算得比實際慢，鐘會落後實際時間好幾分鐘 ⇒
    //   之後才開的頁 performance.now 會是負的 ⇒ 地球儀 genPre 的「距上次 500 ms」永遠不成立、規劃的 Worker 一直不開）
    st.v0 = C.now(); st.p0 = st.real.now(); st.d0 = st.real.dnow();
    wp.now = function () { return st.p0 + (C.now() - st.v0); };
    wDate.now = function () { return Math.floor(st.d0 + (C.now() - st.v0) + C.dateSkew); };
    w.requestAnimationFrame = function (cb) { var id = ++st.rafId; st.raf.set(id, cb); if (C.mode === 'real') armRaf(w); return id; };
    w.cancelAnimationFrame = function (id) { st.raf.delete(id); };
    w.setTimeout = function (fn, ms) { return addTimer(w, fn, ms, 0, [].slice.call(arguments, 2)); };
    w.setInterval = function (fn, ms) { return addTimer(w, fn, ms, 1, [].slice.call(arguments, 2)); };
    w.clearTimeout = w.clearInterval = function (id) { var n = st.tm.length; st.tm = st.tm.filter(function (t) { return t.id !== id; }); if (st.tm.length === n && id) st.real.ct(id); };   // 裝之前排的真計時器 ⇒ 照真的取消
    try { w.devicePixelRatio = C.dpr || 1; } catch (e) { }                // 畫面大小照 iframe 的 CSS 大小 × 1（Windows 150% 縮放時不要變成 2880×1620）
    // iframe 換頁（地球儀 cineOpen 的 bf.src = …）⇒ 馬上開始盯，新的 window 一出來就裝（比頁面的主迴圈早）
    var IF = w.HTMLIFrameElement && w.HTMLIFrameElement.prototype, d = IF && Object.getOwnPropertyDescriptor(IF, 'src');
    if (d && d.set) Object.defineProperty(IF, 'src', { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, v); st.watching.delete(this); watch(w, this); } });
    C.wins.push(w);
    if (C.onInstall) C.onInstall(w);
    scan(w);
  };

  function armRaf(w) {
    var st = w.__vt;
    if (st.rafReal || C.mode !== 'real' || frozen(w)) return;
    st.rafReal = st.real.raf(function () { st.rafReal = 0; if (C.mode === 'real') { flushRaf(w); C.lastRaf = realNow(); } });
  }
  function flushRaf(w) {
    var st = w.__vt; if (!st.raf.size || frozen(w)) return;
    var cbs = Array.from(st.raf.values()), ts = st.p0 + (C.now() - st.v0); st.raf.clear();
    for (var i = 0; i < cbs.length; i++) { try { cbs[i](ts); } catch (e) { report(w, e); } }
  }

  function addTimer(w, fn, ms, rep, args) {
    var st = w.__vt, id = ++st.tmId;
    if (typeof fn !== 'function') fn = new w.Function(String(fn));
    ms = Math.max(0, +ms || 0);
    st.tm.push({ id: id, due: C.now() + ms, fn: fn, iv: rep ? Math.max(1, ms) : 0, args: args });
    armTimers(w);
    return id;
  }
  // real 模式：一支真的 setTimeout 等最早到時的那一個；step 模式交給 run／drain
  function armTimers(w) {
    var st = w.__vt; if (C.mode !== 'real' || !st.tm.length || frozen(w)) return;
    var due = Infinity; st.tm.forEach(function (t) { if (t.due < due) due = t.due; });
    if (st.tmReal && due >= st.tmDue) return;
    if (st.tmReal) st.real.ct(st.tmReal);
    st.tmDue = due;
    st.tmReal = st.real.st(function () { st.tmReal = 0; st.tmDue = Infinity; if (C.mode === 'real') { runTimers(w); armTimers(w); } }, Math.max(0, due - C.now()));
  }
  // 發到時的計時器：只發進來那一刻之前排好的（setTimeout(0) 一路接著排的，留給下一次 ⇒ 不會卡死在同一次）；回傳發了幾個
  function runTimers(w) {
    var st = w.__vt; if (!st.tm.length || frozen(w)) return 0;
    var now = C.now(), lim = st.tmId, n = 0;
    for (var guard = 0; guard < 10000; guard++) {
      var best = null;
      st.tm.forEach(function (t) { if (t.due <= now && t.id <= lim && (!best || t.due < best.due || (t.due === best.due && t.id < best.id))) best = t; });
      if (!best) break;
      if (best.iv) { best.due = Math.max(best.due + best.iv, now + 0.001); best.id = ++st.tmId; }
      else st.tm.splice(st.tm.indexOf(best), 1);
      n++;
      try { best.fn.apply(w, best.args); } catch (e) { report(w, e); }
    }
    return n;
  }
  function report(w, e) { try { w.console.error(e); } catch (e2) { } if (C.onError) C.onError(e, w); }

  // 巢狀的 iframe：找出還沒裝的同源 window；換頁中（新的 window 還沒出來）⇒ 用 MessageChannel 一直問，出來馬上裝
  function scan(w) {
    var fs; try { fs = w.document.getElementsByTagName('iframe'); } catch (e) { return; }
    for (var i = 0; i < fs.length; i++) watch(w, fs[i]);
  }
  // 新建的 iframe 第一次同源換頁會沿用 about:blank 那一個 Window ⇒ 不能比 Window 換了沒，只看「網址不是 about:blank、還沒裝」
  function ready(el) {
    var cw = null, href = '';
    try { cw = el.contentWindow; href = cw && cw.location.href; } catch (e) { return -1; }   // 跨源 ⇒ 不管
    if (!cw) return 0;
    if (cw.__vt) return -1;
    if (href && href !== 'about:blank' && cw.document && cw.document.documentElement) { C.install(cw); return -1; }
    return 0;
  }
  function watch(w, el) {
    var st = w.__vt;
    if (st.watching.has(el)) return;
    var a = el.getAttribute('src'); if (!a || a === 'about:blank') return;   // 沒在換頁（地球儀的 #bf 平常是空的）⇒ 不轉；之後設 src 走上面包的 setter
    if (ready(el) < 0) return;
    st.watching.add(el);
    spin(el, function () { st.watching.delete(el); });
  }
  function spin(el, done) {
    var mc = new MessageChannel(), t0 = realNow();
    mc.port1.onmessage = function () { if (ready(el) < 0 || realNow() - t0 > 120000) { mc.port1.close(); done(); return; } mc.port2.postMessage(0); };
    mc.port2.postMessage(0);
  }
  /** 父頁自己的 iframe 要換頁了（父頁設 src 之後叫）⇒ 盯著它（父頁本身不裝鐘） */
  C.watch = function (el) { spin(el, function () { }); };
  // real 模式下巢狀的 iframe 也要掃（step 模式每一格 run 都會掃）
  setInterval(function () { if (C.mode === 'real') live().forEach(scan); }, 50);
  // 節拍器：頁面藏起來（瀏覽器縮小、預覽窗格在背景）時真的 rAF 不發、setTimeout 被節流到一秒一次 ⇒ 載入停住（Blockside 開場要一直有格）。
  //   用 Worker 的計時器（不被節流）每 16 ms 敲一下：真的 rAF 超過 60 ms 沒來 ⇒ 這裡代發 rAF、發到時的計時器。
  C.lastRaf = realNow();
  (function hb() { C.lastRaf = realNow(); realRaf(hb); })();
  try {
    var pace = new Worker(URL.createObjectURL(new Blob(['setInterval(function () { postMessage(0); }, 16);'], { type: 'text/javascript' }))), lastPace = 0;
    pace.onmessage = function () {                                      // 長的一格期間排起來的那幾下只做一次（量的是上一次做完到現在）
      if (C.mode !== 'real' || realNow() - C.lastRaf < 60 || realNow() - lastPace < 16) return;
      live().forEach(function (w) { if (frozen(w)) return; runTimers(w); flushRaf(w); });
      if (C.onPace) C.onPace();
      lastPace = realNow();
    };
  } catch (e) { }

  C.realRaf = realRaf; C.realNow = realNow;
  G.TrailerClock = C;
})(this);

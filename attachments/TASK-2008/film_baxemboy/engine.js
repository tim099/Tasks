// 宣傳片的引擎（trailer.html）：照故事板（trailer/scenes.js）載遊戲頁、開鏡頭、上字幕；兩種跑法同一份故事板
//   播放（play）：照實際時間跑，遊戲在 iframe 裡照常算、照常出聲，字幕那一層蓋在上面；下一場還沒載好 ⇒ 時間停住等（配樂跟著停）
//   錄影（rec）：虛擬時鐘（trailer/vclock.js）一格一格走 ⇒ 每一格：鐘往前 1/fps 秒 → 聲音算到這一刻（trailer/vaudio.js）→ 鏡頭腳本 →
//     遊戲畫這一格 → 把遊戲的 canvas、DOM 面板、字幕合成一張 → WebCodecs 編碼；換場要載入時影片停在那一格、時鐘照實際時間跑，載好再接著錄。
//     錄完：遊戲聲音照「虛擬時間 ⇒ 影片時間」剪進聲軌、配樂照故事板混進去、壓到 YouTube 的響度 ⇒ AAC ⇒ MP4（trailer/mp4.js）。
//   來源（source）：一個 iframe 一場：
//     battle  battle.html（Blockside 海戰，?debug=1 才有 __game 可以開鏡頭）
//     globe   globe.html（地球儀；鏡頭 ＝ 改 __globe.view）
//     town    另一個 globe.html，只拿它來載城（停靠 ⇒ battleIn('town') ⇒ #bf 裡的 Blockside 城鎮模式）；地球儀那一張不畫
//   ⛔ 每個來源都是同一條主執行緒：預先載入會讓正在播的那一場掉格（播放而已；錄影不受影響）。
(function (G) {
  'use strict';
  var C = G.TrailerClock, A = G.TrailerAudio, O = G.TrailerOverlay;

  var E = G.Trailer = { W: 1920, H: 1080, fps: 60, mode: 'idle', src: {}, sb: null, t: 0, gfx: 'high', onStatus: null, onTime: null, core: 'battle.html' };
  var LEAD = 30;                                                        // 播放：提早幾秒開始載入下一場

  // Blockside：只留 #cv（HUD、選單全藏）；html.tr-ui ⇒ 城鎮面板（#tuiP 等）照常顯示
  var BS_CSS = '#stage > :not(#cv), body > :not(#stage), #inspL { opacity: 0 !important; pointer-events: none !important; transition: none !important; }\n' +
    '#cv { cursor: none !important; }\nhtml.tr-ui #stage > #tuiP { opacity: 1 !important; transition: none !important; }';
  // 地球儀：只留球（#cv、#cvg）、白霧、海戰那一層；海戰那一層的不透明度由宣傳片接管（html.tr-bat）
  var GLOBE_CSS = 'body > :not(#cv):not(#cvg):not(#haze):not(#battle), #tsBox, #cineMsg { opacity: 0 !important; pointer-events: none !important; transition: none !important; }\n' +
    'canvas { cursor: none !important; }\nhtml.tr-bat #battle { opacity: var(--tr-bat, 0) !important; }\nhtml.tr-bat #haze { opacity: var(--tr-haze, 0) !important; }';

  function log(m) { console.log('[trailer] ' + m); if (E.onStatus) E.onStatus(m); }
  E.log = log;
  function hop() { return new Promise(function (r) { var mc = new MessageChannel(); mc.port1.onmessage = function () { mc.port1.close(); r(); }; mc.port2.postMessage(0); }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  /** 等到 fn() 有值（每 50 ms 問一次，實際時間）；超過 ms 毫秒 ⇒ 失敗 */
  function until(fn, ms, what) {
    var t0 = performance.now();
    return new Promise(function (res, rej) {
      (function chk() {
        var v = null; try { v = fn(); } catch (e) { v = null; }
        if (v) return res(v);
        if (E.abort) return rej(new Error('中止'));
        if (performance.now() - t0 > ms) return rej(new Error('等太久：' + what));
        setTimeout(chk, 50);
      })();
    });
  }
  E.until = until; E.sleep = sleep;
  function style(doc, id, text) { var s = doc.getElementById(id); if (!s) { s = doc.createElement('style'); s.id = id; (doc.head || doc.documentElement).appendChild(s); } s.textContent = text; }

  // ── 數學（鏡頭腳本用）──
  var M = E.M = {
    lerp: function (a, b, t) { return a + (b - a) * t; },
    mix: function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; },
    ease: O.ease, eout: O.eout,
    ein: function (x) { x = Math.max(0, Math.min(1, x)); return x * x * x; },
    clamp: function (x, a, b) { return x < a ? a : x > b ? b : x; },
    /** 繞 c 轉：半徑 r、高度 h、角 a（弧度；0 ＝ +x 東、π/2 ＝ +z 南） */
    orbit: function (c, r, h, a) { return [c[0] + Math.cos(a) * r, c[1] + h, c[2] + Math.sin(a) * r]; },
    add: function (a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; },
    scale: function (a, k) { return [a[0] * k, a[1] * k, a[2] * k]; },
    /** 經過一串點的平滑曲線（Catmull-Rom；t 0～1） */
    path: function (P, t) {
      var n = P.length - 1, x = Math.max(0, Math.min(1, t)) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i;
      var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)], o = [];
      for (var k = 0; k < 3; k++) o.push(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u));
      return o;
    }
  };

  // ── Blockside 的鏡頭：一顆假的「砲彈」（03_camera.js 追砲彈 mode 1 存的是物件參照、alive 一直是 true 就不會換掉）──
  //   眼睛 ＝ p − 9·v̂ ＋ (0, 2.2, 0)、看 p ＋ 25·v̂；每格照 1 − e^(−10·dt) 平滑跟過去（約 0.1 秒）⇒ 照每一格要的眼睛、看的點解 p、v。
  //   切鏡頭（cut）才叫 __game.cam：一次寫好、跳過去、多畫一格；其他格只改物件（不多畫）。
  //   每格看一下鏡頭還是不是這一顆（城鎮模式進城那一刻、殉爆的特寫會換掉）⇒ 不是就再切回來。fog ＝ 霧的濃淡（CAM.fogK，1 ＝ 平常；空拍 0.3～0.5），切的時候一起寫。
  function Rig(getG) { this.getG = getG; this.r = { p: [0, 50, 0], v: [0, 0, -1], alive: true, age: 0, owner: -9, ammo: 0, bounced: true }; this.live = false; this.fog = null; }
  Rig.prototype.look = function (eye, at, cut) {
    var g0 = this.getG();                                                // 眼睛至少在海面上 2.5 m（追砲彈那一種只防地面、不防浪：大漩渦的漏斗壁上會鑽進浪裡）
    if (g0 && g0.sea) { try { var sy = g0.sea(eye[0], eye[2]); if (eye[1] < sy + 2.5) eye = [eye[0], sy + 2.5, eye[2]]; } catch (e) { } }
    var r = this.r, U = 2.2, dx = at[0] - eye[0], dy = at[1] - eye[1], dz = at[2] - eye[2], n = Math.hypot(dx, dy, dz) || 1;
    var ux = dx / n, uy = dy / n, uz = dz / n, a = U * uy, s = -a + Math.sqrt(a * a - U * U + 34 * 34);
    r.v[0] = s * ux / 34; r.v[1] = (s * uy + U) / 34; r.v[2] = s * uz / 34;
    r.p[0] = eye[0] + 9 * r.v[0]; r.p[1] = eye[1] + 9 * r.v[1] - U; r.p[2] = eye[2] + 9 * r.v[2];
    var g = this.getG(); if (!g) return;
    if (!cut && this.live) { var c = g.camera(); if (c.mode !== 1 || !c.follow || c.follow.owner !== -9) cut = true; }
    if (cut || !this.live) { var o = { mode: 1, follow: r, track: false }; if (this.fog != null) o.fogK = this.fog; g.cam(o); this.live = true; }
  };

  // ── 來源 ──
  var DRV = {};
  function Src(id, def) { this.id = id; this.def = def; this.state = 'idle'; this.el = null; this.w = null; this.p = null; this.busy = false; this.uses = []; this.gen = 0; }
  Src.prototype.url = function () { return DRV[this.def.kind].url(this); };
  Src.prototype.load = function () {
    if (this.p) return this.p;
    var s = this, el = s.el = document.createElement('iframe'), gen = ++s.gen;
    el.className = 'src'; el.setAttribute('allow', 'autoplay; fullscreen'); el.style.opacity = 0; el.dataset.id = s.id;
    el.inert = true;                                                    // 不收焦點、不收輸入（地球儀進城時會 bf.focus() ⇒ 鍵盤跑進 Blockside，Esc 變成它的設定頁）
    E.stage.insertBefore(el, E.ov);
    s.state = 'loading'; s.busy = true; s.t0 = performance.now();
    log('載入 ' + s.id + '…');
    el.src = s.url(); C.watch(el);
    s.p = until(function () { var w = el.contentWindow; return w && w.__vt && w; }, 60000, s.id + ' 的頁面')
      .then(function (w) { s.w = w; return DRV[s.def.kind].boot(s); })
      .then(function () { if (gen !== s.gen) throw new Error(s.id + ' 已收掉'); s.state = 'ready'; s.busy = false; log(s.id + ' 好了（' + ((performance.now() - s.t0) / 1000).toFixed(1) + ' 秒）'); return s; },
        function (e) { if (gen === s.gen) { s.state = 'error'; s.busy = false; s.err = e; log('⚠ ' + s.id + '：' + e.message); } throw e; });
    return s.p;
  };
  /** 收掉：iframe 拿掉、這一輪的狀態清乾淨 ⇒ 回到 idle（下一次播放、錄影可以再載；載到一半被收掉的，晚到的結果照代號丟掉） */
  Src.prototype.kill = function () {
    this.gen++;
    if (!this.el) { if (this.state !== 'idle') { this.state = 'idle'; this.p = null; this.busy = false; } return; }
    try { A.drop(this.w); } catch (e) { }
    (this.panels || []).forEach(function (p) { try { p.mo.disconnect(); } catch (e) { } });
    try { this.el.src = 'about:blank'; } catch (e) { }
    this.el.remove(); this.el = null;
    this.state = 'idle'; this.busy = false; this.p = null; this.err = null;
    this.w = this.g = this.G = this.B = this.bw = this.bf = this.BSW = this.rig = this.panels = this.trail = null; this.vol = undefined; this.bat = null;
    log('收掉 ' + this.id);
  };
  Src.prototype.ready = function () { return this.state === 'ready'; };
  Src.prototype.draw = function (g) { DRV[this.def.kind].draw(this, g); };

  /** 第 i 艘船（Blockside 的 SHIPS[i]，模擬那一步的位置）的中心、船頭方向 */
  function shipOf(g, i) {
    var sh = g && g.ships()[i]; if (!sh || !sh.center) return null;
    return { sh: sh, c: sh.center.slice(), f: [Math.cos(sh.yaw), 0, -Math.sin(sh.yaw)], r: [Math.sin(sh.yaw), 0, Math.cos(sh.yaw)], yaw: sh.yaw };
  }
  E.shipOf = shipOf;
  function bsDraw(w, g, a) {                                             // Blockside 的一格：先鋪底色（#cv 有半透明的地方）再畫 #cv
    var cv = w && w.document && w.document.getElementById('cv');
    g.save(); g.globalAlpha = a == null ? 1 : a;
    if (a != null && a < 1) {                                            // 半透明：先在暫存的那一張鋪好底再整張淡進去
      var t = E.tmp || (E.tmp = new OffscreenCanvas(E.W, E.H)), tg = t.getContext('2d');
      tg.fillStyle = '#0d1218'; tg.fillRect(0, 0, E.W, E.H); if (cv && cv.width > 1) tg.drawImage(cv, 0, 0, E.W, E.H);
      g.drawImage(t, 0, 0);
    } else { g.fillStyle = '#0d1218'; g.fillRect(0, 0, E.W, E.H); if (cv && cv.width > 1) g.drawImage(cv, 0, 0, E.W, E.H); }
    g.restore();
  }
  // battle.html 的網址參數：故事板的 q ＋ 宣傳片要的
  //   錄影：畫質、物理一律開到最高（Tim 2026-10-27「轉錄成影片時 畫質物理都開最高」）——
  //     gfx=ultra（07_gfx.js 全開）再加 ultra 本身關掉的畫面雨層 g_rain=2；phx=full（09_phx.js 全開）再加它省下來的兩項：遠方帆繩與船員也每步都算（p_rigfar=0）、帆的碰撞（p_sailhit=1）
  //   播放：照實際時間跑 ⇒ 高（high），求順
  var Q_REC = 'gfx=ultra&g_rain=2&phx=full&p_rigfar=0&p_sailhit=1', Q_PLAY = 'gfx=high&phx=high';
  function bsQuery(s) { return 'start=1&debug=1&prefs=0&slowcam=0&' + (s.def.gq || (E.mode === 'rec' ? Q_REC : Q_PLAY)); }

  // 海戰的入口：battle.html（Blocksail 外殼）；它的船檔清單跟 external/Blockside/ships/ 對不上（子模組換了版本、battle.html 還沒重套）⇒ 改用子模組自己的入口（同一個核心，HUD 本來就藏了）
  E.probeCore = function () {
    var ids = {};
    Object.keys(E.sb.sources).forEach(function (k) {
      var d = E.sb.sources[k], q = new URLSearchParams(d.kind === 'battle' ? d.q : (d.bfq || ''));
      ((q.get('blue') || '') + ',' + (q.get('red') || '')).split(',').filter(Boolean).forEach(function (id) { ids[id] = 1; });
      if (d.kind !== 'battle' && !q.get('blue')) ids.stormkaap = 1;    // 地球儀沒選過船 ⇒ 風暴角號（presets.js BLOCKSAIL_SAIL）
    });
    var want = Object.keys(ids);
    return fetch('battle.html').then(function (r) { return r.text(); }).then(function (html) {
      var m = html.match(/<script[^>]*id="vxk-ships"[^>]*>([^<]*)<\/script>/), man = {};
      try { man = m ? JSON.parse(m[1]) : {}; } catch (e) { }
      return Promise.all(want.map(function (id) {
        var lab = 'ship-' + id.replace(/_/g, '-');
        return fetch('external/Blockside/ships/' + lab + '.js').then(function (r) { return r.text(); }).then(function (t) { var h = (t.match(/"([0-9a-f]{6,})"\)\s*;?\s*$/) || [])[1]; return man[lab] && man[lab] === h ? null : id; }, function () { return id; });
      }));
    }).then(function (bad) {
      bad = bad.filter(Boolean);
      E.core = bad.length ? 'external/Blockside/index.html' : 'battle.html';
      if (bad.length) log('battle.html 的船檔清單跟 external/Blockside/ships/ 對不上（' + bad.join('、') + '）⇒ 改用 external/Blockside/index.html');
    }, function () { E.core = 'battle.html'; });
  };
  E.DRV = DRV; E.style = style;
  DRV.battle = {
    url: function (s) { return E.core + '?' + s.def.q + '&' + bsQuery(s); },
    boot: function (s) {
      return until(function () { return s.w.document && s.w.document.head; }, 30000, s.id + ' 的 head')
        .then(function () { style(s.w.document, 'trailer-css', BS_CSS); return until(function () { var g = s.w.__game; return g && g.flow && g.flow() && g.flow().all > 0 && g.stats().t > 0.2 && g; }, 360000, s.id + ' 開戰'); })
        .then(function (g) { s.g = g; s.rig = new Rig(function () { return s.g; }); if (s.def.setup) return s.def.setup(s, E); });
    },
    draw: function (s, g) { bsDraw(s.w, g); }
  };

  // 地球儀：#bf（Blockside）換頁時網址補上宣傳片要的參數（__game、不讀玩家的設定、畫質、天氣）
  function bfHook(s) {
    var gw = s.w, bf = gw.document.getElementById('bf'), D = Object.getOwnPropertyDescriptor(gw.HTMLIFrameElement.prototype, 'src');
    Object.defineProperty(bf, 'src', { configurable: true, get: function () { return D.get.call(bf); }, set: function (v) {
      if (/battle\.html\?/.test(v)) {
        if (E.core !== 'battle.html') v = v.replace(/^(.*\/)?battle\.html\?/, E.core + '?');
        var u = new URL(v, gw.location.href), q = u.searchParams, add = new URLSearchParams(bsQuery(s));
        add.forEach(function (val, k) { if (k !== 'start') q.set(k, val); });
        (s.def.bfq || '').split('&').filter(Boolean).forEach(function (kv) { var i = kv.indexOf('='); q.set(kv.slice(0, i), kv.slice(i + 1)); });
        v = u.href;
        s.bfUrl = v;
      }
      D.set.call(bf, v);
    } });
    s.bf = bf;
  }
  function globeBoot(s) {
    return until(function () { return s.w.document && s.w.document.head; }, 30000, s.id + ' 的 head')
      .then(function () { style(s.w.document, 'trailer-css', GLOBE_CSS); s.w.document.documentElement.classList.add('tr-bat'); return until(function () { var g = s.w.__globe; return g && g.areas && g.areas() && g; }, 120000, s.id + ' 的世界'); })
      .then(function (G2) {
        s.G = G2; s.BSW = s.w.BSW; G2.W.regions = [];                    // 細部區域的虛線框（地球儀沒有開關）
        bfHook(s);
        var f = s.w.document.getElementById('optF'); if (f && f.checked) { f.checked = false; f.dispatchEvent(new s.w.Event('change')); }   // 不要跟船（不然每一格把 view 拉回船上）
      });
  }
  /** 地球儀那一張（背景漸層 → #cvg → #cv → 白霧 → 海戰那一層）；bat ＝ 海戰那一層要不要畫 */
  function globeDraw(s, g, bat) {
    var d = s.w.document, W = E.W, H = E.H;
    g.save();
    g.fillStyle = '#050d17'; g.fillRect(0, 0, W, H);                    // body：radial-gradient(ellipse at 50% 40%, #10283f, #050d17 75%)（farthest-corner ⇒ 半軸 0.707W × 0.849H）
    g.save(); g.translate(W * 0.5, H * 0.4); g.scale(0.707 * W / (0.849 * H), 1);
    var rg = g.createRadialGradient(0, 0, 0, 0, 0, 0.849 * H);
    rg.addColorStop(0, '#10283f'); rg.addColorStop(0.75, '#050d17'); rg.addColorStop(1, '#050d17'); g.fillStyle = rg; g.fillRect(-2 * W, -2 * H, 4 * W, 4 * H); g.restore();
    var cvg = d.getElementById('cvg'), cv = d.getElementById('cv');
    if (cvg && s.w.getComputedStyle(cvg).visibility === 'visible' && cvg.width > 1) { try { g.drawImage(cvg, 0, 0, W, H); s.cvgOk = true; } catch (e) { } }
    if (cv && cv.width > 1) g.drawImage(cv, 0, 0, W, H);
    var hz = s.haze != null ? s.haze : +(d.getElementById('haze') || { style: {} }).style.opacity || 0;
    if (hz > 0) {
      g.save(); g.globalAlpha = hz; g.translate(W / 2, H / 2); g.scale(W / H, 1);
      var r2 = g.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(0.5 * H, 0.5 * H)); r2.addColorStop(0, 'rgba(206,224,236,0.55)'); r2.addColorStop(1, 'rgba(170,196,214,0.9)');
      g.fillStyle = r2; g.fillRect(-W, -H, 2 * W, 2 * H); g.restore();
    }
    var ba = s.bat != null ? s.bat : +(d.getElementById('battle') || { style: {} }).style.opacity || 0;
    if (bat !== false && ba > 0 && s.bw) bsDraw(s.bw, g, ba);
    g.restore();
  }
  /** 地球儀的鏡頭：照 view 畫一張（播放：滾輪那一招 ⇒ GPU 的快速重投影；錄影：整張重畫、最好的畫質） */
  function globeView(s, lon, lat, zoom) {
    var v = s.G.view; v.lon = ((lon + 540) % 360) - 180; v.lat = lat; v.zoom = zoom;
    if (E.mode === 'play') { var cv = s.w.document.getElementById('cv'); try { cv.dispatchEvent(new s.w.WheelEvent('wheel', { deltaY: 0, clientX: -1e9, clientY: -1e9, cancelable: true })); } catch (e) { } }
    s.G.draw();
  }
  DRV.globe = {
    url: function (s) { return 'globe.html?edition=build&save=trailer' + (s.def.q ? '&' + s.def.q : '') + (s.def.view ? '#view=' + s.def.view : ''); },
    boot: function (s) {
      return globeBoot(s).then(function () {
        s.view = function (lon, lat, zoom) { globeView(s, lon, lat, zoom); };
        if (s.def.setup) return s.def.setup(s, E);
      });
    },
    draw: function (s, g) { globeDraw(s, g, false); }
  };
  // 城：另一個地球儀停在那座城、進城鎮模式；畫面 ＝ #bf 裡的 Blockside（地球儀那一張只有轉場時才畫）
  DRV.town = {
    url: DRV.globe.url,
    boot: function (s) {
      var town = s.def.town;
      return globeBoot(s).then(function () {
        var G2 = s.G, t = G2.areas().list.find(function (a) { return a.id === town; }), d = t && t.dock;
        if (!d) throw new Error('找不到 ' + town + ' 的停靠處');
        if (s.def.clock != null) { var c = G2.clock(), h = Math.floor(c / 24) * 24 + s.def.clock; if (h <= c) h += 24; G2.clock(h + (s.def.days || 0) * 24); }   // 時鐘只能往前
        G2.place(d.at[0], d.at[1]);
        var sh = G2.ship(); sh.hdg = d.hdg; sh.docked = { id: town, name: s.BSW.areaLabel ? s.BSW.areaLabel(t) : town, berth: d.berth, bll: d.at.slice(), bhdg: d.hdg };
        G2.view.lon = d.at[0]; G2.view.lat = d.at[1]; G2.view.zoom = 2000; G2.draw();
        return until(function () { return G2.gen && G2.gen(); }, 30000, '規劃的 Worker');
      }).then(function (gen) {
        (s.def.warm || [town]).forEach(function (id) { try { gen.townWarm(id); } catch (e) { } });
        log(s.id + '：預熱城鎮規劃…');
        return until(function () { var w = gen.stats && gen.stats().warm; return w && w[town] && w[town]; }, 240000, town + ' 的規劃');
      }).then(function (warm) {
        log(s.id + '：規劃 ' + (warm.src || '') + '，進城…');
        s.G.battleIn('town');
        return until(function () { var bw = s.bf.contentWindow; return bw && bw.__vt && /battle\.html|Blockside\/index\.html/.test(bw.location.href) && bw; }, 120000, '城鎮的 Blockside 頁');
      }).then(function (bw) {
        s.bw = bw;
        return until(function () { return bw.document && bw.document.head; }, 30000, '城鎮的 head');
      }).then(function () {
        style(s.bw.document, 'trailer-css', BS_CSS);
        // 地球儀拉近、淡進 Blockside、從正上方降下來、對著停靠處（87_townbuild.js twbFrameDock，只做一次）—— 都在載入時跑完；宣傳片的轉場自己用鏡頭做
        return until(function () { var B = s.bw.__game, st = s.bw.document.getElementById('stage'); return B && s.G.cine() && s.G.cine().phase === 'battle' && st && !st.classList.contains('trans') && B.camera().mode === 0 && B; }, 180000, '進城的轉場');
      }).then(function (B) {
        s.B = B; s.rig = new Rig(function () { return s.B; });
        log(s.id + '：等城蓋好…');
        var t1 = performance.now();
        return until(function () {
          var st = B.town(), T = st && st.towns && st.towns.find(function (x) { return x.id === town; });
          if (!T) return false;
          var need = s.def.dist == null ? 1 : s.def.dist;
          var ok = T.inst > 0 && !st.kitPart && (!T.ground || !T.ground.dirty) && (!st.onD || (st.onD[town] & need) === need);
          return ok && performance.now() - t1 > 3000;
        }, 240000, town + ' 蓋好').catch(function (e) { log('⚠ ' + e.message + '（照現在的樣子接著拍）'); });
      }).then(function () {
        s.w.document.documentElement.style.setProperty('--tr-bat', '1');   // 播放：看得到 #bf（宣傳片接管了 #battle 的不透明度）
        s.bat = 1;
        if (s.def.setup) return s.def.setup(s, E);
      });
    },
    draw: function (s, g) { bsDraw(s.bw, g); }
  };
  /** 城：換焦點城區（城鎮面板的 🏙 城區；63_towns.js townDistGo）⇒ 等那一區跟它的鄰區載好。⛔ 鏡頭的注視點停在別區 0.8 秒也會自己換 ⇒ 拍地標之前先換好 */
  E.townDist = function (s, dist, bits) {
    var d = s.bw.document, k = d.getElementById('tuiDK'); if (!k) return Promise.resolve(false);
    k.click();
    return until(function () { return d.querySelector('button[data-dist="' + dist + '"]'); }, 8000, '城區 ' + dist).then(function (b) {
      b.click(); k.click();
      return until(function () { var st = s.B.town(), T = st && st.towns.find(function (x) { return x.id === s.def.town; }); return T && T.ground && !T.ground.dirty && !st.kitPart && st.onD && (bits == null || (st.onD[s.def.town] & bits) === bits); }, 120000, '城區 ' + dist + ' 載好');
    }).then(function () { return sleep(1500); });
  };

  // ── DOM 面板（城鎮的 📊 面板）錄進影片：SVG foreignObject 照原樣畫成一張圖（播放時它本來就看得到）──
  var KEEP = ['display', 'position', 'box-sizing', 'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'background-color', 'background-image',
    'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-numeric', 'line-height', 'letter-spacing', 'text-align', 'white-space', 'text-shadow', 'box-shadow', 'opacity',
    'overflow', 'overflow-x', 'overflow-y', 'text-overflow', 'vertical-align', 'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-items', 'align-self',
    'justify-content', 'gap', 'row-gap', 'column-gap', 'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row', 'border-collapse', 'border-spacing', 'table-layout',
    'top', 'left', 'right', 'bottom', 'z-index', 'transform', 'visibility', 'fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'fill-opacity',
    'stroke-opacity', 'font-feature-settings', 'list-style', 'text-decoration', 'image-rendering', 'object-fit'];
  var IMG = {};
  function dataUrl(src) {
    if (IMG[src]) return IMG[src];
    return (IMG[src] = fetch(src).then(function (r) { return r.blob(); }).then(function (b) { return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(b); }); }).catch(function () { return ''; }));
  }
  function inline(el, cl, win, imgs) {
    var cs = win.getComputedStyle(el), st = '';
    KEEP.forEach(function (k) { var v = cs.getPropertyValue(k); if (v) st += k + ':' + v + ';'; });
    cl.setAttribute('style', st);
    if (el.tagName === 'IMG') imgs.push([cl, el.currentSrc || el.src]);
    if (el.tagName === 'INPUT' || el.tagName === 'SELECT') cl.setAttribute('value', el.value);
    var a = el.children, b = cl.children;
    for (var i = 0; i < a.length; i++) inline(a[i], b[i], win, imgs);
  }
  /** 照 el 現在的樣子畫成一張圖 ⇒ Promise<{ img, x, y, w, h }>（座標 ＝ el 在它那一頁的位置，CSS px） */
  E.snap = function (el) {
    var win = el.ownerDocument.defaultView, r = el.getBoundingClientRect(), cl = el.cloneNode(true), imgs = [];
    inline(el, cl, win, imgs);
    cl.style.position = 'static'; cl.style.margin = '0'; cl.style.opacity = '1'; cl.style.transform = 'none';
    return Promise.all(imgs.map(function (p) { return dataUrl(p[1]).then(function (u) { p[0].setAttribute('src', u); }); })).then(function () {
      var x = new XMLSerializer().serializeToString(cl);
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(r.width) + '" height="' + Math.ceil(r.height) + '"><foreignObject x="0" y="0" width="100%" height="100%">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + r.width + 'px;height:' + r.height + 'px;overflow:hidden">' + x + '</div></foreignObject></svg>';
      var img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      return img.decode().then(function () { return { img: img, x: r.left, y: r.top, w: r.width, h: r.height }; });
    });
  };

  // ── 故事板 ──
  /** sb ＝ { dur, sources: { id: def }, shots: [{ src, t0, t1, fin, fout, vol, run(s, k) }], texts: [...], music: [...] } */
  E.setStoryboard = function (sb) {
    if (E.src) Object.keys(E.src).forEach(function (id) { E.src[id].kill(); });
    E.sb = sb; E.src = {};
    Object.keys(sb.sources).forEach(function (id) { E.src[id] = new Src(id, sb.sources[id]); });
    sb.shots.forEach(function (sh, i) { sh.i = i; sh.fin = sh.fin || 0; sh.fout = sh.fout || 0; E.src[sh.src].uses.push(sh); });
    Object.keys(E.src).forEach(function (id) { var s = E.src[id]; s.first = Math.min.apply(null, s.uses.map(function (u) { return u.t0; })); s.last = Math.max.apply(null, s.uses.map(function (u) { return u.t1; })); });
    E.dur = sb.dur;
  };
  function alphaOf(sh, t) { return O.env(t - sh.t0, sh.t1 - sh.t0, sh.fin, sh.fout); }
  function activeShots(t) { return E.sb.shots.filter(function (sh) { return t >= sh.t0 && t < sh.t1; }); }

  /** 跑這一格的鏡頭腳本：每個上鏡頭的 shot 的 run(s, k)；k.u ＝ 這一鏡第幾秒、k.at(秒, fn) 到了那一刻只做一次 */
  E.fx = [];                                                            // 這一格鏡頭腳本加的疊層（k.fx；例：地球儀上的船隊），畫在字幕底下
  function runShots(t, dt) {
    E.fx = [];
    activeShots(t).forEach(function (sh) {
      var s = E.src[sh.src]; if (!s.ready()) return;
      if (!sh.fired) sh.fired = {};
      var u = t - sh.t0, k = { u: u, t: t, dt: dt, len: sh.t1 - sh.t0, first: !sh.started, a: alphaOf(sh, t), E: E, M: M, fx: function (it) { E.fx.push(it); },
        at: function (tc, fn) { var key = 'at' + tc; if (u >= tc && !sh.fired[key]) { sh.fired[key] = true; try { fn(); } catch (e) { log('⚠ 鏡頭腳本：' + e.message); } } } };
      sh.started = true;
      if (sh.run) { try { sh.run(s, k); } catch (e) { if (!sh.warned) { sh.warned = true; log('⚠ ' + s.id + ' 第 ' + sh.i + ' 鏡：' + e.message); console.error(e); } } }
    });
  }
  /** 每個來源這一格的不透明度、音量、凍不凍 */
  function mixSources(t, play) {
    Object.keys(E.src).forEach(function (id) {
      var s = E.src[id]; if (!s.ready()) return;
      var a = 0, v = 0, near = false;
      s.uses.forEach(function (sh) {
        if (t >= sh.t0 && t < sh.t1) { var al = alphaOf(sh, t); a = Math.max(a, al); v = Math.max(v, al * (sh.vol == null ? 1 : sh.vol)); }
        if (t >= sh.t0 - 1 && t < sh.t1) near = true;
      });
      s.alpha = a;
      if (s.vol !== v) { s.vol = v; try { A.gain(s.w, v, 0.05); } catch (e) { } }
      C.freeze(s.w, !near && !s.busy);
    });
    if (!play) { Object.keys(E.src).forEach(function (id) { var s = E.src[id]; if (s.el) { s.el.style.opacity = 1; s.el.style.zIndex = s.alpha > 0 ? 5 : 1; } }); return; }   // 內框要看得到：不貼上螢幕的 WebGL 畫布不會自動清深度
    // 播放：iframe 疊的順序照上鏡頭的順序、不透明度照自己的淡入淡出（跟錄影的 compose 同一個式子：黑底上一張一張疊）
    var act = activeShots(t).filter(function (sh) { return E.src[sh.src].ready(); }), on = {};
    act.forEach(function (sh) { var s = E.src[sh.src]; on[s.id] = 1; s.el.style.zIndex = 1 + sh.i; s.el.style.opacity = alphaOf(sh, t); });
    Object.keys(E.src).forEach(function (id) { var s = E.src[id]; if (s.el && !on[id]) s.el.style.opacity = 0; });
  }
  /** 錄影的一格：照上鏡頭的順序把來源畫上去，再蓋字幕 */
  function compose(t, g) {
    g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, E.W, E.H);
    activeShots(t).forEach(function (sh) {
      var s = E.src[sh.src]; if (!s.ready()) return;
      var a = alphaOf(sh, t); if (a <= 0) return;
      if (a >= 1) { s.draw(g); }
      else { var l = E.layer || (E.layer = new OffscreenCanvas(E.W, E.H)), lg = l.getContext('2d'); lg.clearRect(0, 0, E.W, E.H); s.draw(lg); g.globalAlpha = a; g.drawImage(l, 0, 0); g.globalAlpha = 1; }
      (s.panels || []).forEach(function (p) { if (p.img && p.on) { var k = E.W / (s.cssW || 1920); g.globalAlpha = a * (p.a == null ? 1 : p.a); g.drawImage(p.img, p.x * k, p.y * k, p.w * k, p.h * k); g.globalAlpha = 1; } });
    });
    O.draw(E.og, E.sb.texts, t, E.W, E.H, E.fx, true);
    g.drawImage(E.ov, 0, 0);
  }
  /** 錄影：上鏡頭的 DOM 面板（城鎮面板）變了 ⇒ 重新畫成圖 */
  function snapPanels(t) {
    var jobs = [];
    activeShots(t).forEach(function (sh) {
      var s = E.src[sh.src]; (s.panels || []).forEach(function (p) {
        if (!p.on || !p.el) return;
        if (p.img && !p.dirty) return;
        p.dirty = false;
        jobs.push(E.snap(p.el).then(function (r) { p.img = r.img; p.x = r.x; p.y = r.y; p.w = r.w; p.h = r.h; }, function (e) { log('⚠ 面板畫不出來：' + e.message); }));
      });
    });
    return Promise.all(jobs);
  }
  /** 鏡頭腳本用：把一個 DOM 面板登記成要錄進影片的（它一變就重畫） */
  E.panel = function (s, el, on) {
    s.panels = s.panels || [];
    var p = s.panels.find(function (x) { return x.el === el; });
    if (!p) {
      p = { el: el, on: false, dirty: true };
      var mo = new el.ownerDocument.defaultView.MutationObserver(function () { p.dirty = true; });
      mo.observe(el, { subtree: true, childList: true, attributes: true, characterData: true }); p.mo = mo;
      s.panels.push(p);
    }
    p.on = on !== false; p.dirty = true;
    return p;
  };

  // ── 配樂：Blockside 的曲子（__game.bgmRender，ABC 合成、公版曲）先離線算成 AudioBuffer ──
  E.music = {};
  //   bgmRender 一首要算 40 秒上下（跟曲子一樣長）⇒ 全部同時算（各自一個 OfflineAudioContext），算好的 WAV 存進 IndexedDB（trailer-music；鍵 ＝ 曲子、音量、長度、Blockside 版本），下次直接拿
  function idb() {
    return new Promise(function (res) {
      try { var r = indexedDB.open('trailer-music', 1); r.onupgradeneeded = function () { r.result.createObjectStore('wav'); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); }; } catch (e) { res(null); }
    });
  }
  function idbGet(db, k) { return new Promise(function (res) { if (!db) return res(null); try { var q = db.transaction('wav').objectStore('wav').get(k); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; } catch (e) { res(null); } }); }
  function idbPut(db, k, v) { return new Promise(function (res) { if (!db) return res(); try { var tx = db.transaction('wav', 'readwrite'); tx.objectStore('wav').put(v, k); tx.oncomplete = tx.onerror = function () { res(); }; } catch (e) { res(); } }); }
  E.prepMusic = function () {
    var defs = {}; E.sb.music.forEach(function (m) { if (!E.music[m.id] && !defs[m.id]) defs[m.id] = m; });
    var ids = Object.keys(defs); if (!ids.length) return Promise.resolve();
    var dc = new OfflineAudioContext(2, 1, A.SR), db = null, ver = '', el = null;
    function key(id) { var d = defs[id]; return [id, d.rvol || 0.8, d.sec || 0, ver].join('|'); }
    function take(id, wav, sec, peak) { return dc.decodeAudioData(wav.slice(0)).then(function (buf) { E.music[id] = { buf: buf, pass: sec, peak: peak }; }); }
    return fetch('battle.html', { method: 'HEAD' }).then(function (r) { ver = r.headers.get('last-modified') || r.headers.get('content-length') || ''; }, function () { })
      .then(idb).then(function (d) { db = d; return Promise.all(ids.map(function (id) { return idbGet(db, key(id)); })); })
      .then(function (got) {
        var miss = [];
        return Promise.all(ids.map(function (id, i) { return got[i] ? take(id, got[i].wav, got[i].sec, got[i].peak) : (miss.push(id), null); })).then(function () {
          if (!miss.length) { log('配樂：從快取拿 ' + ids.join('、')); return; }
          log('配樂：第一次要算 ' + miss.join('、') + '（同時算，約一分鐘；算好存起來）…');
          el = document.createElement('iframe'); el.className = 'helper'; el.src = 'battle.html?debug=1&prefs=0'; document.body.appendChild(el);
          return until(function () { var g = el.contentWindow && el.contentWindow.__game; return g && g.bgmRender && g; }, 60000, '配樂的 Blockside').then(function (g) {
            return Promise.all(miss.map(function (id) {
              var d = defs[id], t0 = performance.now();
              return g.bgmRender({ id: id, vol: d.rvol || 0.8, sec: d.sec }).then(function (r) {
                return fetch(r.wav).then(function (x) { return x.arrayBuffer(); }).then(function (ab) {
                  log('配樂 ' + id + ' 算好（' + ((performance.now() - t0) / 1000).toFixed(0) + ' 秒、峰值 ' + (+r.peak).toFixed(2) + '）');
                  return idbPut(db, key(id), { wav: ab, sec: r.sec, peak: r.peak }).then(function () { return take(id, ab, r.sec, r.peak); });
                });
              });
            }));
          });
        });
      }).then(function () { if (el) el.remove(); }, function (e) { if (el) el.remove(); throw e; });
  };
  /** 配樂那一段第 i 個取樣（照影片時間）；超過一遍 ⇒ 從頭接（曲子本身就是一遍一遍的） */
  //   每首照峰值拉到 0.75 再乘 vol（bgmRender 出來的峰值差很多：shenandoah 0.28、granadera 0.73）
  function musicGain(m, u) { var M2 = E.music[m.id], nk = M2 && M2.peak > 0 ? 0.75 / Math.max(0.2, +M2.peak) : 1; return O.env(u, m.len, m.fin || 0, m.fout || 0) * (m.vol == null ? 0.5 : m.vol) * nk; }

  // ── 播放 ──
  var PC = null, PL = null;
  function playMusic(t0) {
    if (!PC) PC = new AudioContext({ sampleRate: A.SR });
    if (PC.state === 'suspended') PC.resume();
    var base = PC.currentTime + 0.05 - t0;
    PL = []; PL.base = base;
    E.sb.music.forEach(function (m) {
      var M2 = E.music[m.id]; if (!M2 || m.at + m.len <= t0) return;
      var src = PC.createBufferSource(), g = PC.createGain(); src.buffer = M2.buf; src.loop = !!m.loop; if (m.loop) { src.loopStart = 0.1; src.loopEnd = 0.1 + M2.pass; }
      src.connect(g); g.connect(PC.destination);
      var st = Math.max(m.at, t0), off = (m.from || 0) + (st - m.at), u0 = st - m.at, N = Math.max(8, Math.ceil((m.len - u0) * 8));
      g.gain.setValueAtTime(musicGain(m, u0), base + st);
      for (var i = 1; i <= N; i++) { var u = u0 + (m.len - u0) * i / N; g.gain.linearRampToValueAtTime(musicGain(m, u), base + m.at + u); }
      src.start(base + st, m.loop ? 0.1 + ((off - 0.1) % M2.pass + M2.pass) % M2.pass : off); src.stop(base + m.at + m.len + 0.05);
      PL.push(src);
    });
  }
  function stopMusic() { (PL || []).forEach(function (s) { try { s.stop(); } catch (e) { } }); PL = null; }

  E.play = function (from) {
    if (E.mode !== 'idle') return;
    E.mode = 'play'; E.abort = false; C.setMode('real'); C.dpr = 1; E.setSize(1920, 1080);
    var run = E.run = {};
    A.wake();
    var t = from || 0, last = C.realNow(), waiting = null;
    resetShots();
    log('播放');
    playMusic(t);
    // 一格：rAF 推；頁面藏起來時 rAF 不發 ⇒ 虛擬時鐘的節拍器（Worker）代推（C.onPace）
    function frame() {
      if (E.mode !== 'play' || E.run !== run) return;
      var now = C.realNow(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      Object.keys(E.src).forEach(function (id) {                        // 預先載入、收掉用完的
        var s = E.src[id];
        if (s.state === 'idle' && t >= s.first - (s.def.lead || LEAD) && t < s.last) s.load().catch(function () { });
        if (s.state === 'ready' && t > s.last + 1) s.kill();
      });
      var need = activeShots(t).filter(function (sh) { return !E.src[sh.src].ready() && E.src[sh.src].state !== 'error'; });
      if (need.length) {                                                // 還沒好 ⇒ 停在這一刻等（配樂跟著停）
        if (!waiting) { waiting = need[0].src; if (PC) PC.suspend(); }
      } else {
        if (waiting) { waiting = null; if (PC) PC.resume(); }
        // 時間跟著配樂的鐘走（PC 等的時候停著）⇒ 掉格時字幕、剪接不會慢慢落後配樂；沒有配樂 ⇒ 照每格的 dt
        if (PC && PL && PL.base != null && PC.state === 'running') { var ta = PC.currentTime - PL.base; dt = Math.max(0, ta - t); t = Math.max(t, ta); } else t += dt;
      }
      mixSources(t, true);
      if (!waiting) runShots(t, dt);
      E.t = t;
      O.draw(E.og, E.sb.texts, t, E.W, E.H, E.fx.concat(waiting ? [{ kind: 'wait', what: waiting, u: now / 1000 }] : []), true);
      if (E.onTime) E.onTime(t);
      if (t >= E.dur) { E.stop(); log('播完'); }
    }
    (function raf() { if (E.mode !== 'play' || E.run !== run) return; frame(); C.realRaf(raf); })();
    C.onPace = function () { if (E.mode === 'play' && E.run === run) frame(); };
  };
  function resetShots() { E.sb.shots.forEach(function (sh) { sh.fired = {}; sh.started = false; sh.warned = false; sh.prepped = false; }); }
  /** 停：播放 ⇒ 馬上收；錄影 ⇒ 只舉旗，錄影那一串自己收尾（收完 mode 才回 idle，選單才能再按） */
  E.stop = function () {
    E.abort = true;
    if (E.mode === 'rec') return;
    E.run = null; E.mode = 'idle'; stopMusic();
    Object.keys(E.src).forEach(function (id) { E.src[id].kill(); });
    C.setMode('real');
  };

  // ── 錄影 ──
  /** o ＝ { W, H, fps, from, to, bitrate, gfx, onFrame(k, n, info) } ⇒ Promise<Blob>（MP4） */
  E.record = function (o) {
    if (E.mode !== 'idle') return Promise.reject(new Error('正在' + E.mode));
    o = o || {};
    E.mode = 'rec'; E.abort = false; E.fps = o.fps || 60;
    var run = E.run = {};
    Object.keys(E.src).forEach(function (id) { E.src[id].kill(); });
    var W = o.W || 1920, H = o.H || 1080, fps = E.fps, from = o.from || 0, to = Math.min(o.to || E.dur, E.dur);
    E.setSize(W, H);
    C.dpr = Math.max(o.ss == null ? 1.5 : o.ss, H / 1080);               // 超取樣：遊戲照 1.5 倍（Blockside 的上限；4K 時地球儀照 2 倍）算，合成時縮成輸出大小（o.ss ＝ 1 ⇒ 不超取樣，試錄用）
    var n = Math.round((to - from) * fps), spans = [], frames = 0, t0w = performance.now(), failed = [];
    var out = new OffscreenCanvas(W, H), og = out.getContext('2d', { alpha: false });
    var mux = new G.TrailerMp4({ video: { width: W, height: H, fps: fps }, audio: { sampleRate: A.SR, channels: 2 } });
    var vErr = null, ve = new VideoEncoder({ output: function (c, m) { mux.video(c, m); }, error: function (e) { vErr = e; } });
    var codec = H > 1440 ? 'avc1.640033' : H > 1080 ? 'avc1.640032' : 'avc1.640028';
    ve.configure({ codec: codec, width: W, height: H, framerate: fps, bitrate: o.bitrate || Math.round(W * H * fps * 0.17), avc: { format: 'avc' }, latencyMode: 'quality' });
    resetShots();
    C.setMode('real');
    log('錄影：' + W + '×' + H + '、' + fps + ' fps、' + (to - from).toFixed(1) + ' 秒（' + n + ' 格）');
    return A.begin(C.now(), (to - from) * 3 + 1200).then(function () {
      var k = 0, prevM = null;
      function ensure(t) {                                              // 這一格要的來源都載好；收掉用完的
        Object.keys(E.src).forEach(function (id) { var s = E.src[id]; if (s.state === 'ready' && t > s.last + 0.5) s.kill(); });
        var need = activeShots(t).map(function (sh) { return E.src[sh.src]; }).filter(function (s) { return !s.ready() && s.state !== 'error'; });
        if (!need.length) {
          var pr = activeShots(t).filter(function (sh) { return sh.prep && !sh.prepped; })[0]; if (!pr) return Promise.resolve(false);
          pr.prepped = true; C.setMode('real'); var ps = E.src[pr.src]; C.freeze(ps.w, false); try { A.gain(ps.w, 0, 0); } catch (e) { } ps.vol = undefined;
          var pp = setInterval(function () { A.sync(C.now()); }, 20);
          return Promise.resolve().then(function () { return pr.prep(ps, E); }).catch(function (e) { log('⚠ prep：' + e.message); }).then(function () { clearInterval(pp); return true; });
        }
        C.setMode('real');                                              // 載入照實際時間跑（Blockside 開場、地球儀的轉場、Worker 都是實際時間）
        Object.keys(E.src).forEach(function (id) { var s = E.src[id]; if (s.ready() && need.indexOf(s) < 0) C.freeze(s.w, true); });   // 其他場先凍住 ⇒ 主執行緒全給要載的（不然全開畫質的海戰照實際時間一直畫，開場分段一格一步、慢到逾時）
        var pump = setInterval(function () { A.sync(C.now()); }, 20);   // 聲音跟著鐘一起往前（環境音不會在接上的那一刻擠成一團）
        return need.reduce(function (p, s) { return p.then(function () { return s.load().catch(function (e) { failed.push(s.id + '（' + e.message + '）'); log('⚠ ' + s.id + ' 沒載成，那幾秒跳過（黑畫面）、照樣錄完'); }); }); }, Promise.resolve())
          .then(function () { return sleep(o.settle == null ? 600 : o.settle); })
          .then(function () { clearInterval(pump); return true; }, function (e) { clearInterval(pump); throw e; });
      }
      function step() {
        if (E.abort || E.run !== run) throw new Error('中止');
        if (vErr) throw vErr;
        if (k >= n) return null;
        var t = from + k / fps;
        return ensure(t).then(function (loaded) {
          if (loaded) prevM = null;
          C.advance(1000 / fps * (E.slow || 1) + 1e-6); E.vt = C.now() / 1000;   // E.slow：慢動作，整頁的鐘走慢（畫面、物理、聲音一起）
          return A.sync(C.now());
        }).then(function () {
          var vt = C.now(), m = A.sampleOf(vt), o0 = Math.round(k * A.SR / fps);
          var nf = Math.round(A.SR / fps), q = E.slow || 1, sq = spans[spans.length - 1], mf = q === 1 ? nf : Math.round(nf * q);
          if (prevM !== null && sq && sq.q === q && Math.abs(m - sq.m1) <= 2 && (q !== 1 || m - prevM === nf)) { sq.n = o0 + nf - sq.o0; sq.m1 = m + mf; }
          else spans.push({ o0: o0, m0: m, n: nf, q: q, m1: m + mf, cont: prevM !== null && sq && Math.abs(m - sq.m1) <= 2 });
          prevM = m;
          mixSources(t, false);
          runShots(t, 1 / fps);
          C.run();
          return snapPanels(t);
        }).then(function () {
          compose(t, og);
          var f = new VideoFrame(out, { timestamp: Math.round(k * 1e6 / fps), duration: Math.round(1e6 / fps) });
          ve.encode(f, { keyFrame: k % (fps * 2) === 0 }); f.close();
          E.t = t; k++; frames++;
          if (o.onFrame && (k % 10 === 0 || k === n)) o.onFrame(k, n, { t: t, sec: (performance.now() - t0w) / 1000, preview: out });
          // 讓出主執行緒：訊息（海圖塊、城鎮規劃）、到時的計時器；編碼排太多 ⇒ 等它
          return sleep(o.idle == null ? 4 : o.idle).then(function () { C.drain(); return hop(); }).then(function () { C.drain(); return ve.encodeQueueSize > 6 ? until(function () { return ve.encodeQueueSize <= 2; }, 60000, '編碼') : null; });
        }).then(step);
      }
      return Promise.resolve().then(step);
    }).then(function () {
      log('畫面錄完（' + frames + ' 格，' + ((performance.now() - t0w) / 1000).toFixed(0) + ' 秒）；收尾聲音…');
      return ve.flush().then(function () { return A.flush(C.now()); }).then(function () { return sleep(300); });
    }).then(function () {
      var total = Math.round((to - from) * A.SR), L = new Float32Array(total), R = new Float32Array(total), XF = 480;
      spans.forEach(function (sp, si) {                                 // 遊戲的聲音：照錄的那幾段剪進來；接縫（換場載入跳掉的那一段）交叉淡化 10 ms，不然喀一聲
        var n2 = Math.min(sp.n, total - sp.o0); if (n2 <= 0) return;
        if (sp.q !== 1) {                                               // 慢動作：聲音跟著拉長（音高一起降）
          var ds = A.read(sp.m0, sp.m1 + 4), st = (sp.m1 - sp.m0) / sp.n;
          for (var a = 0; a < n2; a++) { var xx = a * st, ii = xx | 0, ff = xx - ii, ks = a < XF && !sp.cont ? a / XF : 1; L[sp.o0 + a] += ((ds.L[ii] || 0) * (1 - ff) + (ds.L[ii + 1] || 0) * ff) * ks; R[sp.o0 + a] += ((ds.R[ii] || 0) * (1 - ff) + (ds.R[ii + 1] || 0) * ff) * ks; }
          return;
        }
        var d = A.read(sp.m0, sp.m0 + n2), cut = si > 0 && !sp.cont && spans[si - 1].q === 1;
        for (var i = 0; i < n2; i++) { var k = cut && i < XF ? i / XF : 1; L[sp.o0 + i] += d.L[i] * k; R[sp.o0 + i] += d.R[i] * k; }
        if (cut) { var pv = spans[si - 1], e = A.read(pv.m0 + pv.n, pv.m0 + pv.n + XF); for (i = 0; i < XF && sp.o0 + i < total; i++) { var k2 = 1 - i / XF; L[sp.o0 + i] += e.L[i] * k2; R[sp.o0 + i] += e.R[i] * k2; } }
      });
      E.sb.music.forEach(function (m) {                                 // 配樂
        var M2 = E.music[m.id]; if (!M2) return;
        var b = M2.buf, bl = b.getChannelData(0), br = b.numberOfChannels > 1 ? b.getChannelData(1) : bl, pass = Math.round(M2.pass * A.SR), q0 = Math.round(0.1 * A.SR);
        var s0 = Math.max(m.at, from), s1 = Math.min(m.at + m.len, to);
        for (var x = Math.round((s0 - from) * A.SR), x1 = Math.round((s1 - from) * A.SR); x < x1; x++) {
          var u = (x / A.SR + from) - m.at, j = Math.round(((m.from || 0) + u) * A.SR);
          if (m.loop && j >= q0 + pass) j = q0 + ((j - q0) % pass);
          if (j < 0 || j >= bl.length) continue;
          var gk = musicGain(m, u); L[x] += bl[j] * gk; R[x] += br[j] * gk;
        }
      });
      E.pcm = [L, R]; return null;   // 無頭 Chrome 的 AAC 編碼會卡住 ⇒ 原音送出去，外面編
    }).then(function () {
      log('收場');
      A.end(); if (E.run === run) { E.run = null; E.mode = 'idle'; } C.setMode('real');
      var blob = mux.finish();
      blob.failed = failed;
      log('MP4 好了：' + (blob.size / 1048576).toFixed(1) + ' MB' + (failed.length ? '　⚠ 沒載成的場：' + failed.join('、') : ''));
      return blob;
    }, function (e) {
      Object.keys(E.src).forEach(function (id) { E.src[id].kill(); });
      A.end(); if (E.run === run) { E.run = null; E.mode = 'idle'; } C.setMode('real');
      try { ve.close(); } catch (e2) { }
      throw e;
    });
  };
  // 母帶：照「有聲音的部分」的 RMS 推到約 −16 dBFS（YouTube 會再壓到 −14 LUFS），峰值軟限到 −2 dBFS
  function master(L, R) {
    var s = 0, c = 0, B = 4800;
    for (var i = 0; i + B <= L.length; i += B) { var e = 0; for (var j = i; j < i + B; j++) e += L[j] * L[j] + R[j] * R[j]; e /= 2 * B; if (e > 1e-6) { s += e; c++; } }
    var rms = c ? Math.sqrt(s / c) : 0, g = rms > 0 ? Math.min(4, Math.pow(10, -16 / 20) / rms) : 1, lim = Math.pow(10, -2 / 20);   // −2 dBFS：AAC 編碼後會過衝一點（−1 時量到峰值 1.02）
    for (i = 0; i < L.length; i++) { L[i] = soft(L[i] * g, lim); R[i] = soft(R[i] * g, lim); }
    log('母帶：RMS ' + (20 * Math.log10(rms || 1e-9)).toFixed(1) + ' dB ⇒ ×' + g.toFixed(2));
  }
  function soft(x, lim) { var a = Math.abs(x), k = lim * 0.8; if (a <= k) return x; var y = k + (lim - k) * Math.tanh((a - k) / (lim - k)); return x < 0 ? -y : y; }
  function encodeAudio(L, R, mux) {
    var err = null, ae = new AudioEncoder({ output: function (c, m) { mux.audio(c, m); }, error: function (e) { err = e; } });
    ae.configure({ codec: 'mp4a.40.2', sampleRate: A.SR, numberOfChannels: 2, bitrate: 192000 });
    mux.a.br = 192000;
    var B = 4800;
    for (var o = 0; o < L.length; o += B) {
      var n = Math.min(B, L.length - o), d = new Float32Array(n * 2); d.set(L.subarray(o, o + n), 0); d.set(R.subarray(o, o + n), n);
      ae.encode(new AudioData({ format: 'f32-planar', sampleRate: A.SR, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(o * 1e6 / A.SR), data: d }));
    }
    return ae.flush().then(function () { ae.close(); if (err) throw err; });
  }

  // ── 舞台 ──
  E.mount = function (stage) {
    E.stage = stage;
    var ov = E.ov = document.createElement('canvas'); ov.className = 'ov'; stage.appendChild(ov);
    E.og = ov.getContext('2d');
    E.setSize(1920, 1080);
    C.onInstall = function (w) {
      A.install(w);
      // 鍵盤一律不給遊戲（不小心按到 0 會回主選單、Esc 開設定頁）；Esc ＝ 停
      w.addEventListener('keydown', function (e) { e.stopImmediatePropagation(); e.preventDefault(); if (e.key === 'Escape' && E.mode !== 'idle' && E.onEscape) E.onEscape(); }, true);
      w.addEventListener('keyup', function (e) { e.stopImmediatePropagation(); }, true);
    };
  };
  E.setSize = function (W, H) { E.W = W; E.H = H; E.ov.width = W; E.ov.height = H; E.tmp = E.layer = null; };

  G.Trailer = E;
})(this);

// 宣傳片疊在遊戲畫面上的那一層（trailer.html）：字幕、章節卡、標題、片尾、貨物圖示、黑邊、暗角、淡入淡出
//   全部畫在一張 2D canvas 上（設計尺寸 1920×1080，照輸出大小縮放）⇒ 播放時蓋在 iframe 上面、錄影時直接合成進影片，兩邊同一份。
//   顏色、字照主頁（index.html :root）：金 #d9a441／#f0c56a、字 #f3ead8、海 #0b1e33；中文 Noto Serif TC、英文 Palatino。
(function (G) {
  'use strict';

  var ZH = '"Noto Serif SC", "Noto Serif TC", serif', EN = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';
  var INK = '#f3ead8', GOLD = '#d9a441', GOLD2 = '#f0c56a', SEA0 = '#0b1e33';
  var O = { imgs: {} };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ease(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function eout(x) { x = clamp(x, 0, 1); return 1 - Math.pow(1 - x, 3); }
  /** 進出的淡入淡出：u ＝ 從 t0 起幾秒、len ＝ 全長；fi／fo ＝ 淡入、淡出幾秒 */
  function env(u, len, fi, fo) { return Math.min(fi > 0 ? clamp(u / fi, 0, 1) : 1, fo > 0 ? clamp((len - u) / fo, 0, 1) : 1); }
  O.env = env; O.ease = ease; O.eout = eout;

  /** 先載好要用的圖（貨物圖示等）：names ＝ ['img/goods/rum.png', …] */
  O.load = function (names) {
    return Promise.all(names.map(function (n) {
      if (O.imgs[n]) return O.imgs[n];
      var im = new Image(); im.src = n; O.imgs[n] = im;
      return im.decode().then(function () { return im; }, function () { return im; });
    }));
  };

  function spaced(g, s, x, y, sp) {                                      // 字距（canvas 的 letterSpacing 有的瀏覽器沒有 ⇒ 一個字一個字畫）
    if ('letterSpacing' in g) { g.letterSpacing = sp + 'px'; g.fillText(s, x, y); g.letterSpacing = '0px'; return; }
    var w = 0, ch = Array.from(s); ch.forEach(function (c) { w += g.measureText(c).width + sp; }); w -= sp;
    var x0 = g.textAlign === 'center' ? x - w / 2 : g.textAlign === 'right' ? x - w : x, al = g.textAlign; g.textAlign = 'left';
    ch.forEach(function (c) { g.fillText(c, x0, y); x0 += g.measureText(c).width + sp; }); g.textAlign = al;
  }
  function widthOf(g, s, sp) { return g.measureText(s).width + Math.max(0, Array.from(s).length - 1) * sp; }

  // ── 各種元素：draw(g, e, u, k)：g 已經縮放成 1920×1080 的座標；u ＝ 這一項開始後幾秒；k ＝ 不透明度 ──
  var KIND = {};

  /** 黑邊（電影寬銀幕）：e.h ＝ 上下各多高（px），進出時滑進滑出 */
  KIND.bars = function (g, e, u, k) {
    var h = (e.h || 110) * ease(k);
    g.fillStyle = '#000'; g.fillRect(0, 0, 1920, h); g.fillRect(0, 1080 - h, 1920, h);
  };
  /** 暗角 */
  KIND.vignette = function (g, e, u, k) {
    var r = g.createRadialGradient(960, 540, 420, 960, 540, 1180);
    r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,0,' + ((e.a || 0.55) * k) + ')');
    g.fillStyle = r; g.fillRect(0, 0, 1920, 1080);
  };
  /** 整個畫面蓋一層顏色（淡入淡出、轉場的白閃） */
  KIND.fill = function (g, e, u, k) { g.globalAlpha = k * (e.a == null ? 1 : e.a); g.fillStyle = e.color || '#000'; g.fillRect(0, 0, 1920, 1080); g.globalAlpha = 1; };

  /** 字幕：中文一行（大）＋ 英文一行（小、金），在下方黑邊上面；字一個一個浮上來 */
  KIND.cap = function (g, e, u, k) {
    var y = e.y || 905, x = e.x || 960, a = k, rise = (1 - eout(u / 0.9)) * 14;   // x：右邊有面板時往左挪
    g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 18; g.shadowOffsetY = 2;
    g.font = '500 ' + (e.size || 50) + 'px ' + ZH; g.fillStyle = INK; g.globalAlpha = a;
    spaced(g, e.zh, x, y + rise, (e.size || 50) * 0.12);
    if (e.en) {
      g.font = 'italic ' + (e.esize || 25) + 'px ' + EN; g.fillStyle = INK; g.globalAlpha = a * ease((u - 0.15) / 0.5); g.shadowColor = '#000'; g.shadowBlur = 6; for (var n = 0; n < 3; n++)
      spaced(g, e.en, x, y + (e.esize || 25) * 1.45 + rise * 0.6, 1.5);
    }
    g.restore();
  };
  /** 小標（左上角章節名，例：Ⅱ　海戰） */
  KIND.kicker = function (g, e, u, k) {
    g.save(); g.globalAlpha = k; g.textBaseline = 'middle';
    var x = 96, y = 150 + (e.dy || 0);
    g.fillStyle = GOLD; g.fillRect(x, y - 1, 46 * ease(u / 0.8), 2);
    g.font = '600 26px ' + ZH; g.fillStyle = GOLD2; g.shadowColor = 'rgba(0,0,0,0.8)'; g.shadowBlur = 10;
    spaced(g, e.zh, x + 62, y, 6);
    if (e.en) { g.font = 'italic 19px ' + EN; g.fillStyle = INK; g.globalAlpha = k * 0.75; spaced(g, e.en, x + 62, y + 32, 3); }
    g.restore();
  };
  /** 章節卡：上面一行小字、中間大字（金色漸層）、兩條線往兩邊拉開；e.bg ＝ 底色的不透明度（0 ＝ 直接蓋在畫面上） */
  KIND.card = function (g, e, u, k) {
    g.save();
    if (e.bg) { g.globalAlpha = k * e.bg; g.fillStyle = e.bgColor || '#05090f'; g.fillRect(0, 0, 1920, 1080); }
    var cy = e.y || 540, sz = e.size || 112, sp = sz * 0.16, s = 1 + 0.04 * (1 - eout(u / 2.4));
    g.translate(960, cy); g.scale(s, s);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 ' + sz + 'px ' + ZH;
    var w = widthOf(g, e.zh, sp), gr = g.createLinearGradient(0, -sz / 2, 0, sz / 2);
    gr.addColorStop(0, '#fff3c9'); gr.addColorStop(0.45, GOLD2); gr.addColorStop(1, '#a97a26');
    g.globalAlpha = k; g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 30; g.fillStyle = gr;
    spaced(g, e.zh, 0, 0, sp);
    g.shadowBlur = 0;
    var lw = (w / 2 + 70) * eout(u / 1.4);
    g.fillStyle = GOLD; g.globalAlpha = k * 0.8;
    g.fillRect(-lw, sz * 0.72, lw * 2, 2);
    if (e.top) { g.font = '600 30px ' + ZH; g.fillStyle = INK; g.globalAlpha = k * ease((u - 0.2) / 0.8); spaced(g, e.top, 0, -sz * 0.95, 12); }
    if (e.en) { g.font = 'italic 30px ' + EN; g.fillStyle = GOLD2; g.globalAlpha = k * ease((u - 0.4) / 0.9); spaced(g, e.en, 0, sz * 1.15, 10); }
    g.restore();
  };
  /** 標題：Blocksail（金色、一道光掃過）＋ 標語 */
  KIND.logo = function (g, e, u, k) {
    g.save();
    if (e.bg) { g.globalAlpha = k * e.bg; g.fillStyle = '#04080e'; g.fillRect(0, 0, 1920, 1080); }
    var cy = e.y || 500, sz = e.size || 150, s = 1.0 + 0.05 * (1 - eout(u / 3));
    g.translate(960, cy); g.scale(s, s); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 ' + sz + 'px ' + EN;
    var sp = sz * 0.12, w = widthOf(g, 'BLOCKSAIL', sp);
    // 字跟掃過去的那道光先畫在自己的一張上（source-atop 只蓋到字；⛔ 直接畫在這一層會連底下的暗幕、片尾底色一起掃亮）
    var cw = Math.ceil(w + sz * 2), ch = Math.ceil(sz * 2), lc = O.logoC || (O.logoC = new OffscreenCanvas(cw, ch));
    if (lc.width !== cw || lc.height !== ch) { lc.width = cw; lc.height = ch; }
    var lg2 = lc.getContext('2d'); lg2.setTransform(1, 0, 0, 1, 0, 0); lg2.clearRect(0, 0, cw, ch); lg2.translate(cw / 2, ch / 2);
    lg2.font = g.font; lg2.textAlign = 'center'; lg2.textBaseline = 'middle';
    var gr = lg2.createLinearGradient(-w / 2, -sz / 2, w / 2, sz / 2);
    gr.addColorStop(0, '#a97a26'); gr.addColorStop(0.35, GOLD2); gr.addColorStop(0.5, '#fff6d8'); gr.addColorStop(0.65, GOLD2); gr.addColorStop(1, '#8c611c');
    lg2.fillStyle = gr; spaced(lg2, 'BLOCKSAIL', 0, 0, sp);
    var sw = (eout((u - 0.3) / 1.8) * 1.4 - 0.2) * w - w / 2;              // 一道光從左掃到右
    if (u > 0.3 && u < 2.4) {
      lg2.globalCompositeOperation = 'source-atop';
      var lg = lg2.createLinearGradient(sw - 90, 0, sw + 90, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,252,235,0.75)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      lg2.fillStyle = lg; lg2.fillRect(-cw / 2, -ch / 2, cw, ch); lg2.globalCompositeOperation = 'source-over';
    }
    g.globalAlpha = k; g.shadowColor = 'rgba(0,0,0,0.85)'; g.shadowBlur = 40;
    g.drawImage(lc, -cw / 2, -ch / 2);
    g.shadowBlur = 0; g.fillStyle = GOLD; g.globalAlpha = k * 0.85;
    var lw = (w / 2) * eout((u - 0.5) / 1.2); g.fillRect(-lw, sz * 0.62, lw * 2, 2);
    g.font = '600 ' + Math.round(sz * 0.36) + 'px ' + ZH; g.fillStyle = INK; g.globalAlpha = k * ease((u - 0.7) / 1.0);
    if (e.zh) spaced(g, e.zh, 0, sz * 1.06, sz * 0.07);
    if (e.en) { g.font = 'italic ' + Math.round(sz * 0.22) + 'px ' + EN; g.fillStyle = GOLD2; g.globalAlpha = k * ease((u - 1.3) / 1.0); spaced(g, e.en, 0, sz * 1.42, 4); }
    g.restore();
  };
  /** 片尾：標題縮小、一行三個動詞、資料來源 */
  KIND.end = function (g, e, u, k) {
    g.save(); g.globalAlpha = k; g.fillStyle = '#04080e'; g.fillRect(0, 0, 1920, 1080);
    KIND.logo(g, { y: 380, size: 120, zh: e.zh, en: e.en }, u, k);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    (e.lines || []).forEach(function (L, i) {
      g.font = (i === 0 ? '600 22px ' : '17px ') + (i === 0 ? ZH : '"Noto Sans SC", "Microsoft YaHei", sans-serif');
      g.fillStyle = i === 0 ? GOLD2 : '#b9c6d3'; g.globalAlpha = k * ease((u - 1.2 - i * 0.12) / 0.8) * (i === 0 ? 1 : 0.8);
      g.fillText(L, 960, 760 + i * (i === 0 ? 0 : 30) + (i ? 26 : 0));
    });
    g.restore();
  };
  /** 貨物圖示：一圈一圈飛進來排成弧形，名字在下面（e.items ＝ [{ img, zh }]） */
  KIND.goods = function (g, e, u, k) {
    var L = e.items || [], n = L.length, cx = e.x || 960, cy = e.y || 540, R = e.r || 330, sz = e.size || 104;
    g.save(); g.imageSmoothingEnabled = false; g.textAlign = 'center'; g.textBaseline = 'top';
    L.forEach(function (it, i) {
      var t = (u - i * (e.gap || 0.12)) / 0.7, q = eout(t); if (t <= 0) return;
      var a0 = (e.a0 == null ? -Math.PI * 0.92 : e.a0), a1 = (e.a1 == null ? -Math.PI * 0.08 : e.a1), a = n > 1 ? a0 + (a1 - a0) * i / (n - 1) : (a0 + a1) / 2;
      var x = cx + Math.cos(a) * R * (0.6 + 0.4 * q), y = cy + Math.sin(a) * R * 0.62 * (0.6 + 0.4 * q) + (1 - q) * 60, s = sz * (0.6 + 0.4 * q);
      var bob = Math.sin(u * 1.6 + i) * 4;
      g.globalAlpha = k * clamp(t, 0, 1);
      g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 16;
      var im = O.imgs[it.img]; if (im && im.complete && im.naturalWidth) g.drawImage(im, x - s / 2, y - s / 2 + bob, s, s);
      g.shadowBlur = 8; g.font = '600 22px ' + ZH; g.fillStyle = INK; g.fillText(it.zh, x, y + s / 2 + 6 + bob);
      if (it.p) { g.font = '18px ' + EN; g.fillStyle = GOLD2; g.fillText(it.p, x, y + s / 2 + 34 + bob); }
    });
    g.restore();
  };
  /** 船隊（地球儀上的真資料：__globe.fine() 每艘的位置 ⇒ __globe.proj 的畫面座標）：e.ships ＝ [{ x, y, tx, ty, pirate, trail: [[x, y]…] }]
   *  一艘 ＝ 發光的點 ＋ 走過的尾跡 ＋ 往目的港的虛線（流動）；遊戲本身畫的船只有幾個像素，影片上看不見 ⇒ 這一層把它標出來 */
  KIND.fleets = function (g, e, u, k) {
    (e.ships || []).forEach(function (s) {
      var c = s.pirate ? '255,96,80' : '240,197,106';
      if (s.tx != null) {
        g.save(); g.setLineDash([10, 12]); g.lineDashOffset = -u * 30; g.strokeStyle = 'rgba(' + c + ',' + (0.35 * k) + ')'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.tx, s.ty); g.stroke(); g.restore();
      }
      var T = s.trail || [];
      for (var i = 1; i < T.length; i++) { g.strokeStyle = 'rgba(' + c + ',' + (k * 0.7 * i / T.length) + ')'; g.lineWidth = 3; g.beginPath(); g.moveTo(T[i - 1][0], T[i - 1][1]); g.lineTo(T[i][0], T[i][1]); g.stroke(); }
      var rg = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 22); rg.addColorStop(0, 'rgba(' + c + ',' + (0.9 * k) + ')'); rg.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = rg; g.beginPath(); g.arc(s.x, s.y, 22, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,250,235,' + k + ')'; g.beginPath(); g.arc(s.x, s.y, 4.5, 0, 7); g.fill();
    });
    (e.ports || []).forEach(function (p) {
      g.save(); g.globalAlpha = k; g.strokeStyle = GOLD2; g.lineWidth = 2; g.beginPath(); g.arc(p.x, p.y, 9 + 3 * Math.sin(u * 3 + p.x), 0, 7); g.stroke(); g.restore();
    });
  };
  /** 載入中的小提示（只有播放時、等下一場還沒好才畫；錄影不會出現在影片裡） */
  KIND.wait = function (g, e, u, k) {
    g.save(); g.globalAlpha = 0.7 * k; g.fillStyle = INK; g.font = '18px "Noto Sans TC", sans-serif'; g.textAlign = 'right';
    g.fillText('載入下一場… ' + (e.what || ''), 1880, 1050);
    g.beginPath(); g.arc(1880 - g.measureText('載入下一場… ' + (e.what || '')).width - 22, 1044, 8, u * 5, u * 5 + 4.5); g.strokeStyle = GOLD2; g.lineWidth = 2; g.stroke();
    g.restore();
  };

  /** 畫一格：items ＝ 故事板的文字項（有 t0、t1、kind…）；t ＝ 宣傳片的時間（秒）；W、H ＝ canvas 的實際大小 */
  O.draw = function (g, items, t, W, H, extra, under) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    g.setTransform(W / 1920, 0, 0, H / 1080, 0, 0);
    function ex() { (extra || []).forEach(function (e) { var f = KIND[e.kind]; if (f) { g.save(); f(g, e, e.u == null ? t : e.u, e.k == null ? 1 : e.k); g.restore(); } }); }
    if (under) ex();                                                    // 鏡頭腳本的疊層在字幕、黑邊底下
    function one(e) {
      if (t < e.t0 || t > e.t1) return;
      var u = t - e.t0, k = env(u, e.t1 - e.t0, e.fi == null ? 0.7 : e.fi, e.fo == null ? 0.6 : e.fo);
      if (k <= 0) return;
      var f = KIND[e.kind]; if (f) { g.save(); f(g, e, u, k); g.restore(); }
    }
    items.forEach(function (e) { if (e.kind !== 'bars') one(e); });
    items.forEach(function (e) { if (e.kind === 'bars') one(e); });     // 黑邊最後畫（轉場的白霧、暗幕不蓋到它）
    if (!under) ex();
    g.setTransform(1, 0, 0, 1, 0, 0);
  };
  O.KIND = KIND; O.setZH = function (f) { ZH = f; };

  G.TrailerOverlay = O;
})(this);

// 第三支宣傳片：海浪（TASK-2046）。場景座標：公尺，x 東、y 北，原點 ＝ 這一場的海域。風從東邊來 ⇒ 浪往西跑。
(function (G) {
  'use strict';
  var E = G.Trailer, M = E.M, S = {}, L = M.lerp, D = Math.PI / 180;
  /** 每個場景共用的手：風、時刻、擺船、把舵、瘋狗浪、鏡頭 */
  function kit(s, def) {
    var B = s.B0, V = s.V, T = s.T = { hold: {}, sp: {} }, p = B.scenario.p, W = s.w, y = p.year || 1666, m = p.month || 8, d = p.day || 9, a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    var jd0 = d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045 - 0.5;
    /** 風 m/s；rain ⇒ 暴風雨（浪高倍率照航海模式：風 ÷ 6，最多 3） */
    T.wind = function (ms, rain, from) { p.weather = rain ? 'storm' : 'clear'; p.stormWind = 1; p.stormWaves = M.clamp(ms / 6, 0.3, 3); p.wspd = ms / 7; p.wdir = from == null ? 90 : from; W.__clouds(!rain); T.gain = rain ? 1.45 : 1; };
    T.hour = function (h) { W.__simSet(jd0 + (h - p.lon / 15) / 24); };
    T.put = function (id, x, y, h, sp) { var q = s.ll([x, y]); V.place(id, q[0], q[1], h, 0); T.hold[id] = h; T.sp[id] = sp || 0; };
    T.ids = B.hbattle.foes().map(function (f) { return f.id; });
    T.n = {}; [s.me].concat(T.ids).forEach(function (id, i) { var k = (i ? B.hbattle.foes()[i - 1].type : p.blue[0]).replace('blockyard_', ''); (T.n[k] = T.n[k] || []).push(id); });
    T.id = function (k, i) { return T.n[k][i || 0]; };
    /** 只留這幾艘在鏡頭裡：{ 名字或編號: [x, y, 航向, 船速] }，其他的擺到天邊 */
    T.stage = function (o) { var used = {}; Object.keys(o).forEach(function (k) { var id = isNaN(+k) ? T.id(k) : +k; used[id] = 1; T.put.apply(null, [id].concat(o[k])); }); T.ids.forEach(function (id, i) { if (!used[id]) { delete T.hold[id]; var q = s.ll([2600 + i * 180, -3600]); V.place(id, q[0], q[1], 90, 0); V.order(id, 0, 0); } }); };
    T.rogue = function (sec, x, y) { var z = B.hseaMap.rogue(0.02), x0 = z.x, y0 = z.y, o = B.hseaMap.rogue(sec), c = s.ship(s.me).c, h = B.hsea.phys(), dx = x - c[0], dy = y - c[1], k = Math.cos(h.th), n = Math.sin(h.th); o.x = x0 + k * dx - n * dy; o.y = y0 + n * dx + k * dy; T.rg = [T.clock() + sec, x, y]; return o; };
    T.clock = function () { var q = B.hsea.phys().t; if (T.c0 == null) { T.c0 = q; T.cs = 0; } T.cs += ((q - T.c0) % 120 + 120) % 120; T.c0 = q; return T.cs; };
    T.at = function (id) { var q = V.state(id); return q ? [q.hdg, q.roll / D, q.pitch / D, q.heave, q.water].map(function (v) { return Math.round(v); }) : null; };
    T.sea = function (x, y) { var q = s.ll([x, y]), lo = q[0] * D, la = q[1] * D; return B.hsea.heightAt([Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)], 0, true); };
    W.setInterval(function () { for (var i in T.hold) { var q = V.state(+i); if (!q) continue; var e = ((T.hold[i] - q.hdg + 540) % 360) - 180; V.order(+i, T.sp[i], M.clamp(e * 0.06, -0.5, 0.5)); } }, 50);
    W.setInterval(function () { G.FilmCfg.apply(W); }, 200);                // 遊戲自己會改回去的也壓住
    if (!s.def.battle) { T.ids.forEach(function (id) { s.hold(id); }); s.hold(0, { fire: false }); }
  }
  /** 鏡頭：相對船的航向（放船時的航向，不跟著晃），[眼 前,右,高, 看 前,右,高]；慢慢跟船，眼睛至少離浪面 2.5 m。who 沒給 ⇒ 場地座標 [東,北,高] */
  function view(s, who, o, first) {
    var c = [0, 0, 0], f = [0, 1], r = [1, 0];
    if (who != null) { var id = typeof who === 'string' ? s.T.id(who) : who, q = s.ship(id), h = (s.T.hold[id] == null ? q.hdg : s.T.hold[id]) * D, t = [q.c[0], q.c[1], q.q ? q.q.heave : 0]; s.f = first || !s.f ? t : s.def.battle ? [t[0], t[1], L(s.f[2], t[2], 0.09)] : [L(s.f[0], t[0], 0.06), L(s.f[1], t[1], 0.06), L(s.f[2], t[2], 0.09)]; c = s.f; f = [Math.sin(h), Math.cos(h)]; r = [Math.cos(h), -Math.sin(h)]; }
    else { f = [1, 0]; r = [0, 1]; if (s.grp) { var h3 = 0; s.grp.forEach(function (i) { var q = s.T.at(i); h3 += q ? q[3] / s.grp.length : 0; }); s.gz = first || s.gz == null ? h3 : L(s.gz, h3, 0.07); c = [0, 0, s.gz]; } }
    var P = function (i, k) { return [c[0] + f[0] * o[i] + r[0] * o[i + 1], c[1] + f[1] * o[i] + r[1] * o[i + 1], o[i + 2] + c[2] * k]; }, e = P(0, 0.6), a = P(3, 1), w = Math.max(s.T.sea(e[0], e[1]), s.T.sea(e[0] + 7, e[1]), s.T.sea(e[0] - 7, e[1]), s.T.sea(e[0], e[1] + 7), s.T.sea(e[0], e[1] - 7)) + (o[7] || 2.6);
    s.ez = first || s.ez == null ? Math.max(e[2], w) : Math.max(w, L(s.ez, Math.max(e[2], w), 0.08)); e[2] = s.ez; s.look(e, a);
  }
  /** 一鏡。o: set(s) 擺場、who、a/b 鏡頭起訖、warm 暖機 ms、ev(s,k) 事件、log 要記橫搖的船 */
  function shot(t0, t1, o) {
    var cam = function (s, u, len, first) { if (s.T.tick) s.T.tick(); if (o.cam) { var P = o.cam(s, M.ease(u / len), first), e = P[0]; if (!s.in) e[2] = Math.max(e[2], s.T.sea(e[0], e[1]) + 3); return s.look(e, P[1]); } s.grp = o.grp; var p = M.ease(u / len), b = o.b || o.a; view(s, o.who, o.a.map(function (x, i) { return L(x, b[i], p); }), first); };
    return { src: 'a', t0: t0, t1: t1, fin: o.fin || 0, fout: o.fout || 0, vol: o.vol,
      prep: async function (s) { await s.ready(); s.speed(1); E.slow = 1; s.in = false; s.w.__near = null; s.T.gain = 1; o.set(s, s.T); s.f = s.ez = null; s.did = {}; for (var i = 0, t0 = s.T.clock(), t = 0, n = (o.warm || 7000) / 1000; t < n || (o.until && t < (o.max || 300) && !o.until(s, s.T)); i++) { if (o.until && i % 300 === 299) E.log('等戰況 ' + Math.round(t) + ' 秒 ' + (s.T.say ? s.T.say() : '')); if (o.pre) o.pre(s, s.T, t); cam(s, 0, 1, i < 2); await s.wait(33); t = s.T.clock() - t0; } s.sec = -1; var k = G.FilmCfg.check(s.w, Object.keys(s.T.hold).map(Number)); E.log(k.say); if (k.bad.length) { E.log('ERR 沒到最高配置：' + k.bad.join('；')); throw new Error('沒到最高配置：' + k.bad.join('；')); } },
      run: function (s, k) { s.ku = k.u; if (k.u < 0.02 && s.T.say && s.said !== t0) { s.said = t0; E.log('開鏡 ' + s.T.say()); } cam(s, k.u, k.len); if (o.ev) o.ev(s, k); var q = Math.floor(k.u); if (q !== s.sec) { s.sec = q; E.log(k.t.toFixed(1) + (s.T.rg ? ' 瘋 ' + (s.T.rg[0] - s.T.clock()).toFixed(1) + 's 高 ' + s.T.sea(s.T.rg[1], s.T.rg[2]).toFixed(1) : '') + ' 浪 ' + s.B0.hseaMap.Hs.toFixed(1) + ' ' + (o.log || [o.who]).filter(Boolean).map(function (w) { return w + ':' + s.T.at(typeof w === 'string' ? s.T.id(w) : w); }).join(' ') + (function () { var h = s.B0.hwake, x = s.B0.hsfx && s.B0.hsfx.state() || {}; return ' ｜砸 ' + (h.stat.slam || 0) + ' 聲 ' + (x.n && x.n.slam || 0) + ' ' + x.ac + ' ' + x.bus + ' ' + (x.err || ''); })()); } } };
  }
  function once(at, fn) { return function (s, T, t) { if (t >= at && !s.did[at]) { s.did[at] = 1; fn(s, T); } }; }
  function src(blue, red, o) { var id = function (a) { return a.map(function (x) { return 'blockyard_' + x; }); }; return Object.assign({ kind: 'sea', site: 'pacific', tod: 10, dist: 200, wdir: 90, weather: 'storm', blue: id(blue), red: id(red), setup: async function (s) { kit(s); } }, o || {}); }
  function seg(dur, a, shots) { return { dur: dur, sources: { a: a }, music: [], shots: shots, texts: [{ kind: 'vignette', t0: 0, t1: dur, a: 0.35 }] }; }
  var SUN0 = 18.3, SUN1 = 18.6;                                            // 結尾：夕陽落海，十二秒走這一段當地時間
  var SHORE = 900;                                                         // 沙灘在替身船東邊幾公尺（大員北邊 23.14°N）
  var X = 600;                                                            // 玩家自己的船（擺不動）留在原點，戲在東邊 600 m

  // 0 開場：瘋狗浪在小船背後立起來（鏡頭在下風面、貼著水）
  S.hook = seg(5, src(['merrimack', 'sherborne'], ['cruizer']), [
    shot(0, 5, { who: 2, a: [14, -50, 2, 2, 6, 7], b: [8, -42, 2, 2, 6, 8], warm: 13500, set: function (s, T) { T.hour(15.5); T.wind(36, false); T.stage({ 2: [X, 0, 0, 0] }); T.rogue(18.2, X, 0); }, pre: once(11, function (s, T) { T.put(2, X, 0, 0, 0); }) })]);
  // 1 片名：聖三一號迎著颱風，從浪後面整艘冒出來
  S.title = seg(6, src(['merrimack', 'trinidad'], ['cruizer']), [
    shot(0, 6, { who: 'trinidad', a: [95, -42, 4, 10, 0, 17], b: [80, -50, 5, 6, 0, 17], fin: 0.3, set: function (s, T) { T.hour(13); T.wind(45, true); T.stage({ trinidad: [X, 0, 80, 3] }); }, warm: 12000 })]);
  // 2 風力階梯：每一級換一艘船
  S.ladder = seg(20, src(['merrimack', 'lepa', 'ngalawa', 'bluenose', 'mayflower'], ['cruizer']), [
    shot(0, 5, { who: 'lepa', a: [21, -22, 3, 2, 2, 4], b: [15, -24, 3, 2, 2, 4], set: function (s, T) { T.hour(7); T.wind(5, false); T.stage({ lepa: [X, 0, 220, 1.5], ngalawa: [X + 4, 30, 220, 1.8] }); } }),
    shot(5, 10, { who: 'bluenose', a: [44, 50, 5, 0, 0, 14], b: [30, 54, 5, 0, 0, 14], set: function (s, T) { T.hour(9); T.wind(10, false); T.stage({ bluenose: [X, 0, 215, 5] }); } }),
    shot(10, 15, { who: 'mayflower', a: [34, -42, 4, 0, 0, 11], b: [22, -46, 4, 0, 0, 11], set: function (s, T) { T.hour(11); T.wind(14, false); T.stage({ mayflower: [X, 0, 225, 4] }); T.rogue(9.5, X - 20, -20); } }),
    shot(15, 20, { who: 'cruizer', a: [48, 48, 4, 0, 0, 13], b: [34, 54, 4, 0, 0, 13], set: function (s, T) { T.hour(16); T.wind(22, false); T.stage({ cruizer: [X, 0, 235, 5] }); T.rogue(11.5, X - 30, -25); }, warm: 9000 })]);
  // 2b 暴風雨、颱風：衝過浪頂，鏡頭留到砸回水面（Tim 2027-01-01「希望東寧洋船跟三一號鏡頭久一點 拍攝到落水後的水花」）
  S.storm = seg(11, src(['merrimack', 'tungning'], ['cruizer']), [
    shot(0, 11, { who: 'tungning', a: [40, 30, 3, 6, 0, 6, 0, 5], b: [30, 32, 3, 6, 0, 6, 0, 5], warm: 10000, set: function (s, T) { T.hour(13); T.wind(34, true); T.stage({ tungning: [X, 0, 88, 4] }); T.rogue(13.5, X + 35, 0); } })]);
  S.storm2 = seg(12, src(['merrimack', 'sherborne'], ['tridente']), [
    shot(0, 12, { who: 'tridente', a: [80, 46, 5, 20, 0, 9, 0, 5], b: [60, 50, 5, 20, 0, 9, 0, 5], warm: 12000, set: function (s, T) { T.hour(13); T.wind(58, true); T.stage({ tridente: [X, 0, 88, 5] }); T.rogue(16, X + 45, 0); } })]);
  // 3b 大福船側面挨大浪（Tim「大福船實際看起來沒在晃動(剛好沒碰到浪)」）
  S.dafu = seg(9, src(['merrimack', 'dafu'], ['haicang']), [
    shot(0, 9, { who: 'dafu', a: [-8, -50, 4, 2, 0, 9, 0, 4], b: [4, -46, 4, 2, 0, 9, 0, 4], log: ['dafu', 'haicang'], warm: 13000, set: function (s, T) { T.hour(13); T.wind(36, true); T.stage({ dafu: [X, 0, 0, 1], haicang: [X + 34, 46, 10, 1] }); T.rogue(17, X, 0); }, pre: once(8, function (s, T) { T.put(T.id('dafu'), X, 0, 0, 1); T.put(T.id('haicang'), X + 34, 46, 10, 1); }) })]);
  // 3 大船小船：同一片颱風
  S.size = seg(22, src(['merrimack', 'trinidad', 'tekpai', 'longship', 'dafu'], ['galeazza', 'tongiaki', 'haicang', 'sampan']), [
    shot(0, 10, { who: 'tekpai', a: [6, 34, 3, -2, -8, 4], b: [0, 38, 3, -2, -8, 5], log: ['tekpai', 'sampan', 'trinidad'], warm: 11000, set: function (s, T) { T.hour(13); T.wind(45, true); T.stage({ trinidad: [X + 70, 4, 190, 0], tekpai: [X, 0, 190, 0], sampan: [X - 4, 20, 190, 0] }); T.rogue(17, X, 0); }, pre: once(7.5, function (s, T) { T.put(T.id('tekpai'), X, 0, 190, 0); T.put(T.id('sampan'), X - 4, 20, 190, 0); T.put(T.id('trinidad'), X + 70, 4, 190, 0); }) }),
    shot(10, 16, { who: 'galeazza', a: [60, -40, 3, 4, 0, 9], b: [44, -48, 3, 0, 0, 9], set: function (s, T) { T.hour(13); T.wind(45, true); T.stage({ galeazza: [X, 0, 85, 3] }); }, warm: 9000 }),
    shot(16, 22, { who: 'tongiaki', a: [28, 32, 3, 0, 0, 5], b: [20, 36, 3, 0, 0, 5], log: ['tongiaki', 'longship'], set: function (s, T) { T.hour(13); T.wind(45, true); T.stage({ tongiaki: [X, 0, 60, 2], longship: [X - 6, 44, 70, 3] }); }, warm: 8000 })]);
  // 4 四種角度，同一道瘋狗浪（颱風級的浪；四艘在浪到之前 9 秒擺好）
  var TAKE = [[30, 21, 0.5], [28, 21, 1], [27, 21, 2], [30, 20, 1], [32, 21, 1], [25, 21, 1]][+(new URLSearchParams(G.location.search).get('take') || 0)];   // 風、幾秒後到頂、正對浪那張的船速
  function four(s, T) { [90, 45, 0, 270].forEach(function (h, i) { T.put(2 + i, X + [-10, -5, 0, 10][i], (1.5 - i) * 16, h, [TAKE[2], 1, 0.3, 1][i]); }); }
  S.angle = seg(20, src(['merrimack', 'tekpai', 'tekpai', 'tekpai', 'tekpai'], ['cruizer']), [
    shot(0, 7, { a: [X - 50, -18, 7, X, 0, 1, 0, 3], b: [X - 44, -14, 7, X, 0, 1, 0, 3], grp: [2, 3, 4, 5], log: [2, 3, 4, 5], warm: 7000, set: function (s, T) { T.hour(15.5); T.wind(12, false); four(s, T); }, pre: once(4, four) }),
    shot(7, 20, { a: [X - 58, -16, 9, X, 0, 2, 0, 5], b: [X - 48, -14, 9, X - 2, 0, 2, 0, 5], grp: [2, 3, 4, 5], log: [2, 3, 4, 5], warm: 14000, set: function (s, T) { T.hour(15.5); T.wind(TAKE[0], false); four(s, T); T.rogue(TAKE[1], X, 0); }, pre: once(11, four) })]);
  // 5 聖三一號 × 瘋狗浪
  S.trinidad = seg(18, src(['merrimack', 'trinidad'], ['cruizer']), [
    shot(0, 10, { who: 'trinidad', a: [70, 105, 4, 6, 0, 15], b: [40, 100, 4, 0, 0, 15], warm: 13000, set: function (s, T) { T.hour(13); T.wind(58, true); T.stage({ trinidad: [X, 0, 90, 4] }); T.rogue(18.5, X + 20, 0); } }),
    shot(10, 18, { who: 'trinidad', a: [-64, 30, 14, 24, 0, 13], b: [-54, 36, 13, 24, 0, 13], warm: 9000, set: function (s, T) { T.hour(13); T.wind(58, true); T.stage({ trinidad: [X, 0, 90, 4] }); T.rogue(13, X + 10, 0); } })]);
  // 6 烏爾克號：1661 年八月，大員外海；後一段擱淺在岸邊
  S.urk = seg(14, src(['merrimack', 'urk'], ['koudekerke', 'graveland', 'ankeveen', 'vink'], { site: 'tayouan', tod: 15, year: 1661, month: 8, day: 12 }), [
    shot(0, 7, { who: 'urk', a: [46, 40, 3, 0, 0, 9], b: [34, 46, 3, 0, 0, 9], warm: 9000, set: function (s, T) { T.wind(28, true); T.stage({ urk: [X, 0, 80, 3], koudekerke: [X + 10, 95, 80, 3], graveland: [X + 120, 40, 80, 3], ankeveen: [X + 150, 130, 80, 3], vink: [X - 60, 150, 80, 3] }); } }),
    shot(7, 14, { who: 'urk', a: [-40, 40, 3, 6, 0, 9], b: [-30, 46, 3, 6, 0, 9], warm: 9000, set: function (s, T) { T.wind(36, true); T.stage({ urk: [X, 0, 250, 4], koudekerke: [X - 110, 60, 250, 4], graveland: [X - 70, -90, 250, 4] }); } })]);
  //   被大浪拍上岸（Tim「可以用暴風雨大浪把船拍到岸上試試」「可以嘗試一鏡到底 拍攝拍上岸擱淺」）：場地借東岸一段水深貼岸的沙灘（大員外海太淺，大浪進不來）。
  //   一鏡到底：大浪從外海推過來 ⇒ 船被抬起來往岸上衝 ⇒ 浪退、擱在沙上。岸在西邊，浪往西走；鏡頭在岸上往外海看。
  var ASH = G.ASH || { x: -1205, y: 3000, h: 185, r: [6.5, -1200, 3000], w: 45, a: [-1296, 2962, 9, -1200, 3002, 5, 0, 3], b: [-1284, 2972, 6, -1222, 3000, 5, 0, 3] };
  S.ashore = seg(16, src(['merrimack', 'urk'], ['koudekerke'], { site: 'beach', tod: 15, year: 1661, month: 8, day: 17 }), [
    shot(0, 16, { a: ASH.a, b: ASH.b, log: ['urk'], warm: 9000, set: function (s, T) { T.hour(12.5); T.gain = 1.35; T.wind(ASH.w, true); T.stage({ urk: [ASH.x, ASH.y, ASH.h, 0] }); T.rogue(ASH.r[0] + 9, ASH.r[1], ASH.r[2]); }, pre: once(6, function (s, T) { T.put(T.id('urk'), ASH.x, ASH.y, ASH.h, 0); }) })]);
  // 檢查用：港口（碼頭平常天、颱風時水淹到哪）
  S.porttest = seg(4, src(['merrimack', 'urk'], ['koudekerke'], { site: 'keelung', tod: 10, year: 1700, month: 8, day: 17, wdir: 0 }), [shot(0, 4, { who: 'urk', a: [40, 20, 9, 0, 0, 4], set: function (s, T) { T.wind(5, false); } })]);
  // 7 莫尼特號：1862 年除夕前夜，哈特拉斯角外海
  //   一鏡到底（Tim「莫尼特號被浪打翻那段 希望一鏡到底」）：入夜、旁邊的明輪船照著；風浪在第 3 秒起來
  S.monitor = seg(24, src(['merrimack', 'monitor'], ['susquehanna'], { site: 'hatteras', tod: 21, year: 1862, month: 12, day: 30 }), [
    shot(0, 24, { who: 'monitor', a: [30, -28, 4, 0, 0, 2, 0, 3.2], b: [2, -34, 5, -2, 0, 1, 0, 3.2], fin: 0.5, fout: 0.8, log: ['monitor', 'susquehanna'], warm: 9000,
      set: function (s, T) { T.hour(21.5); T.wind(11, true); T.gain = 2.4; T.stage({ monitor: [X, 0, 180, 0.5], susquehanna: [X - 62, 10, 180, 0.5] }); },
      ev: function (s, k) { k.at(1.5, function () { s.T.wind(24, true); s.T.gain = 2.4; }); } })]);
  // 8 結尾：風浪過去
  S.end = seg(12, src(['merrimack', 'trinidad', 'tungning'], ['bluenose', 'tongiaki'], { site: 'ocean', weather: 'clear' }), [
    shot(0, 12, { a: [X + 196, -36, 6, X - 200, 26, 27, 0, 3], b: [X + 172, -28, 6, X - 200, 26, 23, 0, 3], log: ['trinidad'], fin: 0.5, fout: 1.5, warm: 7000, set: function (s, T) { T.hour(SUN0); T.wind(7, false); T.stage({ trinidad: [X, -50, 205, 2], tungning: [X - 150, 112, 205, 2], bluenose: [X - 190, -110, 205, 2.5], tongiaki: [X + 66, -96, 205, 1.5] }); },
      ev: function (s, k) { s.T.hour(SUN0 + (SUN1 - SUN0) * k.u / k.len); } })]);
  // ── 北線尾（TASK-2008）第一段：1661 年 4 月 30 日清晨，霧散後滿海船桅（Herport）。鄭船從西邊（澎湖）來，鏡頭在東邊外海朝西。
  var FLEET = ['niaochuan', 'zhanzuo', 'shao', 'yunbing', 'haicang'], MIX = [2, 3, 2, 0, 3, 2, 3, 4, 2, 1, 3, 2, 0, 2, 3, 2, 4, 3, 2, 3];
  var RED = []; for (var fi = 0; fi < (G.DAWN_N || 120); fi++) RED.push(FLEET[MIX[fi % MIX.length]]);
  function fleet(s, T) {                                                  // 全部排在鏡頭的扇形視野裡，近疏遠密；位置固定，每次錄都一樣
    var P = [], h = function (n) { var v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
    for (var n = 0; P.length < T.ids.length && n < 60000; n++) { var u = h(n), d = 105 + 1400 * Math.pow(u, 1.35), y = (h(n + 0.37) * 2 - 1) * Math.min(d * 0.62 + 20, 760), x = X - d;
      if (P.every(function (q) { return Math.abs(q[0] - x) > 80 || Math.abs(q[1] - y) > 44; })) P.push([x, y, h(n + 0.71)]); }
    P.sort(function (a, b) { return b[0] - a[0]; });
    T.ids.forEach(function (id, k) { var q = P[k]; T.put(id, q[0], q[1], 90 + (q[2] - 0.5) * 12, 1.6); });
  }
  function air(s, fog, vis, thick) { var p = s.B0.scenario.p; p.fogAt = fog; p.fogVis = vis; p.fogThick = thick; }
  S.dawn = seg(18, src(['shao'], RED, { site: 'taijiang', year: 1661, month: 4, day: 30, tod: 6, wdir: 270, weather: 'fog', flags: { blue: 'ming', red: 'ming' }, setup: async function (s) { kit(s); s.B0.hship.cut.metres = 4000; } }), [
    shot(0, 18, { a: [X + 20, 0, 5, X - 200, 0, 13, 0, 3.5], b: [X + 6, 6, 45, X - 330, 0, 4, 0, 4], warm: 9000, fin: 1.2, set: function (s, T) { T.hour(6.2); T.wind(5, false, 270); fleet(s, T); air(s, 1, 0.07, 0.035); },
      ev: function (s, k) { var u = M.clamp((k.u - 1.5) / 14, 0, 1), e = u * u * (3 - 2 * u); air(s, 1 - Math.pow(e, 3), 0.07 * Math.pow(110, e), 0.035 + 0.05 * e); } })]);
  // ── 第二段起：「史實重現」戰役實拍。船由分隊命令、劇本與 AI 開；只有背景的鄭軍主隊停在原地、不開火
  //   座標原點 ＝ 戰場中心（120.13E 23.004N）；T.red(i)、T.blue(i) ＝ 劇本名單第幾艘 ⇒ 引擎編號
  function battle(o) { return Object.assign({ kind: 'sea', battle: 'baxemboy', setup: async function (s) { s.speed(0); kit(s);
    var T = s.T, b = s.B0.encounter.current, sc = s.sc, row = function (own, i) { var r = b.rows.find(function (r) { return !r.child && !!r.own === own && r.f.scenarioIndex === i; }); return r ? r.f.id : null; };
    T.red = function (i) { return row(false, i); }; T.blue = function (i) { return row(true, i); }; T.b = b; T.back = []; T.front = [0, 1, 2, 3, 4, 5]; if (sc.ring) for (var j = sc.ring[0]; j < sc.ring[1]; j++) T.front.push(j);
    for (var i = sc.back[0]; i < sc.back[1]; i++) { var id = T.blue(i), q = s.V.state(id); T.back.push(id); s.hold(id); T.hold[id] = q.hdg; T.sp[id] = 0.5; }
    // 史料：赫克托號先開砲，鄭船一艘約兩門砲。遊戲的配砲多得多，遠遠就把桅杆打斷 ⇒ 靠近以前鄭船不開砲
    T.fire = function (list, on) { list.forEach(function (i) { s.V.ai.set(T.blue(i), { fire: on, cap: 3 }); }); };   // cap 3 ＝ 殺傷型砲長：打砲甲板那一段船殼，幾乎不打帆（native/vox/hvox_ai.inc CAPS）
    T.fire(T.front.concat([6, 7, 8]), false);
    // 1661 年的艦砲多半打實心鐵球；爆裂彈畫面好（Tim 2027-01-02）⇒ 混著：荷船全實心，鄭船每 T.mix 門一門爆裂彈
    T.mix = 3; b.rows.forEach(function (r) { for (var i = 0; i < 80; i++) s.V.gun.ammoMask(r.f.id, i, r.own && i % T.mix === 1 ? 2 : 1); });
    if (o && o.stages) { b.story.s = Object.assign({}, b.story.s, { stages: o.stages }); b.story.index = -1; b.story.since = b.seconds; } else
    // 鄭船靠到兩百公尺上下側舷對射（遠了砲彈從上面掉下來，打不進船身），再圍上去
    b.story.s.stages[0].when.near.within = 200;
    T.range = function (m) { T.front.forEach(function (i) { s.V.ai.set(T.blue(i), { range: m }); }); }; T.range(170); if (o && o.cease) T.fire(o.cease, false);
    T.hit = []; T.dug = function () { var h = T.red(0); return T.hit.reduce(function (a, x) { return a + (x.id === h ? x.n : 0); }, 0); };
    // 輪番齊射：n 艘、每 gap 秒一艘開火、打完那一輪就停（全部一起放著打，赫克托半分鐘就炸碎）；下一次從還沒輪到的接著輪
    T.q = []; T.ri = 0; T.dist = function (id) { var h = s.ship(T.red(0)).c, c = s.ship(id).c; return Math.hypot(c[0] - h[0], c[1] - h[1]); };
    T.roll = function (n, gap) { var t = b.seconds, L = T.front.slice().sort(function (a, c) { return T.dist(T.blue(a)) - T.dist(T.blue(c)); }).slice(0, 16); for (var k = 0; k < n; k++) T.q.push({ i: L[(T.ri++ * 7) % L.length], t: t + k * gap }); };
    T.tick = function () { var t = b.seconds; T.q = T.q.filter(function (x) { if (!x.on && t >= x.t) { x.on = 1; T.fire([x.i], true); } if (x.on && t > x.t + 6) { T.fire([x.i], false); return false; } return true; }); };
    T.near = function (m) { var h = s.ship(T.red(0)).c; return T.front.map(function (i) { var c = s.ship(T.blue(i)).c; return Math.hypot(c[0] - h[0], c[1] - h[1]); }).filter(function (d) { return d <= m; }).length; };
    // 砲聲紀錄：T.shots ＝ [{ id, t 戰鬥秒, f 往前, r 往右（正 ＝ 右舷） }]
    T.shots = []; var fx = s.B0.hgunfx, ev0 = fx.ev; fx.ev = function (e) { if (e.type === s.B0.EV.SHOT || e.type === s.B0.EV.HIT) { var A = s.ship(e.ship), p = e.p, R = Math.hypot(p[0], p[1], p[2]), lon = Math.atan2(p[1], p[0]) / D, lat = Math.asin(p[2] / R) / D, x = (lon - sc.lon) * 111195 * Math.cos(sc.lat * D) - A.c[0], y = (lat - sc.lat) * 111195 - A.c[1]; (e.type === s.B0.EV.SHOT ? T.shots : T.hit).push({ id: e.ship, t: b.seconds, f: x * A.f[0] + y * A.f[1], r: x * A.r[0] + y * A.r[1], n: e.n, u: R - 6371008.8, a: e.ammo, m: e.m }); } return ev0.apply(this, arguments); };
    T.say = function () { var h = s.ship(T.red(0)).c; return '戰鬥 ' + Math.round(b.seconds) + ' 秒 階段 ' + b.story.index + ' 中彈 ' + T.hit.filter(function (x) { return x.id === T.red(0); }).length + ' 挖掉 ' + T.hit.filter(function (x) { return x.id === T.red(0); }).reduce(function (a, x) { return a + x.n; }, 0) + ' 格 船員 ' + (s.V.crew.info(T.red(0)) || {}).able + ' 距離 ' + [0, 1, 2, 3, 4, 5].map(function (i) { var c = s.ship(T.blue(i)).c; return Math.round(Math.hypot(c[0] - h[0], c[1] - h[1])); }).join(' '); }; } }, o || {}); }
  S.battle = seg(10, battle(), [shot(0, 10, { a: [-600, -900, 160, -200, -400, 0, 0, 5], set: function () { } })]);
  // 第二段：赫克托號領頭西出 ⇒ 右舷齊射 ⇒ 從大鳥船後面看它 ⇒ 六艘圍上（劇本在四艘貼到 65 m 時才引爆，這裡拍到那之前）
  /** 從 a 往 b 看：眼睛在 a 後方 back、右側 side、高 up；看 b 前後 over 處、高 z。方向慢慢轉 */
  function line(s, a, b, back, side, up, over, z, first) { var d = [b[0] - a[0], b[1] - a[1]], n = Math.hypot(d[0], d[1]) || 1, u = [d[0] / n, d[1] / n]; s.u = first || !s.u ? u : [L(s.u[0], u[0], 0.03), L(s.u[1], u[1], 0.03)]; n = Math.hypot(s.u[0], s.u[1]); u = [s.u[0] / n, s.u[1] / n];
    return [[a[0] - u[0] * back + u[1] * side, a[1] - u[1] * back - u[0] * side, up], [b[0] + u[0] * over, b[1] + u[1] * over, z]]; }
  function mid(s) { var q = [0, 1, 2, 3, 4, 5].map(function (i) { return s.ship(s.T.blue(i)).c; }); return [0, 1].map(function (k) { return q.reduce(function (a, c) { return a + c[k]; }, 0) / 6; }); }
  /** 空中的砲彈：地面座標（東、北、高）、彈重、種類；速度自己從前後兩次的位置算（track） */
  function balls(s) {
    var B = s.V.gun.balls(), D = Math.PI / 180, out = [];
    for (var k = 0; k + 7 < B.length; k += 8) { var R = Math.hypot(B[k], B[k + 1], B[k + 2]); out.push({ p: [(Math.atan2(B[k + 1], B[k]) / D - s.sc.lon) * 111195 * Math.cos(s.sc.lat * D), (Math.asin(B[k + 2] / R) / D - s.sc.lat) * 111195, R - 6371008.8], m: B[k + 3], k: B[k + 4] }); }
    return out;
  }
  /** 鄭船附近、往 h 飛的砲彈加上速度：跟上一次的位置配對（方向要朝 h ⇒ 同一輪齊射的鄰彈不會配錯） */
  function track(s, h) {
    var t = s.V.gun.info().t, L = balls(s), P = s.pb, H = s.ship(h).c; if (P && t - P.t < 0.0005) return [];
    s.pb = { t: t, L: L }; if (!P || t - P.t > 0.35) return [];
    return L.filter(function (b) { var g = t - P.t, x = H[0] - b.p[0], y = H[1] - b.p[1], D = Math.hypot(x, y), best = null, bd = 1e9;
      P.L.forEach(function (q) { var a = b.p[0] - q.p[0], c = b.p[1] - q.p[1], d = Math.hypot(a, c); if (Math.abs(q.m - b.m) > 0.01 || d < 110 * g || d > 200 * g || (a * x + c * y) < 0.94 * d * D) return; if (d < bd) { bd = d; best = q; } });
      if (!best) return false; b.v = [0, 1, 2].map(function (i) { return (b.p[i] - best.p[i]) / g; }); return true; });
  }
  /** 這一發會不會打中 h 的船身：照拋物線走到船的中線面旁 5 m ⇒ 前後在 ±15 m、高 1–7 m；回 [幾秒後, 落點] */
  function willHit(s, b, h, wide, near) {
    var H = s.ship(h), dx = b.p[0] - H.c[0], dy = b.p[1] - H.c[1], r = dx * H.r[0] + dy * H.r[1], vr = b.v[0] * H.r[0] + b.v[1] * H.r[1], t = (Math.sign(r) * 5 - r) / vr; if (!(near ? t > 0.3 && t < 0.75 : t > 0.9 && t < 1.8)) return null;
    var P = [b.p[0] + b.v[0] * t, b.p[1] + b.v[1] * t, b.p[2] + b.v[2] * t - 4.9 * t * t], f = (P[0] - H.c[0]) * H.f[0] + (P[1] - H.c[1]) * H.f[1]; f -= (H.q.u || 0) * t; return b.k === 1 && r < 0 && (near ? Math.abs(f) < 15 && P[2] > -0.5 && P[2] < 6 : f > -5 && f < 8 && P[2] > 0.9 && P[2] < 3.4) ? [t, P] : null;
  }
  /** 畫面上的砲彈：追的那一顆畫在補出來的位置 */
  function follow(s) {
    if (s.fw) return; s.fw = 1; var fx = s.B0.hgunfx, b0 = fx.balls, D = Math.PI / 180;
    fx.balls = function (B) {
      if (B && s.ball && s.hitAt == null && s.pf && s.ck != null) { var A = balls(s), bi = -1, bd = 12; A.forEach(function (x, i) { var d = Math.hypot(x.p[0] - s.ball.p[0], x.p[1] - s.ball.p[1], x.p[2] - s.ball.p[2]); if (Math.abs(x.m - s.ball.m) < 0.01 && d < bd) { bd = d; bi = i; } });
        if (bi >= 0 && bi * 8 < B.length) { var la = (s.sc.lat + s.pf[1] / 111195) * D, lo = (s.sc.lon + s.pf[0] / (111195 * Math.cos(s.sc.lat * D))) * D, R = 6371008.8 + s.pf[2]; B[bi * 8] = R * Math.cos(la) * Math.cos(lo); B[bi * 8 + 1] = R * Math.cos(la) * Math.sin(lo); B[bi * 8 + 2] = R * Math.sin(la); } }
      return b0.call(fx, B); };
  }
  /** 追砲彈：等鄭船最大的砲打出一發會中的 ⇒ 時間停住；開鏡後跟著它飛，命中後留在破洞前面 */
  function chase(t0, t1, inside) {
    return shot(t0, t1, { log: ['hector'], warm: 300, max: 240, set: function (s, T) { follow(s); s.ball = s.ck = s.pb = s.hitAt = null; s.vol = false; s.big = 7.2 * (+(G.location.search.match(/shotk=([\d.]+)/) || [0, 1.5])[1]); T.hour(10); { T.b.rows.forEach(function (r) { if (r.own) for (var i = 0; i < 80; i++) s.V.gun.ammoMask(r.f.id, i, 2); }); s.q0 = T.b.seconds; s.vol = false; } E.log('最大砲 ' + s.big.toFixed(2)); T.q = []; T.all = function () { var H = s.ship(T.red(0)); return T.front.filter(function (i) { var c = s.ship(T.blue(i)).c, x = c[0] - H.c[0], y = c[1] - H.c[1], q = x * H.r[0] + y * H.r[1]; return q < 0 && Math.hypot(x, y) < (inside ? 750 : 520); }); }; },
      until: function (s, T) {
        // 艙內：先停火 14 秒讓左舷的砲都裝好（全換爆裂彈），再同一瞬間一起打；挑好彈之後等它快到了才開鏡
        { var tb = T.b.seconds - s.q0; if (tb > 14 && !s.vol) { s.vol = true; var L = T.all(); T.fire(L, true); E.log('齊射 ' + L.length + ' 艘'); } if (s.vol && tb > 40) { s.vol = false; s.q0 = T.b.seconds - 2; T.fire(T.front, false); }
          }
        if (!s.vol) return false;                                          // 只認齊射的彈（開場零星的不算）
        var h = T.red(0), F = T.front.map(function (i) { return s.ship(T.blue(i)).c; }), L0 = track(s, h).filter(function (b) { return inside || F.some(function (c) { return Math.hypot(c[0] - b.p[0], c[1] - b.p[1]) < 110; }); });
        var w = L0.map(function (b) { return [b, willHit(s, b, h, !inside, inside)]; }).filter(function (q) { return q[1] && q[0].m >= s.big * (inside ? 0.3 : 0.5); }).sort(function (a, b) { return a[1][0] - b[1][0]; })[0];
        if (!w) return false; T.q.forEach(function (x) { if (!x.on) x.t = 1e9; }); T.q = T.q.filter(function (x) { return x.on; }); s.ball = w[0]; s.aim = w[1][1]; s.tof = w[1][0]; s.hitAt = null; s.lastT = s.g0 = s.pb.t; (function () { var H = s.ship(h), x = s.aim[0] - H.c[0], y = s.aim[1] - H.c[1]; s.al = [x * H.f[0] + y * H.f[1] - (H.q.u || 0) * s.tof, x * H.r[0] + y * H.r[1], s.aim[2]]; })(); s.speed(0); E.log((inside ? '艙內等彈' : '追砲彈') + ' 重 ' + w[0].m.toFixed(1) + ' kg 種類 ' + w[0].k + ' 速度 ' + Math.hypot(w[0].v[0], w[0].v[1], w[0].v[2]).toFixed(0) + ' 幾秒後到 ' + w[1][0].toFixed(2)); return true; },
      ev: function (s) { s.speed(1); },                                   // 正常速度（Tim 2027-01-02「希望不要慢動作(破綻有點大)」）；要放慢 ⇒ 這裡設 E.slow
      cam: function (s, p, first) {
        var b = s.ball, h0, t = s.V.gun.info().t, n = null, d = 1e9; if (!b) return [s.pt(s.T.red(0), 0, 40, 8), s.ship(s.T.red(0)).c.slice(0, 2).concat(4)];
        // 引擎一步一步走（慢動作時好幾格影片才一步）⇒ 兩步中間照速度補；補出來的位置鏡頭跟畫面共用（follow）
        var now = E.vt || 0, h = s.T.red(0); if (first || s.ck == null) { s.ck = now; s.tg = t; s.off = [0, 0, 0]; s.pf = b.p.slice(); }
        s.tg = Math.min(s.tg + Math.max(0, now - s.ck), t + 0.05); var dc = Math.exp(-Math.max(0, now - s.ck) * 5); s.ck = now; s.off = s.off.map(function (x) { return x * dc; });
        if (s.hitAt == null) {
          var g = t - s.lastT;
          if (g > 0.0005) { var q = [0, 1, 2].map(function (i) { return b.p[i] + b.v[i] * g; }); balls(s).forEach(function (x) { var e = Math.hypot(x.p[0] - q[0], x.p[1] - q[1], x.p[2] - q[2]); if (Math.abs(x.m - b.m) < 0.01 && e < d) { d = e; n = x; } });
            if (n && d < 3 + 70 * g) { var was = [0, 1, 2].map(function (i) { return b.p[i] + b.v[i] * (Math.max(s.tg, t) - s.lastT) + s.off[i]; }); n.v = [0, 1, 2].map(function (i) { return (n.p[i] - b.p[i]) / g; }); s.ball = b = n; s.lastT = t; s.tg = Math.max(s.tg, t); var ta = s.tg - t; s.off = [0, 1, 2].map(function (i) { return was[i] - (b.p[i] + b.v[i] * ta); }); }
            else { var H = s.ship(h), sb = Math.sign((b.p[0] - H.c[0]) * H.r[0] + (b.p[1] - H.c[1]) * H.r[1]) || 1, hx = s.T.hit.filter(function (x) { return x.id === h && x.r * sb > 0 && Math.abs(x.m - b.m) < 0.01; }).pop(), rl = function (p) { var x = p[0] - H.c[0], y = p[1] - H.c[1]; return [x * H.f[0] + y * H.f[1], x * H.r[0] + y * H.r[1], p[2]]; }; s.hp = hx && s.T.b.seconds - hx.t < 0.5 ? [hx.f, hx.r, hx.u] : rl(s.pf); s.hitAt = s.ku || 0; s.e0 = s.eNow; E.log('跟丟時 g ' + g.toFixed(3) + ' 最近 ' + d.toFixed(1) + ' 命中 ' + JSON.stringify(s.hp.map(Math.round)) + ' 挖 ' + (hx && hx.n) + ' 第 ' + s.hitAt.toFixed(1) + ' 秒'); } }
          var tt = s.tg - s.lastT; s.pf = [0, 1, 2].map(function (i) { return b.p[i] + b.v[i] * tt + s.off[i]; });
        }
        var V = Math.hypot(b.v[0], b.v[1]), f = [b.v[0] / V, b.v[1] / V], e, a;
        if (s.hitAt == null) { var c = s.pf; s.w.__near = 0.5; e = [c[0] - f[0] * 7.5 - f[1] * 1.3, c[1] - f[1] * 7.5 + f[0] * 1.3, c[2] + 1.1]; a = [c[0] + f[0] * 20, c[1] + f[1] * 20, c[2] - 0.6]; }
        else { var j = s.T.red(0), sd = Math.sign(s.hp[1]) || 1, u = M.ease(Math.min(1, ((s.ku || 0) - s.hitAt) / 1.4)), g1 = s.pt(j, s.hp[0] + 6, sd * 15, 0), e1 = [g1[0], g1[1], s.hp[2] + 2.2]; a = s.pt(j, s.hp[0], s.hp[1], 0); a = [a[0], a[1], s.hp[2]]; var ua = M.ease(Math.min(1, ((s.ku || 0) - s.hitAt) / 0.5)); a = [0, 1, 2].map(function (i) { return s.a0[i] + (a[i] - s.a0[i]) * ua; }); e = [0, 1, 2].map(function (i) { return s.e0[i] + (e1[i] - s.e0[i]) * u; }); }
        // 命中前 0.25 秒切進砲甲板：站在另一舷、斜前方，看著要被打穿的那一片船板
        if (!s.in && inside) { s.in = true; s.w.__near = 0.25; s.T.gain = 1.35; s.ki = s.ku || 0; }
        if (s.in) { s.w.__near = 0.25; var sdA = Math.sign(s.al[1]) || 1, sf = s.al[0] > 0 ? -1 : 1, sh = Math.min(0.16, s.T.hit.slice(-60).reduce(function (q, x) { var g = s.T.b.seconds - x.t; return q + (x.id === h && g >= 0 && g < 2 ? Math.exp(-g * 4) * 0.05 : 0); }, 0)), w = (s.ku || 0) * 47;   // sh：命中那一下的震
          e = s.pt(h, 1.2 + Math.sin(w) * sh, 0.8, 2.4 + Math.sin(w * 1.37) * sh); a = s.pt(h, 1.2, -4, 2 + Math.cos(w * 1.1) * sh); }
        s.eNow = e; if (s.hitAt == null) s.a0 = a; return [e, a]; } });
  }
  /** 跟著船看它被打的那一舷：o ＝ 眼 [前, 外, 高]、看 [前, 高]；哪一舷看被挖掉的船板哪邊多（還沒中彈 ⇒ 鄭船那邊），一鏡裡不換 */
  function struck(s, e, a, first) { var h = s.T.red(0), H = s.ship(h); if (first || !s.side) { var c = s.ship(s.T.blue(0)).c, k = s.T.hit.reduce(function (a, x) { return a + (x.id === h ? (x.r > 0 ? x.n : -x.n) : 0); }, 0) || (c[0] - H.c[0]) * H.r[0] + (c[1] - H.c[1]) * H.r[1]; s.side = k > 0 ? 1 : -1; } return [s.pt(h, e[0], e[1] * s.side, e[2]), s.pt(h, a[0], 0, a[1])]; }
  function hitN(s, sec) { var h = s.T.red(0), t = s.T.b.seconds; return s.T.hit.filter(function (x) { return x.id === h && t - x.t < sec; }).length; }
  // 挨打的鏡頭：停火 wait 秒讓左舷的鄭船全裝爆裂彈，同一瞬間齊射，第一顆重砲彈快打到（0.3–0.75 秒）才開鏡；之後照打。a → b：眼前、右、高，看的前、右、高
  function volley(t0, t1, wait, a, b, o) {
    o = o || {}; return shot(t0, t1, { log: ['hector'], warm: 300, max: 200, fin: o.fin, set: function (s, T) { T.hour(10); s.in = !!o.near; s.w.__near = o.near || null; T.q = []; T.fire(T.front, false); T.b.rows.forEach(function (r) { if (r.own) for (var i = 0; i < 80; i++) s.V.gun.ammoMask(r.f.id, i, 2); }); s.q0 = T.b.seconds; s.vol = 0; s.pb = null; },
      until: function (s, T) { var h = T.red(0), H = s.ship(h), tb = T.b.seconds - s.q0, L0 = track(s, h); if (!s.vol && tb > wait) { var F = T.front.filter(function (i) { var c = s.ship(T.blue(i)).c, x = c[0] - H.c[0], y = c[1] - H.c[1]; return x * H.r[0] + y * H.r[1] < 0 && Math.hypot(x, y) < 560; }); s.vol = tb; T.fire(F, true); E.log('齊射 ' + F.length + ' 艘'); }
        return !!s.vol && (tb > s.vol + 25 || L0.some(function (x) { return x.m >= 5 && willHit(s, x, h, true, true); })); },
      cam: function (s, p) { var h = s.T.red(0), v = a.map(function (x, i) { return x + (b[i] - x) * p; }), t = s.T.b.seconds, sh = Math.min(0.14, s.T.hit.slice(-60).reduce(function (q, x) { var g = t - x.t; return q + (x.id === h && g >= 0 && g < 2 ? Math.exp(-g * 4) * 0.045 : 0); }, 0)), w = (s.ku || 0) * 47;   // sh：中彈的震
        return [s.pt(h, v[0] + Math.sin(w) * sh, v[1], v[2] + Math.sin(w * 1.37) * sh), s.pt(h, v[3], v[4], v[5] + Math.cos(w * 1.1) * sh)]; } });
  }
  S.attack = seg(52.5, battle(), [
    // 開頭三鏡（Tim 2027-01-02「主要是少了炮的命中跟碎片飛散」）：都等齊射的爆裂彈快打到才開鏡
    volley(0, 6, 13, [14, -15, 4.6, -1, -3, 4], [8, -11.5, 4.4, -2, -3, 3.8], { fin: 0.3, near: 0.5 }),
    volley(6, 11, 7, [-1, 3.6, 6, 0.5, -4, 4.9], [-0.6, 2.8, 5.8, 1, -4, 4.8], { near: 0.3 }),
    volley(11, 16, 7, [-19, -14.5, 5.6, 0, -3, 4], [-13, -11.5, 5, 2, -3, 3.8], { near: 0.5 }),
    shot(16, 22, { log: ['niaochuan'], warm: 1000, max: 150, until: function (s, T) { var t = T.b.seconds; var hc = s.ship(T.red(0)).c, ds = function (id) { var c = s.ship(id).c; return Math.hypot(c[0] - hc[0], c[1] - hc[1]); }; s.gun = T.front.map(function (i) { return T.blue(i); }).sort(function (a, b) { return ds(a) - ds(b); }).find(function (id) { return T.shots.filter(function (x) { return x.id === id && t - x.t < 9; }).length >= 3; }); return !!s.gun; }, set: function (s, T) { T.roll(10, 0.8); s.side = 0; s.js = 0; },
      cam: function (s, p, first) { var j = s.gun || s.T.blue(0), a = s.ship(j), H = s.ship(s.T.red(0)).c, x = H[0] - a.c[0], y = H[1] - a.c[1]; if (first || !s.js || s.jg !== j) s.jg = j, s.js = x * a.r[0] + y * a.r[1] > 0 ? 1 : -1; return [s.pt(j, L(-20, -10, p), -30 * s.js, 15), [a.c[0] + x * 0.3, a.c[1] + y * 0.3, 5]]; } }),
    chase(22, 24.3),
    chase(24.3, 28.5, true),
    shot(28.5, 37.5, { log: ['hector'], warm: 1000, max: 120, until: function (s, T) { return hitN(s, 4) >= 4 && T.dug() > 5000; }, set: function (s, T) { s.side = 0; T.roll(16, 0.7); }, cam: function (s, p, first) { return struck(s, [L(26, 12, p), L(34, 27, p), 6], [L(2, 0, p), 5], first); } }),
    shot(37.5, 43.5, { log: ['hector'], warm: 2000, max: 200, until: function (s, T) { return T.near(260) >= 3; }, set: function (s, T) { s.gun = T.front.map(function (i) { return T.blue(i); }).sort(function (a, c) { return T.dist(a) - T.dist(c); })[0]; T.roll(8, 0.8); }, cam: function (s, p, first) { return line(s, s.ship(s.gun).c, s.ship(s.T.red(0)).c, L(54, 50, p), -15, L(13, 12, p), 0, 10, first); } }),
    shot(43.5, 52.5, { log: ['hector'], fout: 0.5, warm: 1000, max: 160, until: function (s, T) { return T.near(300) >= 4; }, set: function (s, T) { T.roll(12, 0.8); }, cam: function (s, p) { var h = s.T.red(0), a = L(2.5, 3.5, p), R = L(165, 125, p), c = s.ship(h).c; return [s.pt(h, Math.cos(a) * R, Math.sin(a) * R, L(62, 44, p)), [c[0], c[1], L(8, 10, p)]]; } })]);
  S.dbg = { balls: balls, track: track, willHit: willHit };
  // ── 第三段：鄭船貼上格拉弗蘭號船尾跳幫，被打退
  // 站在格拉弗蘭甲板上的鏡頭：a → b（前、右、高；看的前、右、高）
  function deck(t0, t1, a, b, until) {
    return shot(t0, t1, { log: ['graveland'], warm: 300, max: 200, until: until, set: function (s, T) { T.hour(10.5); s.in = true; s.w.__near = 0.5; },
      cam: function (s, p) { var h = s.T.red(1), v = a.map(function (x, i) { return x + (b[i] - x) * p; }); return [s.pt(h, v[0], v[1], v[2]), s.pt(h, v[3], v[4], v[5])]; } });
  }
  S.board = seg(42, battle({ battle: 'baxemboy_board', cease: [3, 4, 5, 6, 7], stages: [
    { id: 'board', zh: '貼船跳幫', en: 'Boarders', when: { after: 1 }, acts: [{ do: 'order', side: 'red', squad: 1, mode: 'leave', heading: 262, kn: 2 }, { do: 'press', who: 'blue 3,4,5,6,7', target: 'red 1', at: 'stern', board: true, hold: 600 }] },
    { id: 'back', zh: '打退', en: 'Beaten off', when: { after: 92 }, acts: [{ do: 'release', who: 'blue 3,4,5,6,7' }, { do: 'order', side: 'red', squad: 1, mode: 'leave', heading: 250, kn: 7 }] },
    { id: 'end', zh: '', en: '', when: { after: 1e9 }, acts: [] }] }), [
    // 一：三艘鄭船從船尾追上來
    shot(0, 8, { who: 'graveland', a: [34, 62, 12, -18, 4, 7, 0, 3], b: [18, 58, 10, -16, 4, 7, 0, 3], warm: 4000, max: 200, until: function (s, T) { return T.b.seconds > 36; }, set: function (s, T) { T.hour(10.5); } }),
    // 二：貼上右舷
    deck(8, 15, [16, -4, 12, -12, 5, 6], [12, -2, 11, -12, 5, 6], function (s, T) { var c = s.ship(T.red(1)).c, q = s.ship(T.blue(3)).c; return Math.hypot(c[0] - q[0], c[1] - q[1]) < 27 || !!s.V.board.state(T.blue(3)); }),
    // 三：後甲板混戰
    deck(15, 24, [7, 1, 8.8, -12, 2, 7], [3, 1.4, 8.2, -12, 2, 6.8], function (s, T) { var z = s.V.board.state(T.blue(3)); return !!z && z.ph >= 2 && z.t > 11; }),
    // 四：從鄭船那一側的甲板看過去
    deck(24, 33, [3, 0, 6.2, -8, 6, 6], [0, 0.5, 6.4, -8, 6, 6], function (s, T) { return T.b.seconds > 78; }),
    // 五：被打退，鬆鉤散開
    shot(33, 42, { who: 'graveland', a: [44, -44, 10, -20, 0, 5, 0, 3], b: [36, -56, 14, -30, 0, 5, 0, 3], warm: 1000, max: 260, until: function (s, T) { var c = s.ship(T.red(1)).c, d = [3, 4, 6].map(function (i) { var q = s.ship(T.blue(i)).c; return Math.hypot(c[0] - q[0], c[1] - q[1]); }); if (T.b.seconds - (s.dl || 0) > 10) { s.dl = T.b.seconds; E.log('脫離 ' + d.map(Math.round).join(' ') + ' 戰鬥 ' + Math.round(s.dl)); } return T.b.seconds > 110 && Math.min.apply(null, d) > 42; }, set: function (s, T) { T.hour(10.5); } })]);
  G.PromoScenes = S;
})(this);

// 縱火船／接舷戰宣傳片：一段一個故事板，各自錄成檔，最後 cut.py 剪接。
(function (G) {
  'use strict';
  var E = G.Trailer, M = E.M, S = {}, L = M.lerp;
  /** 一鏡：cam(s, u, 長度) 每格擺鏡頭；換鏡頭時先停住模擬、照新角度暖 warm 毫秒；pre 先跑準備 */
  function shot(src, t0, t1, cam, o) {
    o = o || {};
    return { src: src, t0: t0, t1: t1, fin: o.fin || 0, fout: o.fout || 0, vol: o.vol,
      prep: async function (s) { await s.ready(); if (o.pre) await o.pre(s); s.speed(0); cam(s, 0, t1 - t0); await s.wait(o.warm || 900); s.speed(o.speed == null ? 1 : o.speed); },
      run: function (s, k) { cam(s, k.u, k.len); if (o.ev) o.ev(s, k); var q = Math.floor(k.u); if (q !== s.sec) { s.sec = q; E.log(k.t.toFixed(1) + ' ' + s.info()); } } };
  }
  /** 船上座標的鏡頭：從 a 到 b 慢慢移（[眼 前,右,高, 看 前,右,高]） */
  function on(who, a, b) { return function (s, u, len) { var p = M.ease(u / len), q = a.map(function (x, i) { return L(x, (b || a)[i], b ? p : 0); }), id = s[who]; s.look(s.pt(id, q[0], q[1], q[2]), s.pt(id, q[3], q[4], q[5])); }; }
  function side(d, rel) { return async function (s) { s.hold(s.foe); s.put(s.foe, s.me, 90, d, rel || 0); s.look(s.pt(s.me, 45, -50, 16), s.pt(s.me, 0, 8, 8)); await s.wait(5000); }; }
  function light(s) { var B = s.B0, at = B.hcrew.pyreAt(B.hship.header(B.hgun.shipType())), ok = s.V.board.ignite(0, at); B.encounter.scuttle && B.encounter.scuttle(s.V, 0); E.log('ignite ' + ok); }
  function boom(s) { for (var i = 0; i < 12; i++) s.V.crew.ignite(0, i); }
  var FIRE = { kind: 'sea', blue: ['blockyard_alecto'], red: ['blockyard_zeven'], site: 'gibraltar', tod: 18.7, dist: 200, wdir: 200 };
  var DAY = { kind: 'sea', blue: ['blockyard_sovereign'], red: ['blockyard_zeven'], site: 'penghu', tod: 7.2, dist: 200, wdir: 200 };
  function src(o, setup) { return Object.assign({}, o, { setup: setup }); }
  function lashed(s) { return s.until(function () { var b = s.V.board.state(0); return b && b.ph >= 2; }, 60000, '貼住'); }
  function burnTo(s, n) { return s.until(function () { return (s.V.fire.stat(s.foe) || {}).burning > n; }, 120000, '延燒'); }
  var cap = function (t0, t1, zh, o) { return Object.assign({ kind: 'cap', t0: t0, t1: t1, fi: 0.25, fo: 0.3, zh: zh, size: 60, y: 940 }, o || {}); }, vig = function (d) { return { kind: 'vignette', t0: 0, t1: d, a: 0.4 }; };


  function go(s) { s.B0.hgun.autoFire(true); }
  // 開火是一瞬間：先關著砲長暖鏡頭，開錄後才放他打
  var EVE = { kind: 'sea', site: 'gibraltar', tod: 18.7, dist: 200, wdir: 200 }, DAWN = { kind: 'sea', site: 'penghu', tod: 7.2, dist: 200, wdir: 200 };
  function pair(base, me, foe, d, rel, brg) { return src(Object.assign({}, base, { blue: [].concat(me), red: [foe] }), async function (s) { s.hold(s.foe); s.hold(0, { fire: false }); s.put(s.foe, s.me, brg == null ? 90 : brg, d, rel || 0); s.look(s.pt(s.me, 45, -50, 16), s.pt(s.me, 0, 8, 8)); await s.wait(5000); }); }
  // A 火筒：縱火船近距離噴火，看它燒起來
  S.flame = { dur: 11, sources: { a: pair(EVE, 'blockyard_alecto', 'blockyard_zeven', 22) }, music: [], shots: [
    shot('a', 0, 5.5, on('me', [38, -30, 13, 2, 8, 5], [32, -32, 12, 2, 8, 5]), { fin: 0.3, ev: function (s, k) { k.at(0.2, function () { go(s); }); } }),
    shot('a', 5.5, 11, on('foe', [31, -17, 8, 4, -5, 5], [26, -15, 7, 2, -5, 5]), { pre: async function (s) { await s.wait(16000); } })], texts: [vig(11)] };
  // B 片名：三叉戟號
  S.title = { dur: 5.5, sources: { a: src(Object.assign({}, DAWN, { blue: ['blockyard_tridente'], red: ['blockyard_vigilant'] }), async function (s) { s.hold(s.foe); s.hold(0, { fire: false }); s.put(s.foe, s.me, 200, 400, 0); s.B0.hsail.rig().setSail(3); s.look(s.pt(s.me, 110, -45, 14), s.pt(s.me, 0, 22, 16)); await s.wait(9000); }) }, music: [], shots: [
    shot('a', 0, 5.5, on('me', [112, -46, 10, 0, 18, 24], [100, -62, 14, 0, 18, 24]), { fin: 0.4 })], texts: [vig(5.5)] };
  // C 希臘火
  S.siphon = { dur: 8, sources: { a: pair(DAWN, 'blockyard_dromon', 'blockyard_galleon', 38, 95, 8) }, music: [], shots: [
    shot('a', 0, 8, on('me', [30, -34, 11, 28, 2, 5], [40, -30, 9, 34, 2, 5]), { ev: function (s, k) { k.at(0.4, function () { go(s); }); } })], texts: [vig(8)] };
  // D 臼砲船
  S.mortar = { dur: 9, sources: { a: pair(EVE, 'blockyard_beelzebub', 'blockyard_vigilant', 300) }, music: [], shots: [
    shot('a', 0, 4.5, on('me', [12, -15, 12, 1, 1, 7], [9, -17, 11, 1, 3, 8.5]), { ev: function (s, k) { k.at(0.3, function () { go(s); }); } }),
    shot('a', 4.5, 9, on('foe', [40, -46, 18, 0, 0, 11], [32, -42, 15, 0, 0, 9]), { pre: async function (s) { await s.wait(2600); } })], texts: [vig(9)] };
  // E 三叉戟砲：先側面齊射，再看敵艦
  S.trident = { dur: 9, sources: { a: pair(DAWN, 'blockyard_tridente', 'blockyard_vigilant', 90) }, music: [], shots: [
    shot('a', 0, 5, on('me', [26, 58, 8, 4, 0, 9], [10, 62, 9, 0, 0, 9]), { ev: function (s, k) { k.at(0.5, function () { go(s); }); } }),
    shot('a', 5, 9, on('foe', [30, -46, 14, 0, 0, 9], [20, -44, 13, 0, 0, 9]))], texts: [vig(9)] };
  // F 松島號速射砲
  S.quick = { dur: 8, sources: { a: pair(DAWN, 'blockyard_matsushima', 'blockyard_vigilant', 110) }, music: [], shots: [
    shot('a', 0, 5, on('me', [50, 34, 9, 4, 2, 6], [38, 38, 9, 0, 2, 6]), { pre: async function (s) { go(s); await s.wait(1800); } }),
    shot('a', 5, 8, on('foe', [40, -56, 16, 0, 0, 10], [32, -52, 15, 0, 0, 10]))], texts: [vig(8)] };
  // G 大艇：點火、跳海、上艇、划到友艦
  /** 一艘艇現在在哪裡（場地的東、北，公尺）：艇底中心的格座標 ⇒ 遊戲畫船的那個座標框。boatsOf 要用縱火船自己的（點火後「我的船」會換成友艦）。 */
  function boatAt(s, b) { var q = s.bb[b.k], c = [(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, q[2]], m = b.M, g = [0, 1, 2].map(function (a) { return m[a] * c[0] + m[4 + a] * c[1] + m[8 + a] * c[2] + m[12 + a]; }), P = s.V.gun.frame(s.me, g).p, d = 180 / Math.PI, lon = Math.atan2(P[1], P[0]) * d, lat = Math.asin(P[2] / Math.hypot(P[0], P[1], P[2])) * d, k = s.ll([1, 1]), z = s.ll([0, 0]); return [(lon - z[0]) / (k[0] - z[0]), (lat - z[1]) / (k[1] - z[1])]; }
  function big(s) { if (s.lock != null) return s.V.crew.boats(s.me).filter(function (b) { return b.k === s.lock; })[0]; var L = s.V.crew.boats(s.me).filter(function (b) { return b.cap > 20 && b.st >= 2 && b.st < 6 && b.n > 8; }); if (s.bk == null || !L.some(function (b) { return b.k === s.bk; })) { L.sort(function (a, b) { return b.n - a.n; }); s.bk = L[0] && L[0].k; } return L.filter(function (b) { return b.k === s.bk; })[0]; }
  /** 跟著坐滿的大艇：世界座標、慢慢追（浪把艇推來推去，鏡頭不跟著抖）。 */
  function chase(o0, o1) { return function (s, u, len) { var b = big(s); if (b) { var w = boatAt(s, b); s.bw = s.bw && u > 0.02 ? [L(s.bw[0], w[0], 0.12), L(s.bw[1], w[1], 0.12)] : [w[0], w[1]]; } var e = M.ease(u / len), o = o0.map(function (x, i) { return L(x, o1[i], e); }), a = s.ship(s.me), c = s.bw || a.c, P = function (f, r, z) { return [c[0] + a.f[0] * f + a.r[0] * r, c[1] + a.f[1] * f + a.r[1] * r, z]; }; s.look(P(o[0], o[1], o[2]), P(o[4] || 0, o[5] || 0, o[3])); }; }
  S.boats = { dur: 27, sources: { a: src(Object.assign({}, DAWN, { blue: ['blockyard_alecto', 'blockyard_constitution1812'], red: ['blockyard_zeven'] }), async function (s) { s.bb = {}; s.B0.hcrew.boatsOf(s.B0.hship.header(s.B0.hgun.shipType())).forEach(function (o) { s.bb[o.k] = o.bb; }); s.fr = s.B0.hbattle.foes().filter(function (f) { return f.fac === 'player'; })[0].id; s.hold(s.foe); s.hold(s.fr); s.hold(0, { fire: false }); s.put(s.foe, s.me, 90, 24, 0); s.lock = null; s.put(s.fr, s.me, 270, 78, 8); s.look(s.pt(s.me, -34, -34, 14), s.pt(s.me, -6, 0, 6)); await s.wait(5000); }) }, music: [], shots: [
    shot('a', 0, 5.5, on('me', [-30, -20, 9, -9, -4, 5], [-20, -19, 7, -11, -5, 5]), { fin: 0.3, pre: async function (s) { s.B0.hboard.grapple(); await lashed(s); } }),
    shot('a', 5.5, 8.5, on('me', [16, -26, 15, -3, 0, 6], [13, -27, 14, -3, 0, 6]), { ev: function (s, k) { k.at(0.2, function () { light(s); }); } }),
    shot('a', 8.5, 15, on('me', [21, -13, 4.2, 5, -5.5, 3.0], [15, -14, 3.6, 1, -5.5, 2.6])),
    shot('a', 15, 21, chase([12, -17, 5, 1, 3, -5], [15, -13, 4.2, 1, 3, -5]), { pre: async function (s) { s.speed(1); await s.until(function () { var b = big(s), a = s.ship(s.me); if (!b || b.st !== 3 || b.n < 25) return false; var w = boatAt(s, b); return (w[0] - a.c[0]) * a.r[0] + (w[1] - a.c[1]) * a.r[1] < -13; }, 90000, '大艇繞出來'); s.bw = null; } }),
    shot('a', 21, 27, chase([-12, 11, 7, 2.5], [-9, 12, 6, 3]), { pre: async function (s) { s.speed(1); await s.until(function () { var b = s.V.crew.boats(s.me).filter(function (b) { return b.st === 4 && b.n > 3; }).sort(function (a, b) { return b.n - a.n; })[0]; if (b) s.lock = b.k; return b; }, 150000, '靠上友艦'); await s.wait(1200); s.bw = null; }, ev: function (s, k) { k.at(5.8, function () { var i = s.V.crew.info(s.me); E.log('救起 ' + i.savedOut + ' 還在水裡 ' + i.swimming + ' 艇上 ' + i.inBoats); }); } })], texts: [vig(27)] };
  G.PromoTest = { boatAt: boatAt, big: big, chase: chase };
  // H 結尾
  S.end = { dur: 6, sources: { a: pair(EVE, 'blockyard_alecto', 'blockyard_zeven', 22) }, music: [], shots: [
    shot('a', 0, 6, on('foe', [-40, -52, 14, 4, -4, 12], [-34, -60, 17, 4, -4, 14]), { fout: 0.8, pre: async function (s) { go(s); await burnTo(s, 3500); } })], texts: [vig(6)] };
  G.PromoScenes = S;
})(this);

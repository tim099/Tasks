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

  // A 開場：殉爆
  S.boom = { dur: 6.5, sources: { a: src(FIRE, side(24)) }, music: [], shots: [
    shot('a', 0, 6.5, on('me', [42, -40, 12, 0, 6, 9], [38, -47, 16, 0, 7, 11]), { fout: 0.5,
      pre: async function (s) { s.B0.hboard.grapple(); await lashed(s); light(s); await burnTo(s, 1800); },
      ev: function (s, k) { k.at(1.4, function () { boom(s); }); var u = k.u; s.speed(u < 1.9 ? 1 : u < 4.6 ? 0.4 : 1); } })],
    texts: [vig(6.5), cap(0.15, 1.75, '这艘船，生来就是要炸掉的。', { size: 68 })] };

  // B 片名：清晨，兩艦對開
  S.title = { dur: 5.5, sources: { a: src(DAY, async function (s) { s.hold(s.foe); s.put(s.foe, s.me, 62, 95, -6, 3); s.V.order(s.foe, 4, 0); s.B0.hsail.rig().setSail(3); s.look(s.pt(s.me, 110, -45, 14), s.pt(s.me, 0, 22, 16)); await s.wait(9000); }) }, music: [], shots: [
    shot('a', 0, 5.5, on('me', [132, -40, 9, 0, 32, 25], [120, -60, 13, 0, 30, 24]), { fin: 0.5 })],
    texts: [vig(5.5), { kind: 'logo', t0: 0.6, t1: 5.5, fi: 0.5, fo: 0.4, bg: 0.3, y: 470, size: 150, zh: '接舷战 × 纵火船' }] };

  // C 拋鉤索 ⇒ D 近戰
  S.melee = { dur: 24.5, sources: { a: src(DAY, side(33)) }, music: [], shots: [
    shot('a', 0, 3.6, on('me', [34, -20, 27, 2, 18, 9], [28, -16, 25, 2, 18, 8]), { fin: 0.3, ev: function (s, k) { k.at(0.35, function () { E.log('g ' + s.B0.hboard.grapple()); }); } }),
    shot('a', 3.6, 6.8, on('me', [62, 24, 12, -4, 15, 12], [56, 20, 13, -4, 14, 11])),
    shot('a', 6.8, 10.8, on('foe', [-32, -12, 21, 2, -4, 8], [-24, -10, 18, 4, -4, 8]), { pre: async function (s) { await lashed(s); await s.wait(5500); } }),
    shot('a', 10.8, 14.6, on('foe', [12, 15, 13, -5, -3, 8], [8, 13, 11.5, -5, -3, 7.5]), { pre: async function (s) { await s.wait(7000); } }),
    shot('a', 14.6, 18.6, on('foe', [8.5, 7.5, 9.5, 0, -1.5, 6.6], [6, 6.5, 8.8, 0, -1.5, 6.6]), { pre: async function (s) { await s.wait(9000); } }),
    shot('a', 18.6, 21.6, on('me', [-6, -14, 17, 4, 12, 7], [-2, -10, 15, 4, 12, 7]), { pre: async function (s) { await s.wait(6000); } }),
    shot('a', 21.6, 24.5, on('foe', [-40, 34, 17, 4, -3, 12], [-34, 38, 20, 4, -3, 12]), { fout: 0.4, pre: async function (s) { await s.until(function () { var c = s.B0.encounter.current; return !c || c.rows.some(function (r) { return r.state === 'white'; }); }, 480000, '認輸'); } })],
    texts: [vig(24.5), cap(0.5, 3.4, '靠上去，抛出钩索。'), cap(3.9, 6.6, '收紧绳索，两船越靠越近。'), cap(7.2, 10.6, '水手翻过船舷，杀上敌舰甲板。'), cap(11.2, 14.4, '炮手和水手，全都拿起武器。', { size: 56 }), cap(15.0, 18.4, '不是数字对拼，是一个一个地打。'), cap(18.9, 21.4, '你也可能是被勾住的那一方。'), cap(21.9, 24.2, '打到一方认输为止。')] };

  // E 縱火船
  S.fire = { dur: 29, sources: { a: src(FIRE, side(24)) }, music: [], shots: [
    shot('a', 0, 4.4, on('me', [-60, -46, 24, 6, 9, 9], [-50, -50, 21, 6, 9, 9]), { fin: 0.5, pre: async function (s) { s.B0.hboard.grapple(); await lashed(s); } }),
    shot('a', 4.4, 8.4, on('me', [14, -24, 15, -3, 1, 6], [10, -27, 14, -3, 1, 6]), { ev: function (s, k) { k.at(0.5, function () { light(s); }); } }),
    shot('a', 8.4, 12.2, on('me', [-26, -27, 9, -2, 3, 5.5], [-18, -30, 8, -2, 3, 5.5]), { pre: async function (s) { await s.wait(2500); } }),
    shot('a', 12.2, 15.8, on('me', [14, -15, 17, -6, 7, 6], [9, -17, 16, -6, 7, 6]), { pre: async function (s) { await burnTo(s, 1500); } }),
    shot('a', 15.8, 18.8, on('me', [30, -46, 8, -2, 4, 7], [24, -48, 8, -2, 4, 7]), { pre: async function (s) { await burnTo(s, 2600); } }),
    shot('a', 18.8, 25.0, on('me', [34, -44, 12, 0, 7, 9], [28, -52, 16, 0, 7, 11]), { ev: function (s, k) { k.at(0.9, function () { boom(s); }); s.speed(k.u < 1.4 ? 1 : k.u < 4.2 ? 0.4 : 1); } }),
    shot('a', 25.0, 29, on('foe', [-6, -62, 15, 0, -5, 9], [4, -58, 13, 0, -5, 9]), { fout: 0.6, pre: async function (s) { await s.wait(3500); } })],
    texts: [vig(29), cap(0.6, 4.2, '换成纵火船，勾住之后还有第二个选择——'), cap(4.6, 6.4, '点火。', { size: 84 }), cap(8.7, 12.0, '全员弃船，跳进海里找小艇！'), cap(12.5, 15.6, '火会顺着船舷烧过去。'), cap(16.1, 18.7, '最后，烧到弹药库。'), cap(25.5, 28.5, '炸完了，火还留在敌舰上。')] };

  S.end = { dur: 6, sources: { a: src(DAY, async function (s) { s.hold(s.foe); s.put(s.foe, s.me, 150, 130, 0, 3); s.B0.hsail.rig().setSail(3); s.look(s.pt(s.me, -80, -60, 14), s.pt(s.me, 10, 0, 18)); await s.wait(6000); }) }, music: [], shots: [
    shot('a', 0, 6, on('me', [-104, -72, 12, 10, 4, 27], [-94, -82, 16, 10, 4, 27]), { fin: 0.5, fout: 0.8 })],
    texts: [vig(6), { kind: 'logo', t0: 0.3, t1: 6, fi: 0.5, fo: 0.8, bg: 0.45, y: 430, size: 140, zh: '造船 · 海战 · 贸易 · 探险' }, cap(1.6, 5.4, '游戏开发中，想看哪艘船？评论区告诉我们', { size: 44, y: 760 })] };
  G.PromoScenes = S;
})(this);

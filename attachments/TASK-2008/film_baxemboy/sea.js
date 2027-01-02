// 3D 地球儀海戰（hglobe.html 的副本模式）當宣傳片的來源
(function (G) {
  'use strict';
  var E = G.Trailer, M = E.M, C = G.TrailerClock, DEG = Math.PI / 180, MET = 111195;
  var SITES = { ocean: [-35, 24], penghu: [119.3, 23.55], tainan: [120.02, 22.96], gibraltar: [-5.52, 35.96], pacific: [122.1, 23.6], hatteras: [-75.0, 34.9], taijiang: [120.03, 23.07], tayouan: [119.8, 22.9], shoal: [120.0467, 23.07], beach: [121.64, 23.95], keelung: [121.745, 25.155] };
  var CSS = 'body > :not(#cv) { opacity: 0 !important; pointer-events: none !important; transition: none !important; }\n#cv { cursor: none !important; }';
  E.DRV.sea = {
    url: function (s) {
      var d = s.def, whole = null; if (d.battle) { var rq = new XMLHttpRequest(); rq.open('GET', 'trailer/' + d.battle + '.json', false); rq.send(); whole = JSON.parse(rq.responseText); d.blue = whole.blue; d.red = whole.red; }   // 整場戰役（mkbattle.cjs）：名單、船位、分隊命令、史實劇本都照它
      var at = SITES[d.site || 'gibraltar'], n = function (L) { return { side: {}, units: L.map(function () { return {}; }) }; };
      var sc = { id: 'promo', site: d.site || 'gibraltar', weather: d.weather || 'clear', tod: d.tod == null ? 16 : d.tod, dist: d.dist || 120, wdir: d.wdir == null ? 90 : d.wdir, wspd: d.wspd || 1,
        stormWind: 1, stormWaves: 2.5, year: d.year, month: d.month, day: d.day, blue: d.blue, red: d.red, rule: 0, radius: 6000, maxHeight: 1000, ai: { blue: n(d.blue), red: n(d.red) }, flags: d.flags,
        strike: { enabled: false, hit: 2, crew: 135, hull: 85, flag: 24, ally: 10, main: 0, other: 0, threshold: 0, label: 'never' }, vortex: null, lon: at[0], lat: at[1] };
      // 船多的場：沿一條線排會排出戰場（6 公里）而被當成離場 ⇒ 開場先排成方陣，擺場時再各就各位
      if (d.red.length > 30) { var ex = MET * Math.cos(at[1] * DEG), pos = function (x, y) { return { lon: at[0] + x / ex, lat: at[1] + y / MET, hdg: 90, u: 0 }; };
        sc.positions = { blue: d.blue.map(function (_, i) { return pos(0, -140 * i); }), red: d.red.map(function (_, i) { return pos(-400 - 150 * Math.floor(i / 12), (i % 12 - 5.5) * 110); }) }; }
      if (whole) sc = whole;
      s.sc = sc; s.fin = null;
      s.el.voyageInstance = { scenario: sc, hint: function () { }, error: function (e) { s.err2 = e; E.log('⚠ 副本：' + (e && e.message || e)); }, finish: function (r) { s.fin = r; } };
      return 'hglobe.html?' + new URLSearchParams(Object.assign({ instance: '1', ui: 'sail', play: '0', vox: '1', ship3d: d.blue[0] }, whole ? { fixers: '0' } : {}, G.FilmCfg.url));
    },
    boot: function (s) {
      return E.until(function () { return s.w.document && s.w.document.head; }, 30000, s.id + ' 的 head').then(function () {
        E.style(s.w.document, 'trailer-css', CSS);
        return E.until(function () { if (s.err2) throw s.err2; var B = s.w.BSW, V = B && B.hsail && B.hsail.core && B.hsail.core() && B.hsail.core().vox; if (!V || !B.encounter || !B.encounter.current || !B.hbattle.foes().length) return 0; return V.crew.info(0) && V.crew.info(0).on && V.crew.info(B.hbattle.foes().slice(-1)[0].id).on; }, 150000, s.id + ' 開戰');
      }).then(function () {
        var B = s.B0 = s.w.BSW, V = s.V = B.hsail.core().vox, east = MET * Math.cos(s.sc.lat * DEG);
        B.hsail.halt(); G.FilmCfg.apply(s.w);
        try { s.w.initAudio(); } catch (e) { E.log('⚠ 聲音：' + e.message); }
        B.magShot.start = function () { };                          // 殉爆的特寫由宣傳片自己拍
        s.me = V.state(0).id; s.foes = B.hbattle.foes().filter(function (f) { return f.fac !== 'player'; }).map(function (f) { return f.id; }); s.foe = s.foes[0];
        s.ll = function (p) { return [s.sc.lon + p[0] / east, s.sc.lat + p[1] / MET]; };
        s.ship = function (id) { var q = V.state(id); if (!q || q.lon == null) return s['last' + id]; var h = q.hdg * DEG; return s['last' + id] = { c: [(q.lon - s.sc.lon) * east, (q.lat - s.sc.lat) * MET, 0], f: [Math.sin(h), Math.cos(h), 0], r: [Math.cos(h), -Math.sin(h), 0], hdg: q.hdg, q: q }; };
        /** 船上的點：往前 f、往右 r、離水 u ⇒ 東、北、上 */
        s.pt = function (id, f, r, u) { var a = s.ship(id); return [a.c[0] + a.f[0] * f + a.r[0] * r, a.c[1] + a.f[1] * f + a.r[1] * r, u]; };
        s.put = function (id, base, brg, d, rel, u) { var a = s.ship(base), b = (a.hdg + brg) * DEG, q = s.ll([a.c[0] + Math.sin(b) * d, a.c[1] + Math.cos(b) * d]); V.place(id, q[0], q[1], a.hdg + rel, u || 0); };
        s.hold = function (id, o) { V.ai.set(id, Object.assign({ helm: false, fire: false, board: false }, o)); V.order(id, 0, 0); };
        s.speed = function (k) { B.magShot.scale = k; };             // 0 停住、1 平常、0.4 慢動作
        s.wait = E.sleep;
        s.ready = function () { return s.until(function () { var P = s.w.performance; return ['globe-water-ready', 'globe-detail-ready'].every(function (n) { return P.getEntriesByName(n).length > 0; }); }, 600000, '海面材質'); }; s.until = E.until;
        var Sc = B.scenario, c0 = Sc.constrain;
        Sc.constrain = function (cam) { var v = s.cam; if (!v) return c0.apply(this, arguments);
          var d = [v.at[0] - v.eye[0], v.at[1] - v.eye[1], v.at[2] - v.eye[2]], n = Math.hypot(d[0], d[1], d[2]) || 1, q = s.ll(v.at);
          cam.lon = q[0]; cam.lat = q[1]; cam.dist = n; cam.lift = v.at[2]; cam.tilt = Math.acos(M.clamp(-d[2] / n, -1, 1)); cam.head = Math.atan2(d[0], d[1]); };
        s.look = function (eye, at) { s.cam = { eye: eye, at: at }; };
        s.look(s.pt(s.me, 60, 60, 30), s.pt(s.me, 0, 0, 6));
        s.info = function () { var q = function (id) { var i = V.crew.info(id) || {}, f = V.fire.stat(id) || {}, z = V.state(id) || {}; return [z.ph, i.able, i.swimming, f.burning].join('/'); }; var b = V.board.state(0); return 'me ' + q(s.me) + ' foe ' + q(s.foe) + ' board ' + (b ? b.ph + ':' + b.foe : '-'); };
        return E.sleep(4000).then(function () { return s.def.setup && s.def.setup(s, E); });
      });
    },
    draw: function (s, g) { var cv = s.w.document.getElementById('cv'); g.fillStyle = '#8fa9bd'; g.fillRect(0, 0, E.W, E.H); if (cv && cv.width > 1) { var k = s.T && s.T.gain || 1; g.save(); if (k !== 1) g.filter = 'brightness(' + k + ')'; g.drawImage(cv, 0, 0, E.W, E.H); g.restore(); } }
  };
})(this);

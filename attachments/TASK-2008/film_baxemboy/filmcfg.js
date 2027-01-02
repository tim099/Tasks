// 錄影專用配置（Tim 2027-01-01「可以確保錄影用的都用最高畫質 物理模擬配置嗎」「錄影用的可以超出底層限制嗎(甚至連船都可以全部用精緻船)」「可以有錄影專用配置」）
//   只在錄影器的頁面裡套上，不動遊戲的預設與存檔。一格畫多久都沒關係（錄影走虛擬時鐘），所以遊戲為了即時跑而省的都不省。
//   FilmCfg.url：加在網址上的；apply(w)：開戰後套一次，之後每一鏡再套一次（有的會被遊戲自己改回去）；check(w, 船編號…)：開錄前檢查，缺一項就回理由 ⇒ 停錄。
(function (G) {
  'use strict';
  var C = G.FilmCfg = {
    url: { simfine: 'all', budget: '4000', nearships: '128' },                             // 全部的船跑精細模擬（world/hsimtier.js 平常只有 4 艘）；地形節點留更多
    quality: 'ultra',                                                    // 玩家畫質選單的「全開」（world/hquality.js；預設是「高」）
    sea: { metres: 4000, floodMid: 64, limit: 128 },                     // 水面照船殼裁切的距離、進水算到幾艘、倒影幾艘（全開是 1200 公尺、16、4）；折射與裁切最多 16 艘（?nearships 大於 4 才編那一份著色器）
    rig: { lodOn: false, offFreeze: false },                             // 帆繩：不照遠近減步、不在畫面裡也照算（平常 150 公尺外減步、畫面外凍住 ⇒ 帆變成平板）
    drawM: 20000,                                                        // 幾公尺內畫真的繩帆（平常 2000）
    tier: { nearHz: 60, farHz: 60, fleetHz: 60, rigFreeze: false },      // 進水、大艦隊的物理步數都不降
    apply: function (w) {
      var B = w.BSW, k; if (B.hquality && B.hquality.get && (C.ql !== w || !C.isUltra(w))) { B.hquality.choose(C.quality); C.ql = w; }
      for (k in C.sea) B.hship.cut[k] = C.sea[k]; for (k in C.rig) B.hrig[k] = C.rig[k]; B.hrigs.DRAW_M = C.drawM;
      for (k in C.tier) B.hsimtier[k] = C.tier[k]; B.hsimtier.max = Infinity; B.hrigs.coarseFreeze = false;
    },
    isUltra: function (w) { var q = w.BSW.hquality.get(); return q.scale === 3 && q.ships === 2 && q.seaCloud === 3 && q.shadowNear === 3 && q.reflect === 3; },
    /** ids：鏡頭裡的船（引擎編號）。回 { bad: [理由], say: 一行讀數 } */
    check: function (w, ids) {
      var B = w.BSW, bad = [], T = B.hsimtier.stat, R = B.hrigs.stat ? B.hrigs.stat() : []; if (!C.isUltra(w)) bad.push('畫質不是全開'); if (T.coarse) bad.push('還有 ' + T.coarse + ' 艘粗糙模擬');
      if (B.hrig.lodOn !== false) bad.push('帆繩還會照遠近減步'); if (B.hrig.physErr) bad.push('帆的物理出錯：' + B.hrig.physErr); if (!(B.hship.cut.metres >= C.sea.metres)) bad.push('水面裁切的距離被改回去了'); if (B.hship.cut.limit !== C.sea.limit || B.hship.clipSlots !== 16) bad.push('倒影或折射的船數被改回去了');
      if (B.hrig.err) bad.push('繩帆載不起來：' + B.hrig.err);
      var see = R.filter(function (r) { return !ids || ids.indexOf(r.id) >= 0; }); see.forEach(function (r) { var l = r.lod || {}; if (l.freeze || l.m > 1) bad.push(r.type + ' 的帆被減步或凍住'); if (!(r.steps > 0)) bad.push(r.type + ' 的帆沒有在算'); });
      if (ids && see.length < ids.length) bad.push((ids.length - see.length) + ' 艘的繩帆沒建起來：' + ids.filter(function (i) { return !see.some(function (r) { return r.id === i; }); }).map(function (i) { var V = B.hsim && B.hsim.V || null, r = B.scenario && B.scenario.rows && B.scenario.rows().find(function (x) { return x.f.id === i; }); return i + ' ' + (r ? JSON.stringify({ t: r.s && r.s.type, sunk: r.sunk, dead: r.dead, left: r.left, state: r.state }) : '找不到') + (V ? ' ' + JSON.stringify(V.state(i)) : ''); }).join('；').slice(0, 300));
      return { bad: bad, say: '最高配置：精細船 ' + T.fine + '、粗糙 ' + T.coarse + '；帆在算的 ' + see.length + ' 艘（' + see.map(function (r) { return r.type.replace('blockyard_', '') + ' ' + r.steps + ' 步'; }).join('、') + '）' };
    }
  };
})(this);

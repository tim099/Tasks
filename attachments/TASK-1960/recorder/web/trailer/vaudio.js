// 宣傳片的聲音（trailer.html；跟 trailer/vclock.js 的虛擬時鐘一起用）
//   錄影（rec）：父頁開一個 OfflineAudioContext（MIX），iframe 裡的遊戲 new AudioContext() 拿到的是包在 MIX 上的一份（每個遊戲一個音量閘門）；
//     MIX 跟虛擬時鐘逐格一起往前算（suspend(t)／resume()）⇒ 遊戲讀到的 currentTime 就是這一刻、排的聲音落在對的格上；
//     connect／disconnect、.value ＝、start() 不給時間這些即時的寫法都照原樣對（MIX 停在「現在」）。
//     算出來的聲音由 AudioWorklet 一段一段收回來（照第幾個取樣放）；錄完照「虛擬時間 ⇒ 影片時間」那幾段剪進聲軌（trailer/engine.js）。
//     ⛔ MIX 開在父頁：iframe 換頁、拿掉之後它開的 context 就不能用了（地球儀收場 bf.src = 'about:blank'）。
//     ⛔ OfflineAudioContext 本身不換：Blockside 的試聽集、bgmRender 要用真的。
//   播放（live）：遊戲照常開真的 AudioContext，只是 destination 換成一個音量閘門（淡入淡出、換場靜音）。
//   兩種都把遊戲自己的背景音樂切掉（配樂由宣傳片放；Blockside 02_audio.js：b.connect(master) 之後 AC.bgmBus = b ⇒ 那一刻斷開）。
(function (G) {
  'use strict';

  var A = { SR: 48000, MAXSEC: 3600, mix: null, wins: [] };
  var Q = 128;                                                          // 一個算的單位（render quantum）

  // 收音：AudioWorklet 每 4096 個取樣送一次（第幾個取樣、左、右）
  var TAP = 'class Tap extends AudioWorkletProcessor { constructor() { super(); this.n = 0; this.f0 = 0; this.L = new Float32Array(4096); this.R = new Float32Array(4096); }\n' +
    '  process(ins) { var i = ins[0], l = i && i[0], r = i && (i[1] || i[0]), m = l ? l.length : 128; if (this.n === 0) this.f0 = currentFrame;\n' +
    '    if (l) { this.L.set(l, this.n); this.R.set(r, this.n); } this.n += m;\n' +
    '    if (this.n >= 4096) { this.port.postMessage({ f: this.f0, L: this.L, R: this.R }, [this.L.buffer, this.R.buffer]); this.L = new Float32Array(4096); this.R = new Float32Array(4096); this.n = 0; }\n' +
    '    return true; } }\nregisterProcessor("trailer-tap", Tap);';

  /** 錄影開始：開 MIX、收音、算到第一個單位；v0 ＝ MIX 第 0 秒對到的虛擬時間（毫秒） */
  A.begin = function (v0, sec) {
    var mix = A.mix = new OfflineAudioContext(2, Math.round(A.SR * Math.min(A.MAXSEC, sec || A.MAXSEC)), A.SR);   // sec ＝ 這一次最多會用到多長（錄的長度 ＋ 換場載入的餘裕）
    A.v0 = v0; A.pos = 0; A.busy = null; A.chunks = []; A.err = null;
    A.master = mix.createGain(); A.master.connect(mix.destination);
    return mix.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }))).then(function () {
      var tap = A.tap = new AudioWorkletNode(mix, 'trailer-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
      tap.port.onmessage = function (e) { A.chunks.push(e.data); };
      A.master.connect(tap);
      var p = mix.suspend(Q / A.SR); mix.startRendering().then(function () { }, function (e) { A.err = e; });
      return p.then(function () { A.pos = Q / A.SR; });
    });
  };
  function quant(sec) { return Math.floor(sec * A.SR / Q) * Q / A.SR; }
  /** 把 MIX 算到虛擬時間 vt（毫秒）；同時只有一個在算，重疊的叫法排在後面 */
  A.sync = function (vt) {
    if (!A.mix) return Promise.resolve();
    var go = function () {
      var to = Math.min(quant((vt - A.v0) / 1000), A.MAXSEC - 1);
      if (to <= A.pos + 1e-9) return Promise.resolve();
      var p = A.mix.suspend(to).then(function () { A.pos = to; });
      A.mix.resume();
      return p;
    };
    A.busy = (A.busy || Promise.resolve()).then(go, go);
    return A.busy;
  };
  /** 錄完：多算一點把收音裡剩下的送出來，回傳 MIX 的 [s0, s1) 取樣（{ L, R }） */
  A.read = function (s0, s1) {
    var n = Math.max(0, s1 - s0), L = new Float32Array(n), R = new Float32Array(n);
    A.chunks.forEach(function (c) {
      var a = Math.max(s0, c.f), b = Math.min(s1, c.f + c.L.length); if (b <= a) return;
      L.set(c.L.subarray(a - c.f, b - c.f), a - s0); R.set(c.R.subarray(a - c.f, b - c.f), a - s0);
    });
    return { L: L, R: R };
  };
  A.flush = function (vt) { return A.sync(vt + 250); };                // 收音一次送 4096 個（85 ms）⇒ 多算 0.25 秒
  /** 錄完（或中止）：閘門、收音都拆掉，MIX 停在那裡不再算（⛔ 不 resume：一小時長的 MIX 會一路算完、收音把一 GB 多的靜音塞回來） */
  A.end = function () {
    A.wins.forEach(function (r) { if (r.rec) try { r.g.disconnect(); } catch (e) { } r.dead = true; });
    if (A.tap) { A.tap.port.onmessage = null; try { A.tap.port.close(); } catch (e) { } A.tap = null; }
    try { if (A.master) A.master.disconnect(); } catch (e) { }
    A.mix = null; A.master = null; A.chunks = []; A.busy = null; A.wins = [];
  };
  /** 虛擬時間（毫秒）⇒ MIX 的第幾個取樣 */
  A.sampleOf = function (vt) { return Math.round((vt - A.v0) / 1000 * A.SR); };

  /** 裝到一個 window（TrailerClock.install 的時候；遊戲建 AudioContext 之前） */
  A.install = function (w) {
    if (w.__va) return;
    w.__va = true;
    var Real = w.AudioContext || w.webkitAudioContext; if (!Real) return;
    function bgmTrap(o) {
      var b = null;
      Object.defineProperty(o, 'bgmBus', { configurable: true, get: function () { return b; }, set: function (v) { b = v; try { v.disconnect(); } catch (e) { } } });
    }
    w.AudioContext = w.webkitAudioContext = function () {
      if (A.mix) {                                                      // 錄影：包在 MIX 上的一份
        var mix = A.mix, g = mix.createGain(), o = {};
        g.gain.value = 0;                                                // 閘門先關著：載入中的場不出聲，第一次 A.gain 才打開
        g.connect(A.master);
        ['createGain', 'createBufferSource', 'createBiquadFilter', 'createOscillator', 'createDynamicsCompressor', 'createStereoPanner', 'createDelay', 'createConvolver',
          'createBuffer', 'createPeriodicWave', 'createWaveShaper', 'createChannelMerger', 'createChannelSplitter', 'createConstantSource', 'createPanner', 'createIIRFilter',
          'createAnalyser', 'decodeAudioData'].forEach(function (k) { if (mix[k]) o[k] = mix[k].bind(mix); });
        Object.defineProperties(o, {
          currentTime: { get: function () { return mix.currentTime; } }, sampleRate: { value: mix.sampleRate }, destination: { value: g },
          state: { get: function () { return 'running'; } }, listener: { get: function () { return mix.listener; } }, audioWorklet: { get: function () { return mix.audioWorklet; } },
          baseLatency: { value: 0.01 }, outputLatency: { value: 0.02 }
        });
        o.resume = o.suspend = o.close = function () { return Promise.resolve(); };
        o.addEventListener = o.removeEventListener = function () { }; o.onstatechange = null;
        o.getOutputTimestamp = function () { return { contextTime: mix.currentTime, performanceTime: w.performance.now() }; };
        bgmTrap(o);
        A.wins.push({ w: w, g: g, ctx: mix, rec: true });
        return o;
      }
      var c = new Real(), gl = c.createGain();                           // 播放：真的，destination 換成音量閘門
      gl.gain.value = 0; gl.connect(c.destination);
      Object.defineProperty(c, 'destination', { configurable: true, value: gl });
      bgmTrap(c);
      A.wins.push({ w: w, g: gl, ctx: c, rec: false });
      try { if (c.state === 'suspended') c.resume(); } catch (e) { }
      return c;
    };
  };

  function mine(w) {                                                    // w 本身與巢狀在它裡面的 window 的閘門
    return A.wins.filter(function (r) { if (r.dead) return false; for (var x = r.w; x; x = x.parent === x ? null : x.parent) if (x === w) return true; return false; });
  }
  /** 一個場景（iframe 的 window）的音量：v（0～1），sec 秒滑過去 */
  A.gain = function (w, v, sec) {
    mine(w).forEach(function (r) {
      var p = r.g.gain, t = r.ctx.currentTime;
      if (r.v === v) return;
      if (r.v === undefined) sec = 0;                                     // 第一次：直接設（閘門是關著開始的）
      r.v = v;
      try { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); if (sec > 0) p.linearRampToValueAtTime(v, t + sec); else p.setValueAtTime(v, t); } catch (e) { p.value = v; }
    });
  };
  /** 場景收掉（iframe 要拿掉了）：它的聲音關掉（環境音的迴圈不會自己停） */
  A.drop = function (w) { mine(w).forEach(function (r) { try { r.g.gain.cancelScheduledValues(r.ctx.currentTime); r.g.gain.setValueAtTime(0, r.ctx.currentTime); r.g.disconnect(); } catch (e) { } if (!r.rec) try { r.ctx.close(); } catch (e) { } r.dead = true; }); };
  /** 播放：使用者按了播放 ⇒ 把還停著的 context 叫起來 */
  A.wake = function () { A.wins.forEach(function (r) { if (!r.rec && !r.dead) try { if (r.ctx.state === 'suspended') r.ctx.resume(); } catch (e) { } }); };

  G.TrailerAudio = A;
})(this);

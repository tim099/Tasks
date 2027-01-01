# TASK-2046 宣傳片第三支：新版海浪、瘋狗浪與風暴海難

- 錄影器沿用 `../TASK-1960/recorder/`；這裡放這一支的 `promo_scenes.js`（分鏡）、`sea.js`（改過的來源）、`lines.json`、`cut.json`。
- 段落（188 秒）：hook、title、ladder、storm、storm2、size、dafu、angle、trinidad、urk、ashore、monitor、end。旁白 edge 的「Claude大小姐」。
- 一場最多約 11 艘船會真的模擬；用不到的船別擺超過約 5 公里，太遠會被遊戲收掉，再也擺不回來。
- 玩家自己的船擺不動 ⇒ 第一艘當替身留在原點，戲在東邊 600 公尺。
- 風力即時改：`BSW.scenario.p` 的 `weather`、`wspd`、`stormWind`、`stormWaves`；後兩個沒給 ⇒ 暴風雨的浪變成空值，船不會動。
- 瘋狗浪：`BSW.hseaMap.rogue(秒)` 回傳的 `x`、`y` 可以改，遊戲會加上玩家船的漂移 ⇒ 用 `T.rogue(秒, x, y)`。時間照海的鐘（`T.clock()`）數，不能數暖機的圈數。
- 翻船看格率：低格率預覽跟正式錄的結果可能不同，看 `log.txt` 的橫搖。
- 淺水的浪會被壓平（大員外海 2 公尺深 ⇒ 幾乎不晃）；擱淺用 `shoal`（120.0526, 23.07，水深 1.6 公尺）。
- 擱淺（ashore）是一鏡到底 16 秒，借台灣東岸的海灘，烏爾克號從水邊被瘋狗浪推上岸；每次物理結果略有不同，錄完先抽格看。
- 每段第 0 格會殘留上一幕的畫面，接片時用第 1 格頂替（`film.py`）。
- 投稿（2027-01-01）：
  - YouTube https://youtu.be/qgI-aoCO6B0 （SHA-256 `0223fa6188a584ef42f25feba67a35d74926a370cc617d8e063cd89c5c0e88b6`）
  - B 站 https://www.bilibili.com/video/BV1mg2vzLEvW （SHA-256 `c248871fc80526fa759323aa261d982043d5ee5551c2e18bb409637b8c03fa88`）

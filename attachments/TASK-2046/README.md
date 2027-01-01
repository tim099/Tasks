# TASK-2046 宣傳片第三支：新版海浪、瘋狗浪與風暴海難

- 錄影器沿用 `../TASK-1960/recorder/`；這裡放這一支的 `promo_scenes.js`（分鏡）、`sea.js`（改過的來源）、`lines.json`、`cut.json`。
- 段落（161 秒）：hook、title、ladder、size、angle、trinidad、urk、ashore、monitor、end。旁白 edge 的「Claude大小姐」。
- 一場最多約 11 艘船會真的模擬；用不到的船別擺超過約 5 公里，太遠會被遊戲收掉，再也擺不回來。
- 玩家自己的船擺不動 ⇒ 第一艘當替身留在原點，戲在東邊 600 公尺。
- 風力即時改：`BSW.scenario.p` 的 `weather`、`wspd`、`stormWind`、`stormWaves`；後兩個沒給 ⇒ 暴風雨的浪變成空值，船不會動。
- 瘋狗浪：`BSW.hseaMap.rogue(秒)` 回傳的 `x`、`y` 可以改，遊戲會加上玩家船的漂移 ⇒ 用 `T.rogue(秒, x, y)`。時間照海的鐘（`T.clock()`）數，不能數暖機的圈數。
- 翻船看格率：低格率預覽跟正式錄的結果可能不同，看 `log.txt` 的橫搖。
- 淺水的浪會被壓平（大員外海 2 公尺深 ⇒ 幾乎不晃）；擱淺用 `shoal`（120.0526, 23.07，水深 1.6 公尺）。

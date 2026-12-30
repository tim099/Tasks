# TASK-1960 B 站宣傳影片：接舷戰與縱火船

- `slip_bilibili.json`、`desc.txt`、`cover.png`：投稿用。成片 mp4 不進 git。
- `recorder/`：錄影器。`web/` 疊在 Blocksail 專案上（先找這裡、找不到再讀 `D:/Unity/Blocksail`），沒有改遊戲。
  - 錄一段：`PROF=a python rec.py <段> "sb=<段>&h=1080&fps=60&ss=1.5" 1680` ⇒ `out/<段>/`（mp4 無聲＋f32 原音）
  - 配樂：`rec.py music "sb=boom&music=dutchman,battlecry" 90`
  - 剪接：`python cut.py <輸出.mp4>`（順序、配樂、各段音量在 `cut.json`）
- 坑：
  - 遊戲內框藏在別的東西後面時，WebGL 畫布不清深度 ⇒ 海面蓋住船。內框要看得到。
  - 無頭 Chrome 的 AAC 編碼會卡死 ⇒ 送原音出來，用 PyAV 編。
  - 好的海面要等 `globe-water-ready`、`globe-detail-ready`；固定用同一個瀏覽器設定檔才有著色器快取。
- 殉爆是拍攝時直接引爆火藥桶（時間點由分鏡定），近戰、延燒、棄船照遊戲自己跑。

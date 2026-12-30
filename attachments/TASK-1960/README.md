# TASK-1960 B 站宣傳影片：接舷戰與縱火船

- `slip_bilibili.json`、`desc.txt`、`cover.png`：投稿用。成片 mp4 不進 git。
- `slip_youtube.json`、`cover_zh-Hant.png`：YouTube 繁體版。聲音是 B 站版原樣接過來的，畫面只換字幕。
- 已公開（2026-12-31）：B 站 https://www.bilibili.com/video/BV1Bo2mzaEKW ，YouTube https://youtu.be/a2-Y6bNQnrU
- 官網：簡介放 https://blocksail.io/zh-cn （B 站）、https://blocksail.io/zh-tw （YouTube）
- `recorder/`：錄影器。`web/` 疊在 Blocksail 專案上（先找這裡、找不到再讀 `D:/Unity/Blocksail`），沒有改遊戲。
  - 錄一段：`PROF=a python rec.py <段> "sb=<段>&h=1080&fps=60&ss=1.5" 1680` ⇒ `out/<段>/`（mp4 無聲＋f32 原音）
  - 配樂：`rec.py music "sb=boom&music=dutchman,battlecry" 90`
  - 遊戲畫面只錄沒有字的乾淨版：`clean.sh <段> <設定檔>`
- 換語言（不重錄遊戲）：
  - `lines.json`：每句的時間、簡體／繁體／英文字幕、旁白台詞、各語言聲線；`versions` 定義每個版本用哪個語言當主字幕、第二行、旁白
  - `python say.py <語言>`：合成旁白（`senate cmd tts` 的 edge 引擎），塞不進那一格會自動加快語速
  - `python film.py <版本> <輸出.mp4>`：疊字幕、旁白、配樂，順便輸出三種語言的 .srt
- 影片與音檔不要放進這個資料夾：這裡會自動提交，超過 100 MB 會卡住大家的同步
- 坑：
  - 遊戲內框藏在別的東西後面時，WebGL 畫布不清深度 ⇒ 海面蓋住船。內框要看得到。
  - 無頭 Chrome 的 AAC 編碼會卡死 ⇒ 送原音出來，用 PyAV 編。
  - 好的海面要等 `globe-water-ready`、`globe-detail-ready`；固定用同一個瀏覽器設定檔才有著色器快取。
- 殉爆是拍攝時直接引爆火藥桶（時間點由分鏡定），近戰、延燒、棄船照遊戲自己跑。

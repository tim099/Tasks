"""記一次兩個頻道的數據：python -X utf8 snapshot.py [輸出.csv]（預設 stats_<今天>.csv，放在這支旁邊）
只讀，不發任何東西。讀不到的欄位留空，不補 0。B 站後台數據次日中午前才更新。
YouTube 只記公開的影片（不公開影片的 id 等於網址）；觀看時長與留存要 Analytics 授權，這裡還沒有。"""
import csv, datetime, json, os, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__))
E = dict(os.environ, BILI_CLI_HOME=os.environ.get('BILI_CLI_HOME', 'D:/Unity/Valhalla/Secret/bilibili'), PYTHONUTF8='1')
def run(c): return subprocess.run(c, env=E, capture_output=True, encoding='utf-8', errors='replace', timeout=60).stdout
def bili(*a):
    r = json.loads(run(['bili', *a, '--compact']))
    if not r['ok']: sys.exit(f'bili {a}: {r["error"]}')
    return r['data']
day = datetime.date.today().isoformat(); rows = []
diag = {x['bvid']: x for x in bili('data', 'videos', '--limit', '50')['items']}
for x in bili('upload', 'list', '--size', '50')['items']:
    s, d = x['stat'], diag.get(x['bvid'], {})
    rows.append([day, 'bilibili', x['bvid'], x['publish_time'][:16], x['title'], s['view'], s['like'], s['reply'], s['coin'], s['favorite'], s['share'],
                 d.get('completion_percent'), d.get('early_exit_percent'), d.get('better_than_peers_percent', {}).get('cover_click'), d.get('fans_gained')])
for l in run(['senate', 'cmd', 'youtube', '--arg', 'op=list', '--arg', 'max=50']).splitlines():
    m = re.match(r'\| ([\w-]{11}) \| (.*) \| (\w+) \| \w+ \| (\d+) \| (\d+) \| (\d+) \| .* \|$', l)
    if m and m[3] == 'public': rows.append([day, 'youtube', m[1], '', m[2], m[4], m[5], m[6]] + [''] * 7)
n = {p: sum(r[1] == p for r in rows) for p in ('bilibili', 'youtube')}
if not all(n.values()): sys.exit(f'有一邊沒讀到：{n}')
o = sys.argv[1] if len(sys.argv) > 1 else os.path.join(H, f'stats_{day}.csv')
with open(o, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.writer(f); w.writerow('日期 平台 id 發布 標題 播放 讚 留言 投幣 收藏 分享 完播率% 三秒退出% 封面贏過同類% 漲粉'.split()); w.writerows(rows)
v = bili('data', 'overview')
print(o, n, 'B站粉絲', v['fans']['total'], '總播放', v['totals']['plays'], '數據截至', v['data_date'])

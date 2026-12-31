# bup.py [--go]：照交付單投 B 站；沒有 --go 就只預演
import json,subprocess,sys,shutil
T='D:/Unity/Valhalla/Tasks/attachments/TASK-1968/'; j=json.load(open(T+'slip_bilibili.json',encoding='utf-8'))
c=[shutil.which('bili'),'upload','video','C:/Users/Tim/AppData/Local/Temp/claude/s/609293998760/scratchpad/promo2/film/blocksail2_bilibili.mp4','--title',j['title'],'--desc-file',T+'desc.txt','--cover',T+'cover.png','--zone','1008','--no-reprint','--pretty']
for t in j['tags']: c+=['--tag',t]
c+=['--line','qn'] if '--go' in sys.argv else ['--dry-run']
sys.exit(subprocess.run(c).returncode)

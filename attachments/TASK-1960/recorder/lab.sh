# lab.sh <場> <名字> <<js ；名字 p 開頭會拍圖
L=C:/Users/Tim/AppData/Local/Temp/claude/s/609293998760/scratchpad/promo/lab/$1; cat > $L/$2.tmp; rm -f $L/$2.out; mv $L/$2.tmp $L/$2.js; for i in $(seq 200); do [ -f $L/$2.out ] && break; sleep .2; done; cut -c1-1500 $L/$2.out; echo

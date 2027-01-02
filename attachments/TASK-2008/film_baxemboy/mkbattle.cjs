// node mkbattle.cjs：把「史實重現」戰役算成錄影器吃的場景檔 web/trailer/baxemboy.json；遠處加鄭軍主隊當背景
'use strict';
const R=process.env.ROOT||'D:/Unity/Blocksail',fs=require('fs');
require(R+'/world/hweather_defaults.js');require(R+'/world/hweather_settings.js');require(R+'/world/hshipflags.js');
(globalThis.window=globalThis).BSW.HSHIPS??={types:{}};
for(const f of ['hinstance_data','hwaypoints','hsquadrons','hchannel_mission','hinstance','hbattle_rules','hstory_data','hstory'])require(R+'/world/'+f+'.js');
const I=BSW.instance,rec=require(R+'/tools/ship_catalog.cjs').catalog();
const c=BSW.story.setup(I.preset('baxemboy_zheng')),F=c.formation;
if(process.argv[2]==='show'){for(const t of ['blue','red'])F[t].forEach((p,i)=>console.log(t,i,c[t][i],p.x,p.y,p.h,p.kn,'隊',p.squad,JSON.stringify(p.command||'')));process.exit();}
// 開拍的起點：沿原航線往前推，兩軍相距約 1 公里（原本要空走六分鐘）
if(!process.env.RAW){const put=(t,i,x,y,o)=>Object.assign(F[t][i],{x,y},o),cut=(t,i,n)=>F[t][i].command.route.splice(0,n);
  put('red',0,-230,-665);cut('red',0,1);put('red',1,-60,-640);put('red',2,300,-900);put('red',3,180,-990);
  put('blue',0,-650,-320,{h:170});cut('blue',0,1);put('blue',1,-790,-220,{h:165});put('blue',2,-570,-170,{h:170});
  put('blue',3,-870,-560,{h:125});cut('blue',3,1);put('blue',4,-1020,-600,{h:110});put('blue',5,-960,-440,{h:120});}
// 第三段（SEG=board）：格拉弗蘭號被鄭船從船尾貼上；赫克托在西邊七百公尺外還被圍著
const SEG=process.env.SEG||'attack',HX=SEG==='board'?-820:0;
if(SEG==='board'){const put=(t,i,x,y,o)=>Object.assign(F[t][i],{x,y},o);
  put('red',0,-900,-560,{h:262});put('red',1,-60,-640,{h:262,kn:2});put('red',2,420,-980);put('red',3,300,-1060);
  put('blue',0,-700,-130,{h:200});put('blue',1,-1400,-480,{h:100});put('blue',2,-1400,-680,{h:80});
  put('blue',3,70,-585,{h:255});delete F.blue[3].command.route;put('blue',4,95,-690,{h:268});put('blue',5,140,-620,{h:262});put('blue',6,40,-540,{h:240,kn:4});put('blue',7,60,-745,{h:285,kn:4});}
const MOVE=JSON.parse(process.env.MOVE||'{}');for(const k in MOVE){const[t,i]=k.split(':');Object.assign(F[t][i],MOVE[k]);}
// 圍上去開砲的兩隊（Tim 2027-01-02「直接上圍上去開砲的船更多」）：赫克托南、北各八艘，跟它平行、側舷對著它
const rk=['niaochuan','zhanzuo','niaochuan','zhanzuo','zhanzuo','niaochuan','zhanzuo','zhanzuo'],ring=[];
for(const sd of [1,-1])for(let i=0;i<8;i++)ring.push([rk[i],-60-82*i+(HX?-560:0),-668+sd*(215+(i%2)*14)+(HX?100:0)]);
const N=+(process.env.N??32),NEAR=24,mix=['shao','zhanzuo','haicang','yunbing','shao','niaochuan','haicang','shao'],rnd=n=>{const v=Math.sin(n*127.1+3.7)*43758.5453;return v-Math.floor(v)},P=[];
// 外圈（Tim 2027-01-02「可以嘗試圍更多艘船?(背景版很多船都在遠方)」）：24 艘在 350–900 公尺、船頭朝赫克托；8 艘留在遠處
const free=(x,y,a,b)=>P.every(q=>Math.hypot(q.x-x,q.y-y)>a)&&F.blue.every(q=>Math.hypot(q.x-x,q.y-y)>b)&&F.red.every(q=>Math.hypot(q.x-x,q.y-y)>260)&&ring.every(q=>Math.hypot(q[1]-x,q[2]-y)>b);
for(let n=0;P.length<NEAR&&n<9000;n++){const a=rnd(n)*6.283,d=350+550*rnd(n+.37),x=Math.round(-450+(HX?-150:0)+d*Math.cos(a)),y=Math.round(-668+d*Math.sin(a));if((HX||x<-60)&&free(x,y,95,105))P.push({x,y,h:Math.round((Math.atan2(-450-x,-668-y)*57.3+360)%360),kn:0});}
for(let n=0;P.length<N&&n<9000;n++){const x=Math.round(-2400-1700*rnd(n)),y=Math.round(-900+2400*rnd(n+.37));if(free(x,y,160,300))P.push({x,y,h:Math.round(95+30*rnd(n+.7)),kn:0});}
P.forEach((p,i)=>{const s=6+i%4;p.squad=s;if(i<4)p.command={mode:'hold',heading:p.h,kn:0};c.blue.push('blockyard_'+mix[i%mix.length]);F.blue.push(p);c.ai.blue??={side:{},units:[]};c.ai.blue.units.push({});});
const X0=c.blue.length;
ring.forEach(([k,x,y],i)=>{const q={x,y,h:262,kn:4,squad:i<8?10:11};if(i%8===0)q.command={mode:'keep',heading:262,kn:4};c.blue.push('blockyard_'+k);F.blue.push(q);c.ai.blue.units.push({});});
const p=I.perspective(I.plan(c,rec),'watch');p.back=[12,12+P.length];p.ring=[X0,X0+ring.length];
fs.writeFileSync(__dirname+'/web/trailer/baxemboy'+(SEG==='attack'?'':'_'+SEG)+'.json',JSON.stringify(p));console.log('藍',p.blue.length,'紅',p.red.length,'story',p.story,'observe',p.observe,p.lon,p.lat);

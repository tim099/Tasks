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
const MOVE=JSON.parse(process.env.MOVE||'{}');for(const k in MOVE){const[t,i]=k.split(':');Object.assign(F[t][i],MOVE[k]);}
const N=+(process.env.N??40),mix=['shao','zhanzuo','haicang','yunbing','shao','niaochuan','haicang','shao'],rnd=n=>{const v=Math.sin(n*127.1+3.7)*43758.5453;return v-Math.floor(v)},P=[];
for(let n=0;P.length<N&&n<9000;n++){const x=Math.round(-2900-1900*rnd(n)),y=Math.round(-700+3000*rnd(n+.37));if(P.every(q=>Math.abs(q.x-x)>130||Math.abs(q.y-y)>90)&&[...F.blue].every(q=>Math.hypot(q.x-x,q.y-y)>300))P.push({x,y,h:Math.round(95+30*rnd(n+.7)),kn:0});}
P.forEach((p,i)=>{const s=6+i%4;p.squad=s;if(i<4)p.command={mode:'hold',heading:p.h,kn:0};c.blue.push('blockyard_'+mix[i%mix.length]);F.blue.push(p);c.ai.blue??={side:{},units:[]};c.ai.blue.units.push({});});
const p=I.perspective(I.plan(c,rec),'watch');p.back=[12,12+P.length];
fs.writeFileSync(__dirname+'/web/trailer/baxemboy.json',JSON.stringify(p));console.log('藍',p.blue.length,'紅',p.red.length,'story',p.story,'observe',p.observe,p.lon,p.lat);

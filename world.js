'use strict';
const motion=require('./public/motion');
const stations={mission:{x:470,y:110},shop:{x:100,y:105},treasure:{x:700,y:105}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const roles=['橘貓補給員','黑貓偵查員','虎斑建造員','白貓支援員'];
const awards=['最細心計算員','最佳數學推理員','最佳合作夥伴','最有勇氣挑戰者','最佳進步表現','最有創意解法'];
const outfits=[['紅','藍','黃','綠'],['黑','灰','白'],['白','棕']];
const hats=[['不戴','圓帽','皇冠','學士帽'],['紅','藍','黃','綠']];
const clues=['第一位：1、3、5、？','第二位：3 頂帽子配 2 條圍巾','第三位：56 ÷ 7 的兩數同乘 5，求商'];
function init(p){return p.world||(p.world={x:100+p.slot*50,y:320,last:0,pass:0,scarf:false,role:p.slot,skills:new Set(),awards:[],treasures:0});}
function stage(r,qid){r.worlds||=Object.create(null);return r.worlds[qid]||(r.worlds[qid]={contributors:new Set(),assisted:false,operations:new Set(),album:new Set(),clues:new Set(),claimed:new Set(),hits:new Set(),damage:0,flash:0});}
function spec(qid){const [l,s,q]=qid.split('-').map(Number);
 if(l===0&&s===1)return q<2?{kind:'pattern',title:'魔法森林・發電站',fields:['下一組魚乾數'],goal:'補足規律中的下一組魚乾'}:{kind:'bridge',title:'火柴橋工地',fields:['正方形格數','火柴棒根數'],goal:'建造指定格數的相連正方形'};
 if(l===0&&s===2)return {kind:'outfit',title:'貓咪換裝工坊',options:q===2?hats:outfits,goal:'收錄不重複且符合條件的穿搭'};
 if(l===0&&s===3)return {kind:'fish',title:'魚乾實驗室',fields:[['白貓送出的魚乾','橘貓最後數量','白貓最後數量'],['兩貓各增加數量','橘貓最後數量','黑貓最後數量'],['第一因數','第二因數'],['被除數','除數','商']][q],goal:'操作兩個數量，保持指定的數量關係'};
 if(l===0&&s===4&&q===0)return {kind:'vault',title:'秘密金庫',goal:'小隊蒐集三張線索，解開三位密碼'};
 if(l===1&&s>=1&&s<=5)return {kind:'boss',title:['','數論護盾','補給陷阱','圓形堡壘','比與速率機關','暗影喵決戰'][s],budget:s===5?20:10,fields:s===3?(q===0?['圓周長（公尺）','實際圍欄長（公尺）']:['圓心角（度）','圓面積（平方公尺）']):s===4?(q===0?['全部份數','果汁份數']:['每小時公尺數','每小時公里數']):s===5?(q===0?['跑道總長（公尺）','跑步時間（分鐘）']:['來回距離（公里）','來回時間（分鐘）']):undefined,goal:'完成數學操作與作答，移動至祭壇施放攻擊'};
 if(l===1&&s===6)return {kind:'graduation',title:'星光畢業廣場',goal:'回顧課程，領取教師頒發的徽章與紀念證書'};
 return {kind:'relay',title:l===0?'特務基地':'決戰準備區',goal:'完成數學任務，為小隊注入能量'};
}
function done(r,w){return w.assisted||(r.players.length>0&&r.players.every(x=>w.contributors.has(x.id)));}
function hp(r){return Math.max(0,Math.min(120,(r.bossStart??120)-Object.values(r.worlds||{}).reduce((n,w)=>n+w.damage,0)));}
function advance(s,now=Date.now()){if(!s.route)return;const v=motion.sample(s.route.points,now-s.route.start);s.x=v.x;s.y=v.y;if(!v.moving)s.route=null;}
function enter(r,qid){const w=stage(r,qid);for(const p of r.players){const s=init(p);advance(s);s.route=null;if(!done(r,w)&&s.x>610){s.x=530;s.y=320;}s.last=0;}}
function checkGuided(r,p,qid,now=Date.now()){const s=init(p);advance(s,now);if(spec(qid).kind!=='graduation'&&distance(s,stations.mission)>76)fail('先到工作站再提交任務。');}
function finishGuided(r,p,qid,now=Date.now()){checkGuided(r,p,qid,now);if(!p.earned.has(qid))fail('請先完成數學任務');const w=stage(r,qid),m=spec(qid);if(m.kind==='graduation'||w.contributors.has(p.id))return false;w.operations.add(p.id);w.contributors.add(p.id);p.score+=3;if(m.kind==='vault'){for(const c of assigned(r,p))w.clues.add(c.j);}
if(m.kind==='boss'){w.hits.add(p.id);const target=done(r,w)?m.budget:Math.floor(m.budget*w.hits.size/Math.max(1,r.players.length));w.damage=Math.min(m.budget,Math.max(w.damage,target));}w.flash++;return true;}
function report(r,qid){const [l,s]=qid.split('-');const keys=Object.keys(r.worlds||{}).filter(k=>k.startsWith(l+'-'+s+'-'));return keys.filter(k=>done(r,r.worlds[k])).length;}

function assigned(r,p){const i=r.players.indexOf(p),n=r.players.length;return clues.map((text,j)=>({text,j})).filter(x=>x.j%n===i);}
function snapshot(r,p,t,qid){const w=stage(r,qid),mission=spec(qid);const clock=Date.now();const players=r.players.map(x=>{const s=init(x);advance(s,clock);return {id:x.id,name:x.name,slot:s.role,x:s.x,y:s.y,route:s.route?{points:s.route.points,elapsed:Math.max(0,clock-s.route.start)}:null,scarf:s.scarf,contributed:w.contributors.has(x.id),operated:w.operations.has(x.id),hit:w.hits.has(x.id),awards:s.awards,treasures:s.treasures,correct:x.earned.size}});const s=p&&init(p);return {qid,me:p?.id,teacher:t,players,stageComplete:report(r,qid),required:r.players.length,done:done(r,w),assisted:w.assisted,earned:!!p?.earned.has(qid),score:p?.score,pass:s?.pass||0,scarf:!!s?.scarf,mission,album:[...w.album],clues:[...w.clues].sort().map(i=>clues[i]),myClues:p?assigned(r,p):[],bossHP:hp(r),damage:w.damage,flash:w.flash,claimed:!!p&&w.claimed.has(p.id),skillUsed:!!s?.skills.has(qid.split('-').slice(0,2).join('-')),roles,awards,graduated:mission.kind==='graduation'&&!!s?.awards.length,ready:!!p&&w.operations.has(p.id)};}
function operate(r,p,t,b,qid,now=Date.now()){
 if(b.qid!==qid)fail('任務已切換，請重新操作');
 const w=stage(r,qid),m=spec(qid);
 if(b.action==='assist'){if(!t)fail('沒有教師權限',403);if(m.kind==='boss'&&!r.solved?.has(qid))fail('請先判定本題通過');w.assisted=true;if(m.kind==='boss'){w.damage=m.budget;w.flash++;}return true;}
 if(b.action==='resetPosition'){if(!t)fail('沒有教師權限',403);const x=r.players.find(x=>x.id===b.target);if(!x)fail('請選擇學生');const s=init(x);s.x=100+x.slot*50;s.y=320;s.last=0;s.route=null;return true;}
 if(b.action==='bossHP'){if(!t)fail('沒有教師權限',403);if(!Number.isInteger(b.hp)||b.hp<0||b.hp>120)fail('血量須為 0 至 120 的整數');r.bossStart=b.hp+Object.values(r.worlds||{}).reduce((n,w)=>n+w.damage,0);return true;}
 if(b.action==='award'){if(!t)fail('沒有教師權限',403);if(m.kind!=='graduation')fail('請先進入畢業典禮');const x=r.players.find(x=>x.id===b.target);if(!x||!awards.includes(b.title))fail('請選擇特務與徽章');const s=init(x);if(!s.awards.includes(b.title))s.awards.push(b.title);return true;}
 if(!p)fail('學生操作限定',403);
 const s=init(p);advance(s,now);
 if(b.action==='guidedFinish')return finishGuided(r,p,qid,now);
 if(b.action==='walk'){if(!Number.isFinite(b.x)||!Number.isFinite(b.y))fail('位置格式錯誤');const points=motion.path(s,{x:b.x,y:b.y},done(r,w));s.route=points.length>1?{points,start:now}:null;return false;}
 if(b.action==='stop'){s.route=null;return false;}
 if(b.action==='role'){if(!/^[01]-0-\d+$/.test(qid))fail('報到時才能選擇角色');if(!Number.isInteger(b.role)||b.role<0||b.role>3)fail('角色不存在');s.role=b.role;return true;}
 if(b.action==='move'){
   s.route=null;if(!Number.isFinite(b.x)||!Number.isFinite(b.y))fail('位置格式錯誤');
   const x=Math.max(30,Math.min(770,b.x)),y=Math.max(38,Math.min(380,b.y));
   const dt=s.last?Math.max(0,Math.min(.5,(now-s.last)/1000)):.15;
   s.last=now;const d=distance(s,{x,y}),step=Math.min(d,dt*200);
   if(d>0){let nx=s.x+(x-s.x)*step/d,ny=s.y+(y-s.y)*step/d;
     if(!done(r,w)&&nx>610)nx=Math.min(nx,610);
     s.x=nx;s.y=ny;}return false;
 }
 if(b.action==='operate'){
   if(distance(s,stations.mission)>76)fail('請先走到任務機關旁');
   const q=Number(qid.split('-')[2]);const v=b.values;
   const match=a=>Array.isArray(v)&&v.length===a.length&&a.every((n,i)=>typeof v[i]==='number'&&v[i]===n);
   if(m.kind==='boss'&&m.fields){const s=Number(qid.split('-')[1]);const expected=s===3?(q===0?[62.8,60.8]:[90,314]):s===4?(q===0?[8,3]:[36000,36]):q===0?[1570,25]:[12,20];if(!match(expected))fail('機關資料不符，請檢查中間步驟');}
   else if(m.kind==='pattern'){if(!match([q===0?19:42]))fail('發電量不符，重新觀察數列');}
   else if(m.kind==='bridge'){if(!match(q===2?[10,31]:[25,76]))fail('橋梁格數或火柴棒數不符');}
   else if(m.kind==='fish'){const a=[[3,15,5],[6,38,26],[24,50],[1250,50,25]][q];if(!match(a))fail('實驗結果不符，檢查移動前後的數量');}
   else if(m.kind==='outfit'){if(!Array.isArray(v)||v.length!==m.options.length||!m.options.every((opts,i)=>opts.includes(v[i])))fail('穿搭格式錯誤');if(q===1&&v[0]==='紅'&&v[1]==='黑')fail('客人禁止紅上衣搭黑褲');const k=v.join('・');if(w.album.has(k))fail('隊友已登記這套，換一個組合');w.album.add(k);}
   else if(m.kind==='vault'){const available=assigned(r,p);if(!available.length)fail('你的任務是協助隊友推理');for(const c of available)w.clues.add(c.j);}
   else fail('此關不需要額外操作');
   w.operations.add(p.id);return true;
 }
 if(b.action==='relay'||b.action==='attack'){
   if(distance(s,stations.mission)>76)fail('請先走到能量祭壇旁');
   if(!p.earned.has(qid))fail('先完成本題數學任務，才可注入能量');
   if(['pattern','bridge','fish','outfit'].includes(m.kind)&&!w.operations.has(p.id))fail('請先完成本關操作機關');
   if(m.kind==='boss'&&m.fields&&!w.operations.has(p.id))fail('請先完成戰鬥機關操作');
   if(m.kind==='vault'&&w.clues.size!==3)fail('先由小隊蒐集全部三張線索');
   if(w.contributors.has(p.id))fail('你已注入本題能量');
   if(b.action==='attack'&&m.kind!=='boss')fail('此關沒有 Boss');
   if(m.kind==='boss'&&b.action!=='attack')fail('請使用攻擊技能');
   w.contributors.add(p.id);p.score+=3;
   if(m.kind==='boss'){w.hits.add(p.id);const n=r.players.length;const target=done(r,w)?m.budget:Math.floor(m.budget*w.hits.size/Math.max(1,n));w.damage=Math.min(m.budget,Math.max(w.damage,target));w.flash++;}
   return true;
 }
 if(b.action==='treasure'){if(!done(r,w)||distance(s,stations.treasure)>75)fail('先合作開通通道並靠近寶箱');if(w.claimed.has(p.id))fail('本題寶箱已領取');w.claimed.add(p.id);p.score+=4;s.treasures++;return true;}
 if(b.action==='skill'){const key=qid.split('-').slice(0,2).join('-');if(s.skills.has(key))fail('本關技能已使用');
   if(s.role===0){p.score+=3;}
   else if(s.role===1){if(s.pass>=3)fail('傳送券已滿');s.pass++;}
   else if(s.role===2){s.x=470;s.y=165;s.last=now;s.route=null;s.route=null;}
   else{const x=r.players.length===1?p:r.players.find(x=>x.id===b.target);if(!x||(x===p&&r.players.length>1))fail('請選擇一位隊友');const y=init(x);if(y.pass>=3)fail('隊友傳送券已滿');y.pass++;}
   s.skills.add(key);return true;
 }
 if(b.action==='buy'){
   if(distance(s,stations.shop)>76)fail('請先走到魚乾商店旁');
   if(b.item==='scarf'){if(s.scarf)fail('已擁有圍巾');if(p.score<12)fail('魚乾不足');p.score-=12;s.scarf=true;}
   else if(b.item==='pass'){if(s.pass>=3)fail('最多持有三張傳送券');if(p.score<6)fail('魚乾不足');p.score-=6;s.pass++;}
   else fail('商品不存在');return true;
 }
 if(b.action==='teleport'){if(s.pass<1)fail('沒有傳送券');s.pass--;s.x=470;s.y=165;s.last=now;return true;}
 fail('未知冒險操作');
}
module.exports={snapshot,operate,spec,enter,checkGuided,finishGuided,advance};
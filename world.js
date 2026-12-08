'use strict';
const stations={mission:{x:470,y:110},shop:{x:100,y:105},gate:{x:470,y:335}};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
function init(p){return p.world||(p.world={x:100+p.slot*50,y:320,last:0,pass:0,scarf:false});}
function stage(r,qid){r.worlds||=Object.create(null);return r.worlds[qid]||(r.worlds[qid]={contributors:new Set(),assisted:false});}
function snapshot(r,p,t,qid){const w=stage(r,qid);const players=r.players.map(x=>{const s=init(x);return {id:x.id,name:x.name,slot:x.slot,x:Math.round(s.x),y:Math.round(s.y),scarf:s.scarf,contributed:w.contributors.has(x.id)}});return {qid,me:p?.id,teacher:t,players,required:r.players.length,done:w.assisted||(players.length>0&&players.every(x=>x.contributed)),assisted:w.assisted,earned:!!p?.earned.has(qid),score:p?.score,pass:p?init(p).pass:0,scarf:p?init(p).scarf:false};}
function operate(r,p,t,b,qid,now=Date.now()){
 if(b.qid!==qid)fail('任務已切換，請重新操作');
 const w=stage(r,qid);
 if(b.action==='assist'){if(!t)fail('沒有教師權限',403);w.assisted=true;return true;}
 if(!p)fail('學生操作限定',403);
 const s=init(p);
 if(b.action==='move'){
   if(!Number.isFinite(b.x)||!Number.isFinite(b.y))fail('位置格式錯誤');
   const x=Math.max(30,Math.min(770,b.x)),y=Math.max(38,Math.min(380,b.y));
   const dt=s.last?Math.max(0,Math.min(.5,(now-s.last)/1000)):.15;
   s.last=now;const d=distance(s,{x,y}),step=Math.min(d,dt*200);
   if(d>0){s.x+=(x-s.x)*step/d;s.y+=(y-s.y)*step/d;}return false;
 }
 if(b.action==='relay'){
   if(distance(s,stations.mission)>76)fail('請先走到能量祭壇旁');
   if(!p.earned.has(qid))fail('先完成本題數學任務，才可注入能量');
   if(w.contributors.has(p.id))fail('你已注入本題能量');
   w.contributors.add(p.id);p.score+=3;return true;
 }
 if(b.action==='buy'){
   if(distance(s,stations.shop)>76)fail('請先走到魚乾商店旁');
   if(b.item==='scarf'){if(s.scarf)fail('已擁有圍巾');if(p.score<12)fail('魚乾不足');p.score-=12;s.scarf=true;}
   else if(b.item==='pass'){if(s.pass>=3)fail('最多持有三張傳送券');if(p.score<6)fail('魚乾不足');p.score-=6;s.pass++;}
   else fail('商品不存在');return true;
 }
 if(b.action==='teleport'){if(s.pass<1)fail('沒有傳送券');s.pass--;s.x=stations.mission.x;s.y=stations.mission.y+55;s.last=now;return true;}
 fail('未知冒險操作');
}
module.exports={snapshot,operate};
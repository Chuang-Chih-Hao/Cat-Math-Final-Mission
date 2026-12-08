'use strict';
const {randomBytes}=require('node:crypto');
const rooms=new Map(), token=()=>randomBytes(24).toString('hex'), subjects=['國語','英語','數學','自然','社會','其他'];
const blank=()=>({stars:0,skill:'',hard:'',subjects:[],other:'',submitted:false,updated:0});
function clean(x){x=x&&typeof x==='object'?x:{};return {stars:Number.isInteger(x.stars)&&x.stars>=0&&x.stars<=5?x.stars:0,skill:String(x.skill??'').slice(0,1500),hard:String(x.hard??'').slice(0,1500),subjects:subjects.filter(s=>Array.isArray(x.subjects)&&x.subjects.includes(s)),other:String(x.other??'').slice(0,500),submitted:x.submitted===true,updated:Date.now()}}
function fail(message,status){throw Object.assign(new Error(message),{status})}
function create(initial){const now=Date.now();for(const [id,r] of rooms)if(now-r.touched>7*86400000)rooms.delete(id);if(rooms.size>=200)fail('回饋房間已滿，請稍後再試',503);const id=token(),teacher=token(),students=Array.from({length:4},token);const r={teacher,students,rows:Array.from({length:4},(_,i)=>Array.isArray(initial)&&initial[i]?clean(initial[i]):blank()),touched:now};rooms.set(id,r);return {id,teacher,students}}
function access(id,credential){const r=rooms.get(String(id||''));if(!r)fail('回饋房間已失效，請聯絡老師',404);const teacher=credential===r.teacher,slot=r.students.indexOf(credential);if(!teacher&&slot<0)fail('沒有回饋房間權限',403);r.touched=Date.now();return {r,teacher,slot}}
function state(id,credential){const {r,teacher,slot}=access(id,credential);return teacher?{role:'teacher',rows:r.rows}:{role:'student',slot,row:r.rows[slot]}}
function save(id,credential,data){const {r,teacher,slot}=access(id,credential);if(teacher)fail('請使用學生專屬連結填寫',403);const next=clean(data);if(next.submitted&&(!next.stars||!next.skill.trim()||!next.hard.trim()||!next.subjects.length))fail('請填寫星等、技能、困難點及至少一門科目',400);r.rows[slot]=next;return {role:'student',slot,row:next}}
module.exports={create,state,save};

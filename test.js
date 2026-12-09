const {test}=require('node:test'),assert=require('node:assert/strict');const {server,lessons}=require('./server');
test('1 teacher + 4 students: join, drawing, permissions, answers, progress, reconnect',async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;async function req(p,b,t){const h={};if(t)h.Authorization='Bearer '+t;if(b!==undefined)h['Content-Type']='application/json';const r=await fetch(base+p,{method:b===undefined?'GET':'POST',headers:h,body:b===undefined?undefined:JSON.stringify(b)});return {status:r.status,data:await r.json()}}try{assert.equal((await req('/health')).data.ok,true);const page=await fetch(base+'/presentation');assert.equal(page.status,200);assert.match(page.headers.get('content-type'),/text\/html/);const presentation=await page.text();assert.match(presentation,/115-116年 AI Di\+實驗方案/);assert.match(presentation,/data:image\/webp;base64,/);const originalLogo=Buffer.from(presentation.match(/const LOGO='data:image\/webp;base64,([^']+)'/)[1],'base64');assert.equal(originalLogo.length,15948);assert.equal(require('node:crypto').createHash('sha256').update(originalLogo).digest('hex'),'812f05ed8f5da163552009462287553a6cebd818246e8aab914cfb42f966d83a');assert.match(presentation,/結尾回饋/);assert.match(presentation,/有緣下次再見/);assert.match(presentation,/data-star/);assert.match(presentation,/noindex,nofollow/);assert.match(presentation,/瑞峰國小/);assert.doesNotMatch(presentation,/id="editNames"/);assert.match(presentation,/cat-family/);assert.match(presentation,/presentation-version" content="4.0"/);assert.doesNotMatch(presentation,/linearGradient id="fur-/);const catAsset=await fetch(base+'/presentation-cats.webp');assert.equal(catAsset.status,200);assert.equal(catAsset.headers.get('content-type'),'image/webp');assert.equal(require('node:crypto').createHash('sha256').update(Buffer.from(await catAsset.arrayBuffer())).digest('hex'),'33a6cba51782d77076f7ece5d4f78fa05ec43051e8484bee54edc616b8500a84');const sync=await fetch(base+'/presentation-sync.js');assert.equal(sync.status,200);new (require('node:vm').Script)(await sync.text(),{filename:'presentation-sync.js'});const script=presentation.match(/<script>([\s\S]*?)<\/script>/)[1];new (require('node:vm').Script)(script,{filename:'presentation.html'});assert.equal((await fetch(base+'/presentation/')).status,200);for(const route of ['/','/teacher','/student','/world.js'])assert.equal((await fetch(base+route)).status,200);const made=await req('/api/feedback/create',{});assert.equal(made.status,201);const room=made.data;assert.equal(room.students.length,4);const fp='/api/feedback/state?id='+room.id;assert.equal((await req(fp,undefined,'wrong')).status,403);for(let i=0;i<4;i++){const own=await req(fp,undefined,room.students[i]);assert.equal(own.data.slot,i);assert.equal(own.data.rows,undefined);const saved=await req('/api/feedback/save',{id:room.id,data:{stars:i+1,skill:'技能'+i,hard:'困難'+i,subjects:['數學'],submitted:true}},room.students[i]);assert.equal(saved.status,200)}const all=await req(fp,undefined,room.teacher);assert.equal(all.data.rows.length,4);assert.deepEqual(all.data.rows.map(x=>x.stars),[1,2,3,4]);assert.equal(all.data.rows[3].skill,'技能3');assert.equal((await req('/api/feedback/save',{id:room.id,data:{stars:5}},room.teacher)).status,403);assert.equal((await req('/api/feedback/save',{id:room.id,data:{submitted:true}},room.students[0])).status,400);const recovered=await req('/api/feedback/create',{initial:all.data.rows});assert.equal((await req('/api/feedback/state?id='+recovered.data.id,undefined,recovered.data.teacher)).data.rows[2].skill,'技能2');const {data:t}=await req('/api/create',{});const students=[];for(let i=0;i<4;i++){const x=await req('/api/join',{code:t.code,name:'貓'+i});assert.equal(x.status,201);students.push(x.data)}assert.equal((await req('/api/join',{code:t.code,name:'第五人'})).status,409);const st=()=>req('/api/state?code='+t.code,undefined,t.token);const pstate=p=>req('/api/state?code='+t.code,undefined,p.token);const a=(p,action,extra={})=>req('/api/action',{code:t.code,action,...extra},p.token);assert.equal((await st()).data.players.length,4);const v=(await pstate(students[0])).data;assert.equal(v.question.answer,undefined);assert.equal((await a(students[0],'navigate',{lesson:1,stage:1,q:0})).status,403);const line={id:'test-1',color:'#513c32',size:3,points:[{x:.1,y:.2},{x:.4,y:.6}]};assert.equal((await a(students[0],'stroke',{qid:v.qid,stroke:line})).status,200);assert.equal((await st()).data.players[0].board[0].id,'test-1');assert.equal((await pstate(students[1])).data.board.length,0);await a(students[1],'stroke',{qid:v.qid,shared:true,stroke:{...line,id:'shared-1'}});assert.equal((await pstate(students[3])).data.shared.length,1);await a(students[0],'answer',{qid:v.qid,answer:12});await a(students[0],'answer',{qid:v.qid,answer:12});assert.equal((await st()).data.players[0].score,10);assert.equal((await a(students[0],'loot',{qid:v.qid,choice:'fish'})).status,200);assert.equal((await a(students[0],'loot',{qid:v.qid,choice:'fish'})).status,400);assert.equal((await st()).data.players[0].score,15);const before=(await st()).data.version;const waiting=req('/api/state?code='+t.code+'&since='+before,undefined,t.token);await a(students[2],'help');assert.ok((await waiting).data.version>before);assert.equal((await st()).data.players[2].help,true);await a(t,'hint',{target:(await st()).data.players[2].id,text:'test'});assert.match((await pstate(students[2])).data.players[2].feedback,/test/);await a(t,'navigate',{lesson:1,stage:1,q:0});await a(t,'timer');assert.equal((await st()).data.running,true);await a(t,'timer');assert.equal((await st()).data.running,false);await a(students[1],'answer',{qid:'1-1-0',answer:12});await a(t,'navigate',{lesson:1,stage:1,q:1});assert.match((await pstate(students[0])).data.previous,/36 條魚/);await a(students[3],'answer',{qid:'1-1-1',answer:72});assert.equal((await st()).data.hp,100);await a(t,'reveal');assert.equal((await pstate(students[0])).data.question.answer,72);await a(t,'navigate',{lesson:0,stage:0,q:0});assert.equal((await pstate(students[0])).data.board[0].id,'test-1');assert.equal((await st()).data.shared[0].id,'shared-1');assert.equal((await req('/api/state?code='+t.code,undefined,'wrong')).status,403);assert.deepEqual(lessons.map(l=>l.reduce((a,s)=>a+s.minutes,0)),[40,40]);assert.equal(lessons[1].reduce((a,s)=>a+s.damage,0),120);assert.equal(lessons[0].filter(s=>s.key).length,4);console.log('Questions:',lessons.flatMap(l=>l.flatMap(s=>s.questions)).length)}finally{await new Promise(r=>server.close(r))}});

test('shared world: movement, permission, balance, relay and teacher assist',()=>{
 const {operate,snapshot}=require('./world'),r={players:[{id:'a',name:'A',slot:0,score:20,earned:new Set(['q'])},{id:'b',name:'B',slot:1,score:0,earned:new Set()}]},[a,b]=r.players;
 assert.throws(()=>operate(r,a,false,{qid:'q',action:'relay'},'q'),/祭壇/);
 assert.throws(()=>operate(r,a,false,{qid:'q',action:'assist'},'q'),/權限/);
 assert.throws(()=>operate(r,a,false,{qid:'old',action:'move',x:400,y:100},'q'),/切換/);
 operate(r,a,false,{qid:'q',action:'move',x:470,y:110},'q',1000);
 assert.ok(snapshot(r,a,false,'q').players[0].x<140);
 for(let i=1;i<=20;i++)operate(r,a,false,{qid:'q',action:'move',x:100,y:105},'q',1000+i*250);
 operate(r,a,false,{qid:'q',action:'buy',item:'pass'},'q');assert.equal(a.score,14);
 operate(r,a,false,{qid:'q',action:'buy',item:'scarf'},'q');assert.equal(a.score,2);
 assert.throws(()=>operate(r,a,false,{qid:'q',action:'buy',item:'pass'},'q'),/不足/);
 operate(r,a,false,{qid:'q',action:'teleport'},'q');assert.equal(snapshot(r,a,false,'q').pass,0);
 operate(r,a,false,{qid:'q',action:'relay'},'q');assert.equal(a.score,5);
 assert.throws(()=>operate(r,a,false,{qid:'q',action:'relay'},'q'),/已注入/);
 assert.equal(snapshot(r,a,false,'q').done,false);
 operate(r,null,true,{qid:'q',action:'assist'},'q');assert.equal(snapshot(r,a,false,'q').done,true);
 assert.equal(snapshot(r,a,false,'next').done,false);
});

test('v2.2 math mechanisms, gate, real attack and graduation',()=>{
 const {operate,snapshot}=require('./world'),p={id:'a',name:'A',slot:0,score:0,earned:new Set(['0-1-2','1-1-0'])},r={players:[p],solved:new Set(['1-1-0'])};let now=1000;
 const a=(qid,action,x={})=>operate(r,p,false,{qid,action,...x},qid,now+=250);
 const t=(qid,action,x={})=>operate(r,null,true,{qid,action,...x},qid,now+=250);
 for(let i=0;i<30;i++)a('0-1-2','move',{x:470,y:110});
 assert.throws(()=>a('0-1-2','relay'),/機關/);
 assert.throws(()=>a('0-1-2','operate',{values:[10,30]}),/不符/);
 a('0-1-2','operate',{values:[10,31]});a('0-1-2','relay');
 assert.equal(snapshot(r,p,false,'0-1-2').done,true);
 for(let i=0;i<30;i++)a('0-1-2','move',{x:700,y:105});
 a('0-1-2','treasure');assert.equal(p.score,7);assert.throws(()=>a('0-1-2','treasure'),/已領取/);
 for(let i=0;i<30;i++)a('0-2-1','move',{x:470,y:110});
 assert.throws(()=>a('0-2-1','operate',{values:['紅','黑','白']}),/禁止/);
 a('0-2-1','operate',{values:['紅','灰','白']});assert.throws(()=>a('0-2-1','operate',{values:['紅','灰','白']}),/已登記/);
 a('0-3-0','operate',{values:[3,15,5]});a('0-4-0','operate');assert.equal(snapshot(r,p,false,'0-4-0').clues.length,3);
 assert.equal(snapshot(r,p,false,'1-1-0').bossHP,120);a('1-1-0','attack');assert.equal(snapshot(r,p,false,'1-1-0').bossHP,110);
 assert.throws(()=>a('1-1-0','attack'),/已注入/);t('1-1-0','assist');assert.equal(snapshot(r,p,false,'1-1-0').bossHP,110);
 assert.throws(()=>a('1-6-0','award',{target:'a',title:'最佳合作夥伴'}),/權限/);t('1-6-0','award',{target:'a',title:'最佳合作夥伴'});assert.equal(snapshot(r,p,false,'1-6-0').graduated,true);
});

test('browser source syntax and critical classroom guardrails',()=>{
 const fs=require('node:fs'),vm=require('node:vm');for(const file of ['app.js','game.js','world.js'])new vm.Script(fs.readFileSync(require('node:path').join(__dirname,'public',file),'utf8'),{filename:file});
 const {operate,snapshot,enter}=require('./world');const p={id:'p',name:'P',slot:3,score:0,earned:new Set()},r={players:[p],solved:new Set()};
 assert.throws(()=>operate(r,null,true,{action:'assist',qid:'1-1-0'},'1-1-0'),/通過/);assert.equal(snapshot(r,p,false,'1-1-0').done,false);
 operate(r,p,false,{action:'skill',qid:'0-0-0'},'0-0-0');assert.equal(snapshot(r,p,false,'0-0-0').pass,1);
 operate(r,p,false,{action:'role',qid:'0-0-0',role:0},'0-0-0');assert.equal(snapshot(r,p,false,'0-0-0').players[0].slot,0);
 p.world.x=720;enter(r,'0-1-0');assert.ok(p.world.x<610);
 assert.throws(()=>operate(r,p,false,{action:'bossHP',qid:'1-1-0',hp:0},'1-1-0'),/權限/);
 operate(r,null,true,{action:'bossHP',qid:'1-1-0',hp:90},'1-1-0');assert.equal(snapshot(r,p,false,'1-1-0').bossHP,90);
});

test('all ten combat tasks with four contributors and full 120 HP',()=>{
 const {operate,snapshot}=require('./world'),ps=Array.from({length:4},(_,i)=>({id:String(i),name:'Cat'+i,slot:i,score:0,earned:new Set()})),r={players:ps,solved:new Set()};let now=1000;
 for(let stage=1;stage<=5;stage++)for(let q=0;q<2;q++){
 const qid='1-'+stage+'-'+q;r.solved.add(qid);
 for(const p of ps){p.earned.add(qid);for(let i=0;i<30;i++)operate(r,p,false,{qid,action:'move',x:470,y:110},qid,now+=250);
 if(stage>=3){const values=stage===3?(q===0?[62.8,60.8]:[90,314]):stage===4?(q===0?[8,3]:[36000,36]):q===0?[1570,25]:[12,20];operate(r,p,false,{qid,action:'operate',values},qid,now+=250);}
 operate(r,p,false,{qid,action:'attack'},qid,now+=250);}
 assert.equal(snapshot(r,ps[0],false,qid).done,true);
 }
 assert.equal(snapshot(r,ps[0],false,'1-5-1').bossHP,0);
});

test('mission-first interface preserves existing entry points and shared character art',()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),read=p=>fs.readFileSync(path.join(__dirname,'public',p),'utf8');
 new vm.Script(read('cat-art.js'));new vm.Script(read('app.js'));new vm.Script(read('world.js'));new vm.Script(read('game.js'));
 const h=read('index.html');for(const id of ['questHUD','questTitle','questSteps','questGo','questInstruction','missionConsole','answerForm','board','teacherControl','worldMap'])assert.ok(h.includes('id="'+id+'"'),id);
 assert.ok(!h.includes('😺 🐈‍⬛ 😸 🐱'));assert.ok(h.includes('/cat-art.js?v=25'));
 assert.ok(read('world.js').includes('window.CatArt.art'));assert.ok(read('app.js').includes('window.CatArt.portrait'));
});

test('continuous motion route, boundary, redirected destination and single guided mission completion',()=>{
 const motion=require('./public/motion'),{operate,advance,checkGuided,finishGuided,snapshot}=require('./world');
 const locked=motion.path({x:300,y:320},{x:750,y:105},false);assert.equal(locked.at(-1).x,590);
 const open=motion.path({x:470,y:165},{x:700,y:105},true);assert.ok(open.some(p=>p.y===320));
 const mid=motion.sample([{x:0,y:0},{x:180,y:0}],500);assert.equal(mid.x,90);assert.equal(mid.moving,true);assert.equal(motion.sample([{x:0,y:0},{x:180,y:0}],1000).moving,false);
 const p={id:'p',name:'P',slot:0,score:10,earned:new Set(['0-1-2','1-1-0'])},r={players:[p],solved:new Set(['0-1-2','1-1-0'])},q='0-1-2',now=1000;
 assert.throws(()=>checkGuided(r,p,q,now),/工作站/);
 operate(r,p,false,{qid:q,action:'walk',x:470,y:165},q,now);advance(p.world,now+500);assert.ok(p.world.x>100&&p.world.x<470);
 operate(r,p,false,{qid:q,action:'walk',x:470,y:165},q,now+500);advance(p.world,now+5000);assert.equal(p.world.x,470);assert.equal(p.world.route,null);
 assert.equal(finishGuided(r,p,q,now+5000),true);assert.equal(finishGuided(r,p,q,now+5001),false);assert.equal(p.score,13);assert.equal(snapshot(r,p,false,q).done,true);
 assert.equal(finishGuided(r,p,'1-1-0',now+6000),true);assert.equal(snapshot(r,p,false,'1-1-0').bossHP,110);
 const fs=require('node:fs'),vm=require('node:vm');new vm.Script(fs.readFileSync(require('node:path').join(__dirname,'public/motion.js'),'utf8'));
});

test('guided answer integrates with real HTTP room state and rejects duplicate reward',async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 async function call(path,body,token){const r=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
 try{const teacher=(await call('/api/create',{})).data,p=(await call('/api/join',{code:teacher.code,name:'測試貓'})).data,qid='0-0-0',answer={code:teacher.code,action:'answer',qid,answer:12,guided:true};
 assert.equal((await call('/api/action',answer,p.token)).status,400);
 // Teacher cannot move a student via a student action; student can walk or teleport with a purchased pass.
 assert.equal((await call('/api/world',{code:teacher.code,action:'walk',qid,x:470,y:165},teacher.token)).status,403);
 assert.equal((await call('/api/world',{code:teacher.code,action:'walk',qid,x:470,y:165},p.token)).status,200);
 await new Promise(r=>setTimeout(r,2500));
 assert.equal((await call('/api/action',answer,p.token)).status,200);
 const w=(await call('/api/world?code='+teacher.code,undefined,p.token)).data;assert.equal(w.done,true);assert.equal(w.score,13);
 assert.equal((await call('/api/action',answer,p.token)).status,200);
 const again=(await call('/api/world?code='+teacher.code,undefined,p.token)).data;assert.equal(again.score,13);
 }finally{await new Promise(resolve=>server.close(resolve));}
});

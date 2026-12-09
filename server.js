const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const lessons=require('./questions');
const world=require('./world');
const feedback=require('./feedback');
const waiters=new Map();
function notify(r){for(const wake of waiters.get(r.code)||[])wake();}
const rooms=new Map(),token=()=>crypto.randomBytes(24).toString('hex'), now=()=>Date.now();
const names=['橘貓','黑貓','虎斑','白貓'], faces=['😺','🐈‍⬛','😸','🐱'];
const catalog=lessons.map(l=>l.map(({name,minutes,icon,damage,key,questions})=>({name,minutes,icon,damage,key,count:questions.length})));
const active=r=>lessons[r.lesson][r.stage], question=r=>active(r).questions[r.q], qid=r=>`${r.lesson}-${r.stage}-${r.q}`;
const remain=r=>Math.max(0,r.end?Math.ceil((r.end-now())/1000):r.remaining);
function createRoom(){let code;do{code=crypto.randomBytes(4).toString('hex').toUpperCase()}while(rooms.has(code));const r={code,teacher:token(),players:[],lesson:0,stage:0,q:0,remaining:300,end:0,solved:new Set(),boards:{},shared:{},logs:[],showSolution:false,notice:'歡迎加入貓咪特務局！',version:0,updated:now()};rooms.set(code,r);return r;}
function board(r,who,which=qid(r)){const k=which+':'+who;return r.boards[k]||(r.boards[k]=[])}
function progress(r){let keys=0,hp=120;lessons.forEach((l,li)=>l.forEach((s,si)=>{if(s.questions.every((_,i)=>r.solved.has(`${li}-${si}-${i}`))){if(s.key)keys++;hp-=s.damage}}));return {keys,hp};}
function view(r,p,teacher){const {answer,solution,...safe}=question(r);const players=r.players.map(x=>({id:x.id,name:x.name,face:x.face,role:x.world?.role??x.slot,scarf:!!x.world?.scarf,score:x.score,online:now()-x.last<10000,attempts:x.attempts,correct:x.correct,status:x.status,help:x.help,feedback:teacher||x===p?x.feedback:'',lastAnswer:teacher?x.lastAnswer:undefined,wardrobe:x.wardrobe,loot:x.loot||[],rewardReady:x===p&&x.earned.has(qid(r))&&!(x.claimed||new Set()).has(qid(r)),board:teacher?board(r,x.id):undefined}));return {code:r.code,teacher,me:p?.id,lesson:r.lesson,stage:r.stage,q:r.q,qid:qid(r),catalog,previous:r.q>0?active(r).questions[r.q-1].text:null,question:{...safe, ...(teacher||r.showSolution?{answer,solution}:{})},showSolution:r.showSolution,players,remaining:remain(r),running:!!r.end&&remain(r)>0,notice:r.notice,...progress(r),solved:[...r.solved],board:p?board(r,p.id):[],shared:board(r,'shared'),logs:teacher?r.logs.slice(-500):[],version:r.version};}
function parse(s){const a=String(s).trim().replace(/，|,/g,'').replace(/／/g,'/').replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296));if(!a)return NaN;const m=a.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);return m?Number(m[1])/Number(m[2]):Number(a);}
function award(r,p){r.solved.add(qid(r));if(!p)return;const k=qid(r);if(!p.earned.has(k)){p.earned.add(k);p.score+=10;return true;}return false;}
function log(r,p,a,result){r.logs.push({time:new Date().toISOString(),student:p?.name||'教師',lesson:r.lesson+1,stage:active(r).name,q:r.q+1,answer:String(a).slice(0,200),result});if(r.logs.length>2000)r.logs.shift();}
function error(msg,status=400){throw Object.assign(new Error(msg),{status})}
function strokeValue(s){if(!s||typeof s.id!=='string'||s.id.length>80||!Array.isArray(s.points)||s.points.length>2000)error('筆跡格式錯誤');return {id:s.id,shape:['line','circle'].includes(s.shape)?s.shape:'free',color:['#513c32','#d25754','#397caa','#338767','#8658ad'].includes(s.color)?s.color:'#513c32',size:Math.max(1,Math.min(35,Number(s.size)||3)),erase:!!s.erase,points:s.points.map(p=>({x:Math.max(0,Math.min(1,Number(p.x)||0)),y:Math.max(0,Math.min(1,Number(p.y)||0))}))};}
function action(r,p,t,b){const a=b.action;const who=b.shared?'shared':p?.id;const target=r.players.find(x=>x.id===b.target);if(['stroke','undo','clear'].includes(a)){if(!who)error('請選擇白板');if(b.qid!==qid(r))error('題目已切換');const arr=board(r,who);if(a==='stroke'){const s=strokeValue(b.stroke),i=arr.findIndex(x=>x.id===s.id);s.owner=p?.id||'teacher';if(i>=0&&arr[i].owner!==s.owner)error('不可修改他人筆跡',403);if(i>=0)arr[i]=s;else{if(arr.length>=400)error('白板筆畫已滿，請清空');arr.push(s)}}else if(a==='undo'){if(b.shared&&p){const i=arr.findLastIndex(x=>x.owner===p.id);if(i>=0)arr.splice(i,1)}else arr.pop()}else{if(b.shared&&p){for(let i=arr.length-1;i>=0;i--)if(arr[i].owner===p.id)arr.splice(i,1)}else arr.length=0}if(p)p.status='解題中';}
else if(a==='answer'){if(!p)error('教師請用判定通過');if(b.qid!==qid(r))error('題目已切換');const n=parse(b.answer);if(!Number.isFinite(n))error('請輸入數字、小數或分數');if(b.guided===true)world.checkGuided(r,p,qid(r));p.attempts++;p.lastAnswer=String(b.answer).slice(0,100);const ok=Math.abs(n-question(r).answer)<1e-7;if(ok){const first=award(r,p);if(first)p.correct++;p.feedback=first?'🐟 答對了！本題首次通過 +10 魚乾':'🐟 答對了！本題已領過魚乾';p.status='已完成';if(b.guided===true&&world.finishGuided(r,p,qid(r)))p.feedback='任務成功！你的數學成果已加入小隊進度。'+(first?' +13 魚乾':' +3 魚乾');}else{p.feedback='🐾 再檢查算式或單位，試一次！';p.status='需修正'}log(r,p,b.answer,ok?'正確':'錯誤');}
else if(a==='help'){if(!p)error('學生功能');p.help=true;p.status='請求提示';p.feedback='已通知老師。也可以看本題提示。';}
else if(a==='loot'){if(!p||b.qid!==qid(r)||!p.earned.has(qid(r)))error('請先完成本題');p.claimed||=new Set();p.loot||=[];if(p.claimed.has(qid(r)))error('本題已領取寶箱');const items={fish:'🐟 魚乾 +5',gem:'💎 特務寶石',badge:'🐾 勇氣徽章'};if(!Object.hasOwn(items,b.choice))error('無效寶箱');p.claimed.add(qid(r));p.loot.push(items[b.choice]);if(b.choice==='fish')p.score+=5;p.feedback='獲得 '+items[b.choice];}
else if(a==='wardrobe'){if(!p)error('學生功能');const cat={hat:['無','🎩','👑','🎓'],shirt:['紅','藍','黃','綠'],pants:['黑','灰','白'],shoes:['白','棕']};if(!cat[b.item]?.includes(b.value))error('服裝不存在');p.wardrobe[b.item]=b.value;}
else {if(!t)error('沒有教師權限',403);switch(a){
case 'navigate':{const l=Number(b.lesson),s=Number(b.stage),q=Number(b.q);if(!lessons[l]?.[s]?.questions[q])error('關卡不存在');const changed=l!==r.lesson||s!==r.stage;r.lesson=l;r.stage=s;r.q=q;world.enter(r,qid(r));if(changed){r.remaining=active(r).minutes*60;r.end=0;}r.showSolution=false;r.players.forEach(x=>{x.help=false;x.status='等待作答';x.feedback='';x.lastAnswer=''});break;}
case 'timer':if(r.end&&remain(r)>0){r.remaining=remain(r);r.end=0}else{r.remaining=remain(r)||active(r).minutes*60;r.end=now()+r.remaining*1000}break;
case 'addTime':if(r.end&&remain(r)>0)r.end+=60000;else{r.remaining=remain(r)+60;r.end=0}break;
case 'resetTimer':r.remaining=active(r).minutes*60;r.end=0;break;
case 'reveal':r.showSolution=!r.showSolution;break;
case 'approve':award(r,target);if(target){target.status='已完成';target.feedback='老師判定通過。'}log(r,target,'教師判定','通過');break;
case 'bonus':if(!target)error('請選學生');if(!target.bonuses.has(qid(r))){target.bonuses.add(qid(r));target.score+=5;log(r,target,'解說','加5分')}break;
case 'hint':if(!target)error('請選學生');target.help=false;target.feedback='老師提示：'+String(b.text||question(r).hint).slice(0,300);break;
case 'notice':r.notice=String(b.text||'').slice(0,300);break;
case 'resetBoard':if(!target)error('請選學生');board(r,target.id).length=0;break;
case 'remove':if(!target)error('請選學生');r.players=r.players.filter(x=>x!==target);break;
default:error('未知操作');}}
r.version++;r.updated=now();notify(r);}
const files={'/':'index.html','/teacher':'index.html','/student':'index.html','/app.js':'app.js','/style.css':'style.css','/game.js':'game.js','/world.js':'world.js','/motion.js':'motion.js','/cat-art.js':'cat-art.js','/presentation':'presentation.html','/presentation/':'presentation.html','/presentation-sync.js':'presentation-sync.js','/presentation-cats.webp':'presentation-cats.webp'};
async function read(req){let s='';for await(const c of req){s+=c;if(s.length>300000)error('內容過大',413)}try{return JSON.parse(s||'{}')}catch{error('JSON 格式錯誤')}}
const send=(res,status,obj)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj));};
function auth(req,code){const r=rooms.get(String(code||'').toUpperCase());if(!r)error('房間不存在或已失效',404);const a=(req.headers.authorization||'').replace(/^Bearer /,'');const t=a===r.teacher,p=r.players.find(x=>x.token===a);if(!t&&!p)error('請重新加入房間',403);if(p)p.last=now();r.updated=now();return {r,t,p};}
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost');if(req.method==='GET'&&files[u.pathname]){const f=files[u.pathname],type=f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.webp')?'image/webp':'text/html';res.writeHead(200,{'Content-Type':type.startsWith('image/')?type:type+'; charset=utf-8','Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});return res.end(fs.readFileSync(path.join(__dirname,'public',f)))}
if(u.pathname==='/api/feedback/create'&&req.method==='POST'){const b=await read(req);return send(res,201,feedback.create(b.initial));}
if(u.pathname==='/api/feedback/state'&&req.method==='GET'){return send(res,200,feedback.state(u.searchParams.get('id'),(req.headers.authorization||'').replace(/^Bearer /,'')));}
if(u.pathname==='/api/feedback/save'&&req.method==='POST'){const b=await read(req);return send(res,200,feedback.save(b.id,(req.headers.authorization||'').replace(/^Bearer /,''),b.data));}
if(u.pathname==='/health')return send(res,200,{ok:true,version:'2.6.1'});
if(req.method==='POST'&&u.pathname==='/api/create'){if(rooms.size>=100)error('房間容量已滿',503);const r=createRoom();return send(res,201,{code:r.code,token:r.teacher,role:'teacher'});}
if(req.method==='POST'&&u.pathname==='/api/join'){const b=await read(req),r=rooms.get(String(b.code||'').toUpperCase());if(!r)error('房間不存在',404);if(r.players.length>=4)error('房間已滿（最多四位）',409);const name=String(b.name||'').trim().slice(0,20);if(!name)error('請輸入暱稱');const i=names.findIndex((_,i)=>!r.players.some(p=>p.slot===i));const p={id:token().slice(0,16),token:token(),slot:i,name,face:faces[i],score:0,attempts:0,correct:0,earned:new Set(),bonuses:new Set(),last:now(),status:'已加入',feedback:'',help:false,wardrobe:{hat:'無',shirt:'紅',pants:'黑',shoes:'白'}};r.players.push(p);r.version++;r.updated=now();notify(r);return send(res,201,{code:r.code,token:p.token,role:'student'});}
if(u.pathname==='/api/world'&&req.method==='GET'){const {r,p,t}=auth(req,u.searchParams.get('code'));return send(res,200,world.snapshot(r,p,t,qid(r)));}
if(u.pathname==='/api/world'&&req.method==='POST'){const b=await read(req),{r,p,t}=auth(req,b.code);if(world.operate(r,p,t,b,qid(r))){r.version++;notify(r);}return send(res,200,world.snapshot(r,p,t,qid(r)));}
if(u.pathname==='/api/state'&&req.method==='GET'){const {r,p,t}=auth(req,u.searchParams.get('code'));const since=u.searchParams.get('since');if(since!==null&&Number(since)===r.version){await new Promise(resolve=>{let set=waiters.get(r.code);if(!set){set=new Set();waiters.set(r.code,set)}let timeout;const done=()=>{clearTimeout(timeout);set.delete(done);if(!set.size)waiters.delete(r.code);res.off('close',done);resolve()};set.add(done);res.once('close',done);timeout=setTimeout(done,5000);});}if(res.destroyed)return; if(p&&!r.players.includes(p))return send(res,403,{error:'已離開房間'});return send(res,200,view(r,p,t));}
if(u.pathname==='/api/action'&&req.method==='POST'){const b=await read(req),{r,p,t}=auth(req,b.code);action(r,p,t,b);return send(res,200,{ok:true});}send(res,404,{error:'找不到頁面'});
}catch(e){if(!e.status)console.error(e);send(res,e.status||500,{error:e.status?e.message:'伺服器錯誤'});}});
const cleanup=setInterval(()=>{for(const [k,r] of rooms)if(now()-r.updated>4*3600000)rooms.delete(k)},60000);cleanup.unref();
if(require.main===module)server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('Cat Math ready'));
module.exports={server,lessons};

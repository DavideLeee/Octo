// Account-authenticated, outbound-only collaboration relay. No filesystem or shell RPC.
import {normalizeWorkflow,normalizeOverview} from '../src/workflow.mjs';
import {randomUUID,createHash} from 'node:crypto';
const hash=x=>createHash('sha256').update(String(x)).digest('hex');
const err=(message,status=400)=>Object.assign(Error(message),{status});
const check=(v,m,s)=>{if(!v)throw err(m,s);};
const txt=(v,n=4000)=>String(v??'').slice(0,n);
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{10,100}$/.test(v);
const commands=new Set(['chat','start','pause','restart','steer','end','resume','settings']);
export function relayRoutes(db,{now=Date.now,enabled=false}={}){
 db.exec(`CREATE TABLE IF NOT EXISTS relay_devices(id TEXT PRIMARY KEY,account TEXT NOT NULL,secret TEXT NOT NULL,name TEXT NOT NULL,seen INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS relay_projects(id TEXT PRIMARY KEY,owner TEXT NOT NULL,host TEXT NOT NULL,title TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1,snapshot TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 0,updated INTEGER NOT NULL,target TEXT);
 CREATE TABLE IF NOT EXISTS relay_members(project TEXT NOT NULL,account TEXT NOT NULL,accepted INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(project,account));
 CREATE TABLE IF NOT EXISTS relay_commands(id TEXT PRIMARY KEY,project TEXT NOT NULL,sender TEXT NOT NULL,action TEXT NOT NULL,text TEXT NOT NULL,status TEXT NOT NULL,created INTEGER NOT NULL,host TEXT,receipt TEXT);
 CREATE TABLE IF NOT EXISTS relay_history(project TEXT NOT NULL,seq INTEGER NOT NULL,message TEXT NOT NULL,PRIMARY KEY(project,seq));
 CREATE INDEX IF NOT EXISTS relay_queue ON relay_commands(project,status,created);
 CREATE INDEX IF NOT EXISTS relay_members_account ON relay_members(account,accepted);`);
 if(!db.prepare('PRAGMA table_info(relay_devices)').all().some(c=>c.name==='kind'))db.exec("ALTER TABLE relay_devices ADD COLUMN kind TEXT NOT NULL DEFAULT 'desktop'");
 const get=(s,...v)=>db.prepare(s).get(...v),all=(s,...v)=>db.prepare(s).all(...v),run=(s,...v)=>db.prepare(s).run(...v);
 const device=(account,d)=>{check(id(d.device)&&typeof d.secret==='string'&&d.secret.length>=32,'Invalid device',403);const row=get('SELECT * FROM relay_devices WHERE id=?',d.device);check(row&&row.account===account&&row.secret===hash(d.secret),'Unknown device',403);run('UPDATE relay_devices SET seen=? WHERE id=?',now(),d.device);return row;};
 const project=(account,pid,{pending=false}={})=>{const p=get('SELECT * FROM relay_projects WHERE id=?',pid);check(p&&p.enabled,'Project unavailable',404);const m=get('SELECT * FROM relay_members WHERE project=? AND account=?',pid,account);check(m&&(pending||m.accepted),'Project unavailable',404);return {...p,accepted:!!m.accepted};};
 const host=(p,d)=>check(p.host===d.id,'Only the current host can do this',403);
 const owner=(p,a)=>check(p.owner===a,'Only the project owner can do this',403);
 const safeInvocation=inv=>inv&&typeof inv==='object'?{role:txt(inv.role,40),agentName:txt(inv.agentName,40),reportedModel:txt(inv.reportedModel,150),requested:txt(inv.requested,150),configured:txt(inv.configured,150)}:undefined;
 const safeActivity=act=>act&&typeof act==='object'&&Number.isFinite(act.started)?{started:Number(act.started),finished:Number.isFinite(act.finished)?Number(act.finished):undefined,status:txt(act.status,24),mode:txt(act.mode,16)}:undefined;
 const message=m=>{const out={by:txt(m.by,100),text:txt(m.text),time:Number(m.time)||0,seq:Number(m.seq)||0,account:txt(m.account,100)};const inv=safeInvocation(m.invocation);if(inv)out.invocation=inv;const act=safeActivity(m.activity);if(act)out.activity=act;return out;};
 const sharedFiles=raw=>Array.isArray(raw)?raw.slice(0,80).map(f=>({name:txt(f?.name,180),title:txt(f?.title,120),purpose:txt(f?.purpose,500),evidence:txt(f?.evidence,500),primary:f?.primary===true,verified:f?.verified===true,annotated:f?.annotated===true,automatic:f?.automatic===true,group:txt(f?.group,64)})):[];
 const sharedDeliverables=v=>{
   if(!v||typeof v!=="object")return null;
   const o=normalizeOverview(v.overview);
   return {overview:o,primary:sharedFiles(v.primary).slice(0,20),remaining:sharedFiles(v.remaining),groups:Array.isArray(v.groups)?v.groups.slice(-40).map(g=>({id:txt(g?.id,64),nodeIds:Array.isArray(g?.nodeIds)?g.nodeIds.slice(0,24).filter(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(id)):[],title:txt(g?.title,120),reason:txt(g?.reason,900),summary:txt(g?.summary,1200),recheck:!!g?.recheck,time:Number(g?.time)||0,files:sharedFiles(g?.files).slice(0,25)})):[],other:[],attachments:[],inferred:!!v.inferred,acceptedCount:Math.max(0,Number(v.acceptedCount)||0),recheckCount:Math.max(0,Number(v.recheckCount)||0),pending:!!v.pending,hasStale:!!v.hasStale};
 };
 const snapshot=v=>{
  check(v&&typeof v==='object'&&!Array.isArray(v),'Invalid snapshot');
  check(Array.isArray(v.chat)&&v.chat.length<=100&&Array.isArray(v.plan)&&v.plan.length<=100,'Invalid snapshot');
  // Server independently whitelists fields; no raw engine object, paths/configuration or credentials.
  let workflow=null;try{if(v.workflow)workflow=normalizeWorkflow(v.workflow);}catch{}
  const workflowProgress=Array.isArray(v.workflowProgress)?v.workflowProgress.slice(-100).map(x=>({nodeId:txt(x?.nodeId,48),state:txt(x?.state,24),time:Number(x?.time)||0,role:txt(x?.role,60),agent:txt(x?.agent,40),model:txt(x?.model,150),modelReported:!!x?.modelReported,reason:txt(x?.reason,400)})):[];
  const roleBrief=r=>r?.agent?{agent:txt(r.agent,40),model:txt(r.model||'',120)}:null;
  const agentsSummary=v.agentsSummary&&typeof v.agentsSummary==='object'?{core:roleBrief(v.agentsSummary.core),dispatcher:roleBrief(v.agentsSummary.dispatcher),chat:roleBrief(v.agentsSummary.chat),subs:Array.isArray(v.agentsSummary.subs)?v.agentsSummary.subs.filter(x=>x?.agent).slice(0,12).map(roleBrief):[]}:null;
  const chatStyle={length:[1,2,3].includes(Number(v.chatStyle?.length))?Number(v.chatStyle.length):1,depth:[1,2,3].includes(Number(v.chatStyle?.depth))?Number(v.chatStyle.depth):1};
  return {workflow,workflowProgress,deliverables:sharedDeliverables(v.deliverables),title:txt(v.title,60),description:txt(v.description,160),goal:txt(v.goal),state:['draft','running','queued','pausing','paused','waiting','done','error','ended'].includes(v.state)?v.state:'paused',chatStyle,agentsSummary,
   chat:v.chat.map(message),
   plan:v.plan.map(x=>txt(x,500)),done:txt(v.done,4000),future:txt(v.future,4000),requirements:(Array.isArray(v.requirements)?v.requirements:[]).slice(-30).map(x=>txt(x,500)),criteria:(Array.isArray(v.criteria)?v.criteria:[]).slice(0,20).map(x=>txt(x,300)),calls:Math.max(0,Number(v.calls)||0),limit:Math.max(0,Number(v.limit)||0),deadline:Math.max(0,Number(v.deadline)||0),mode:v.mode==='step'?'step':'auto',lastEvent:txt(v.lastEvent,300),chatting:!!v.chatting,rev:Number(v.rev)||0};
 };
 const info=(p,account,d)=>{
  const members=all('SELECT a.id,a.email,a.name,m.accepted FROM relay_members m JOIN accounts a ON a.id=m.account WHERE m.project=? ORDER BY m.accepted DESC,a.email',p.id);
  const devices=all(`SELECT d.id,d.account,d.name,d.seen,d.kind FROM relay_devices d JOIN relay_members m ON d.account=m.account WHERE m.project=? AND m.accepted=1 AND d.kind='desktop' ORDER BY d.seen DESC LIMIT 50`,p.id).map(x=>({...x,online:now()-x.seen<30000}));
  return {id:p.id,title:p.title,owner:p.owner,host:p.host,target:p.target,accepted:p.accepted!==false,version:p.version,updated:p.updated,members:p.accepted===false?[]:members,devices:p.accepted===false?[]:devices,isHost:p.host===d.id,isOwner:p.owner===account,historyCount:p.accepted===false?0:Number(get('SELECT count(*) AS n FROM relay_history WHERE project=?',p.id).n),snapshot:p.accepted===false?null:JSON.parse(p.snapshot)};
 };
 return async(path,account,data)=>{
  check(enabled,'Collaboration relay is not configured',503);
  check(data&&typeof data==='object','Invalid request');
  if(path==='/v1/relay/register'){
   check(id(data.device)&&typeof data.secret==='string'&&data.secret.length>=32&&data.secret.length<=128,'Invalid device');
   const old=get('SELECT * FROM relay_devices WHERE id=?',data.device);
   check(!old||old.account===account&&old.secret===hash(data.secret),'Device belongs to another account',403);
   run('INSERT INTO relay_devices(id,account,secret,name,seen,kind) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,seen=excluded.seen',data.device,account,hash(data.secret),txt(data.name,80)||'Octo Mac',now(),data.kind==='mobile'?'mobile':'desktop');
   return {registered:true};
  }
  const d=device(account,data);
  if(path==='/v1/relay/list'){
   const rows=all('SELECT p.*,m.accepted FROM relay_projects p JOIN relay_members m ON p.id=m.project WHERE m.account=? AND p.enabled=1 ORDER BY p.updated DESC LIMIT 100',account);
   return {projects:rows.map(p=>info({...p,accepted:!!p.accepted},account,d))};
  }
  if(path==='/v1/relay/create'){
   check(d.kind==='desktop','A Mac is required to host a project',403);check(id(data.project),'Invalid project');check(!get('SELECT id FROM relay_projects WHERE id=?',data.project),'Project already shared',409);
   const s=snapshot(data.snapshot);
   db.exec('BEGIN IMMEDIATE');try{run('INSERT INTO relay_projects(id,owner,host,title,snapshot,updated) VALUES(?,?,?,?,?,?)',data.project,account,d.id,s.title,JSON.stringify(s),now());run('INSERT INTO relay_members VALUES(?,?,1)',data.project,account);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
   return {project:info(project(account,data.project),account,d)};
  }
  const p=project(account,data.project,{pending:path==='/v1/relay/accept'||path==='/v1/relay/decline'});
  if(path==='/v1/relay/accept'){run('UPDATE relay_members SET accepted=1 WHERE project=? AND account=?',p.id,account);return {project:info(project(account,p.id),account,d)};}
  if(path==='/v1/relay/decline'){check(!p.accepted,'Already joined',409);run('DELETE FROM relay_members WHERE project=? AND account=?',p.id,account);return {ok:true};}
  if(path==='/v1/relay/get')return {project:info(p,account,d)};
  if(path==='/v1/relay/historyUpload'){
   host(p,d);check(!p.target,'Host transfer in progress',409);check(Array.isArray(data.messages)&&data.messages.length<=100,'Invalid history batch');
   for(const raw of data.messages){const m=message(raw);check(Number.isSafeInteger(m.seq)&&m.seq>0,'Invalid message sequence');run('INSERT OR IGNORE INTO relay_history VALUES(?,?,?)',p.id,m.seq,JSON.stringify(m));}
   return {ok:true};
  }
  if(path==='/v1/relay/history'){
   const before=Number.isSafeInteger(data.before)&&data.before>0?data.before:Number.MAX_SAFE_INTEGER;
   const rows=all('SELECT seq,message FROM relay_history WHERE project=? AND seq<? ORDER BY seq DESC LIMIT 100',p.id,before);
   return {messages:rows.reverse().map(x=>JSON.parse(x.message)),more:rows.length===100};
  }
  if(path==='/v1/relay/invite'){
   owner(p,account);const email=txt(data.email,254).trim().toLowerCase();const matches=all('SELECT id FROM accounts WHERE lower(email)=?',email);
   check(matches.length===1,'Invite requires one registered Octo account with that email',400);check(matches[0].id!==account,'Cannot invite yourself');
   check(all('SELECT account FROM relay_members WHERE project=?',p.id).length<50,'Member limit reached');
   run('INSERT OR IGNORE INTO relay_members VALUES(?,?,0)',p.id,matches[0].id);return {project:info(p,account,d)};
  }
  if(path==='/v1/relay/remove'){
   owner(p,account);check(data.account!==p.owner,'Cannot remove owner');const h=get('SELECT account FROM relay_devices WHERE id=?',p.host);check(data.account!==h?.account,'Transfer host first',409);
   run('DELETE FROM relay_members WHERE project=? AND account=?',p.id,data.account);run("UPDATE relay_commands SET status='rejected',receipt='Member removed' WHERE project=? AND sender=? AND status IN ('pending','claimed')",p.id,data.account);
   return {project:info(p,account,d)};
  }
  if(path==='/v1/relay/leave'){
   check(account!==p.owner,'Owner cannot leave; disable sharing instead',409);
   const h=get('SELECT account FROM relay_devices WHERE id=?',p.host);check(account!==h?.account,'Transfer host first',409);
   run('DELETE FROM relay_members WHERE project=? AND account=?',p.id,account);run("UPDATE relay_commands SET status='rejected',receipt='Member left' WHERE project=? AND sender=? AND status IN ('pending','claimed')",p.id,account);
   return {left:true};
  }
  if(path==='/v1/relay/disable'){
   owner(p,account);check(!p.target,'Cancel transfer first',409);
   run('UPDATE relay_projects SET enabled=0 WHERE id=?',p.id);run("UPDATE relay_commands SET status='rejected' WHERE project=? AND status IN ('pending','claimed')",p.id);return {ok:true};
  }
  if(path==='/v1/relay/publish'){
   host(p,d);check(!p.target,'Host transfer in progress',409);
   const s=snapshot(data.snapshot);run('UPDATE relay_projects SET snapshot=?,title=?,version=version+1,updated=? WHERE id=?',JSON.stringify(s),s.title,now(),p.id);return {project:info(project(account,p.id),account,d)};
  }
  if(path==='/v1/relay/command'){
   check(!p.target,'Host transfer in progress',409);check(commands.has(data.action),'Unsupported command');check(id(data.command),'Invalid command ID');
   const old=get('SELECT * FROM relay_commands WHERE id=?',data.command);if(old){check(old.project===p.id&&old.sender===account,'Invalid command ID',403);return {queued:true,id:old.id,status:old.status};}
   check(all("SELECT id FROM relay_commands WHERE project=? AND status IN ('pending','claimed')",p.id).length<100,'Host queue full',429);
   const text=txt(data.text);if(['chat','steer'].includes(data.action))check(text.trim(),'Message required');
   if(data.action==='settings'){check(text.length<=1000,'Settings payload too large');let parsed;try{parsed=JSON.parse(text);}catch{throw err('Invalid settings JSON');}check(parsed&&typeof parsed==='object'&&!Array.isArray(parsed),'Invalid settings payload');}
   run("INSERT INTO relay_commands VALUES(?,?,?,?,?,'pending',?,NULL,NULL)",data.command,p.id,account,data.action,text,now());return {queued:true,id:data.command,status:'pending'};
  }
  if(path==='/v1/relay/poll'){
   host(p,d);if(p.target)return {commands:[]};
   // Claimed commands remain assigned to the same host. Host journals before execution; never silently replay uncertain commands.
   const rows=all("SELECT c.*,a.name,a.email FROM relay_commands c JOIN accounts a ON a.id=c.sender WHERE c.project=? AND (c.status='pending' OR (c.status='claimed' AND c.host=?)) ORDER BY c.created,c.id LIMIT 20",p.id,d.id);
   for(const c of rows)if(c.status==='pending')run("UPDATE relay_commands SET status='claimed',host=? WHERE id=?",d.id,c.id);
   return {commands:rows.map(c=>({id:c.id,action:c.action,text:c.text,account:c.sender,name:c.name,email:c.email}))};
  }
  if(path==='/v1/relay/ack'){
   host(p,d);const c=get('SELECT * FROM relay_commands WHERE id=? AND project=?',data.command,p.id);check(c&&c.host===d.id,'Unknown command',404);
   if(c.status==='claimed')run('UPDATE relay_commands SET status=?,receipt=? WHERE id=?',data.ok?'done':'rejected',txt(data.receipt,500),c.id);return {ok:true};
  }
  if(path==='/v1/relay/receipts')return {receipts:all('SELECT id,action,status,receipt FROM relay_commands WHERE project=? AND sender=? ORDER BY created DESC LIMIT 30',p.id,account)};
  if(path==='/v1/relay/offer'){
   host(p,d);check(!p.target,'Transfer already pending',409);check(data.target!==d.id,'Already on this host');
   const target=get('SELECT d.* FROM relay_devices d JOIN relay_members m ON d.account=m.account WHERE d.id=? AND m.project=? AND m.accepted=1',data.target,p.id);
   check(target&&target.kind==='desktop'&&now()-target.seen<30000,'Target host is not online',409);
   check(!get("SELECT id FROM relay_commands WHERE project=? AND status IN ('pending','claimed')",p.id),'Wait for queued commands',409);
   const s=snapshot(data.snapshot);check(!['running','pausing','queued'].includes(s.state)&&!s.chatting,'Pause the project first',409);
   run('UPDATE relay_projects SET target=?,snapshot=?,version=version+1,updated=? WHERE id=?',target.id,JSON.stringify(s),now(),p.id);return {project:info(project(account,p.id),account,d)};
  }
  if(path==='/v1/relay/cancelTransfer'){host(p,d);run('UPDATE relay_projects SET target=NULL,version=version+1 WHERE id=?',p.id);return {project:info(project(account,p.id),account,d)};}
  if(path==='/v1/relay/claimTransfer'){
   check(p.target===d.id,'No transfer for this device',403);
   run('UPDATE relay_projects SET host=?,target=NULL,version=version+1,updated=? WHERE id=?',d.id,now(),p.id);return {project:info(project(account,p.id),account,d)};
  }
  throw err('Not found',404);
 };
}

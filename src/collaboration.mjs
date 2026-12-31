// Local host bridge: only explicit shared state and allowlisted project commands cross the relay.
import {deliverableView} from './deliverables.mjs';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,chmodSync} from 'node:fs';
import {join} from 'node:path';
import {hostname} from 'node:os';
const read=p=>{try{return JSON.parse(readFileSync(p,'utf8'));}catch{return null;}};
const put=(p,v)=>{writeFileSync(p+'.tmp',JSON.stringify(v),{mode:0o600});chmodSync(p+'.tmp',0o600);renameSync(p+'.tmp',p);};
const text=(v,n=4000)=>String(v??'').slice(0,n);
const stopped=p=>!['running','pausing','queued'].includes(p.state);
const safeChatMsg=m=>{
 const out={by:text(m.by,100),text:text(m.text),time:m.time,seq:m.seq,account:m.account||''};
 if(m.invocation&&typeof m.invocation==='object')out.invocation={role:text(m.invocation.role,40),agentName:text(m.invocation.agentName,40),reportedModel:text(m.invocation.reportedModel,150),requested:text(m.invocation.requested,150),configured:text(m.invocation.configured,150)};
 if(m.activity&&typeof m.activity==='object'&&Number.isFinite(m.activity.started))out.activity={started:m.activity.started,finished:m.activity.finished,status:text(m.activity.status,24),mode:text(m.activity.mode,16)};
 return out;
};
export function sharedSnapshot(p,chatting=false){
 const roleBrief=r=>r?.agent?{agent:text(r.agent,40),model:text(r.model||'',120)}:null;
 const subs=Array.isArray(p.roles?.sub)?p.roles.sub.filter(x=>x?.agent).slice(0,12).map(roleBrief):[];
 const chatStyle={length:[1,2,3].includes(Number(p.chatStyle?.length))?Number(p.chatStyle.length):1,depth:[1,2,3].includes(Number(p.chatStyle?.depth))?Number(p.chatStyle.depth):1};
 return {title:text(p.title,60),description:text(p.description,160),goal:text(p.goal),state:p.state,chatStyle,agentsSummary:{core:roleBrief(p.roles?.core),dispatcher:roleBrief(p.roles?.dispatcher),chat:roleBrief(p.roles?.chat),subs},chat:(p.chat||[]).slice(-100).map(safeChatMsg),
  plan:(p.superPlan?.length?p.superPlan:p.steps?.map(s=>s.title)||[]).slice(0,100).map(s=>text(typeof s==='string'?s:s.title,500)),
  workflow:p.workflow||null,workflowProgress:(p.workflowProgress||[]).slice(-100).map(x=>({nodeId:x.nodeId,state:x.state,time:x.time,role:x.role,agent:x.agent,model:x.model,modelReported:!!x.modelReported,reason:text(x.reason,400)})),deliverables:deliverableView(p,{shared:true}),done:text(p.coreSummary?.text||p.steps?.filter(s=>s.done&&s.result).map(s=>s.title+'：'+s.result).join('\n')),future:text(p.corePlanSummary?.text),requirements:(p.coreRequirements?.length?p.coreRequirements:p.instructions||[]).slice(-30).map(s=>text(s,500)),criteria:(p.criteria||[]).slice(0,20).map(s=>text(s,300)),calls:Math.max(0,Number(p.calls)||0),limit:Math.max(0,Number(p.limit)||0),deadline:Math.max(0,Number(p.deadline)||0),mode:p.mode==='step'?'step':'auto',lastEvent:text((p.events||[]).filter(e=>e.type!=='chat'&&e.type!=='user').at(-1)?.text,300),rev:p.rev,chatting};
}
export function collaboration({dir,accounts,engine,execute,canFreeze,chatting,auto=true,deviceName=hostname()}){
 const file=join(dir,'.relay-state'),state=read(file)||{devices:{},links:{},journal:{},autoSync:{},optedOut:{},pendingDisable:{}};
 state.devices??={};state.links??={};state.journal??={};state.autoSync??={};state.optedOut??={};state.pendingDisable??={};
 let cached=[],error='',syncing=null,lastAccount='',registered='',online=false;
 const save=()=>put(file,state);
 const current=()=>accounts.account();
 const autoSyncEnabled=()=>{const a=current();if(!a)return false;return state.autoSync[a.id]!==undefined?!!state.autoSync[a.id]:!!auto;};
 function device(){
  const a=current();if(!a)throw Error('请先登录 Octo 账户');
  if(!state.devices[a.id]){state.devices[a.id]={device:randomUUID(),secret:randomBytes(32).toString('base64url'),name:text(deviceName,80)};save();}
  return state.devices[a.id];
 }
 const call=async(path,data={})=>{
  const d=device();
  if(registered!==d.device){await accounts.relay('register',d);registered=d.device;}
  return accounts.relay(path,{...data,device:d.device,secret:d.secret});
 };
 const linkFor=id=>state.links[id]||null;
 const ownLink=id=>{const l=linkFor(id);if(!l||l.account!==current()?.id)throw Error('该项目未由当前账户共享');return l;};
 const remote=id=>cached.find(p=>p.id===id);
 const localFor=cloud=>Object.entries(state.links).find(([,l])=>l.cloud===cloud&&l.state!=='retired')?.[0];
 const updateCache=p=>{if(!p)return;lastAccount=current()?.id||'';cached=cached.filter(x=>x.id!==p.id);cached.unshift(p);};
 const view=(p)=>p?{...p,localDevice:current()?device().device:null,localId:localFor(p.id)||null}:null;
 const list=()=>({configured:!!current(),online:!!current()&&online,autoSync:autoSyncEnabled(),error,projects:current()?.id===lastAccount?cached.map(view):[]});
 const blocked=id=>{const l=linkFor(id);return !!l&&(l.state!=='active'||l.account!==current()?.id);};
 const cloudFor=id=>{const l=linkFor(id);return l&&l.account===current()?.id?view(remote(l.cloud)):null;};
 const hiddenLocal=id=>!!linkFor(id)&&linkFor(id).state==='retired'&&!!remote(linkFor(id).cloud);
 const uploadHistory=async(local,l)=>{const p=engine.items.get(local);engine.chatSequence(p);const pending=(p.chat||[]).filter(m=>m.seq>(l.historySeq||0));for(let i=0;i<pending.length;i+=100){const batch=pending.slice(i,i+100);await call('historyUpload',{project:l.cloud,messages:batch.map(safeChatMsg)});l.historySeq=batch.at(-1).seq;save();}};
 const snapshot=id=>{const p=engine.items.get(id);if(!p)throw Error('找不到项目');engine.chatSequence(p);return sharedSnapshot(p,chatting(id));};
 async function enableLocal(localId){
  // Background mobile sync may win the race with the project switch.
  const existing=linkFor(localId);
  if(existing){
   const shared=remote(existing.cloud);
   if(current()&&existing.account===current().id&&lastAccount===existing.account&&existing.state==='active'&&shared?.host===device().device&&!shared.target)return shared;
   throw Error('已共享或正在切换主机');
  }
  const p=engine.items.get(localId);if(!p)throw Error('找不到项目');
  const acct=current();if(!acct)throw Error('请先登录 Octo 账户');
  const cloud=randomUUID(),l={cloud,account:acct.id,state:'staged'};
  if(state.optedOut[acct.id])delete state.optedOut[acct.id][localId];
  state.links[localId]=l;save();
  try{
   const snap=snapshot(localId),fingerprint=JSON.stringify(snap);
   const r=await call('create',{project:cloud,snapshot:snap});
   l.state='active';l.last=fingerprint;save();updateCache(r.project);online=true;return r.project;
  }catch(e){
   if(e.status&&e.status<500){delete state.links[localId];save();}
   throw e;
  }
 }
 // Called from one background timer and foreground actions; serialize network operations.
 let chain=Promise.resolve();
 const serial=fn=>{const job=chain.then(fn,fn);chain=job.catch(()=>{});return job;};
 async function refresh(){
  if(!current()){cached=[];online=false;error='';registered='';lastAccount='';return list();}
  if(lastAccount!==current().id){cached=[];registered='';lastAccount=current().id;}
  const acctNow=current();
  for(const [cloud,ownerId] of Object.entries(state.pendingDisable)){
   if(ownerId!==acctNow.id)continue;
   try{await call('disable',{project:cloud});}catch(e){if(e.status!==404&&e.status!==403)throw e;}
   delete state.pendingDisable[cloud];save();
  }
  const r=await call('list');cached=r.projects||[];online=true;error='';
  for(const [local,l] of Object.entries(state.links)){
   if(l.account!==current().id)continue;
   if(!remote(l.cloud)&&(l.state==='staged'||l.state==='active')){delete state.links[local];save();}
  }
  if(autoSyncEnabled()){
   const acct=current();
   for(const localId of engine.items.keys()){
    if(linkFor(localId)||blocked(localId)||hiddenLocal(localId)||state.optedOut[acct.id]?.[localId])continue;
    try{await enableLocal(localId);}catch(e){if(!e.status||e.status>=500)break;}
   }
  }
  for(const [local,l] of Object.entries(state.links)){
   if(l.account!==current().id)continue;
   const p=remote(l.cloud);
   if(!p){if(l.state==='staged'||l.state==='active'){delete state.links[local];save();}continue;}
   if(p.host===device().device&&!p.target&&l.state==='staged'){l.state='active';delete l.last;save();}
   else if(p.host!==device().device&&l.state!=='staged'&&l.state!=='retired'){l.state='retired';save();}
   if(l.state!=='active'||p.host!==device().device||p.target||!engine.items.has(local))continue;
   await uploadHistory(local,l);const snap=snapshot(local),fingerprint=JSON.stringify(snap);
   if(l.last!==fingerprint){
    const published=await call('publish',{project:l.cloud,snapshot:snap});updateCache(published.project);l.last=fingerprint;save();
   }
   const q=await call('poll',{project:l.cloud});
   for(const c of q.commands||[]){
    let receipt=state.journal[c.id];
    // Persist the claimed intent before executing. If the app crashed mid-command,
    // acknowledge uncertainty instead of repeating a potentially destructive command.
    if(receipt?.status==='doing')receipt={status:'rejected',receipt:'Host restarted during command; verify before retrying.'};
    if(!receipt){
     state.journal[c.id]={status:'doing'};save();
     try{await execute(local,c);receipt={status:'done',receipt:'Executed on host'};}
     catch(e){receipt={status:'rejected',receipt:text(e.message,500)};}
    }
    state.journal[c.id]=receipt;save();
    await call('ack',{project:l.cloud,command:c.id,ok:receipt.status==='done',receipt:receipt.receipt});
    delete state.journal[c.id];save();
   }
   await uploadHistory(local,l);const after=snapshot(local),key=JSON.stringify(after);
   if(l.last!==key){const r=await call('publish',{project:l.cloud,snapshot:after});updateCache(r.project);l.last=key;save();}
  }
  return list();
 }
 const sync=()=>{if(syncing)return syncing;syncing=serial(refresh).catch(e=>{online=false;error=e.message;return list();}).finally(()=>{syncing=null;});return syncing;};
 const timer=auto?setInterval(()=>{if(current()||cached.length)void sync();},2200):null;timer?.unref?.();
 async function action(a){
  if(a.action==='collabSync'){return sync();}
  if(a.action==='collabCached'){void sync();return list();}
  return serial(async()=>{
   const op=a.action.slice(6);
   if(op==='List'){await refresh();return list();}
   if(op==='Enable'){return {project:view(await enableLocal(a.local))};}
   if(op==='AutoSync'){
    const acct=current();if(!acct)throw Error('请先登录 Octo 账户');
    state.autoSync[acct.id]=!!a.enabled;
    if(a.enabled&&a.clearOptOut&&state.optedOut[acct.id])delete state.optedOut[acct.id];
    save();await refresh();return list();
   }
   if(op==='EnableAll'){
    const acct=current();if(!acct)throw Error('请先登录 Octo 账户');
    state.autoSync[acct.id]=true;delete state.optedOut[acct.id];save();
    await refresh();return list();
   }
   if(op==='DisableAll'){
    const acct=current();if(!acct)throw Error('请先登录 Octo 账户');
    state.autoSync[acct.id]=false;save();
    for(const [localId,l] of Object.entries(state.links)){
     if(l.account!==acct.id||l.state!=='active')continue;
     try{await call('disable',{project:l.cloud});}catch(e){if(e.status!==404)throw e;}
     delete state.links[localId];cached=cached.filter(p=>p.id!==l.cloud);
    }
    save();return list();
   }
   if(op==='Get'){const r=await call('get',{project:a.project});updateCache(r.project);return {project:view(r.project)};}
   if(op==='Accept'||op==='Decline'){const r=await call(op.toLowerCase(),{project:a.project});if(r.project)updateCache(r.project);else cached=cached.filter(p=>p.id!==a.project);return r;}
   if(op==='Leave'){const r=await call('leave',{project:a.project});cached=cached.filter(p=>p.id!==a.project);return r;}
   if(op==='Invite'||op==='Remove'){const r=await call(op.toLowerCase(),{project:a.project,email:a.email,account:a.account});updateCache(r.project);return {project:view(r.project)};}
   if(op==='Command'){return call('command',{project:a.project,command:a.command||randomUUID(),action:a.commandAction,text:a.text});}
   if(op==='Receipts')return call('receipts',{project:a.project});
   if(op==='History')return call('history',{project:a.project,before:a.before});
   if(op==='Disable'){const l=a.local?ownLink(a.local):null;if(l&&l.state!=='active')throw Error('主机切换中');const localId=a.local||localFor(a.project);const cloud=l?.cloud||a.project;await call('disable',{project:cloud});if(l)delete state.links[a.local];const acct=current();if(localId&&acct){state.optedOut[acct.id]??={};state.optedOut[acct.id][localId]=true;}save();cached=cached.filter(p=>p.id!==cloud);return {ok:true};}
   if(op==='Offer'){
    const l=ownLink(a.local);if(l.state!=='active'||!canFreeze(a.local))throw Error('请先暂停项目并等待当前工作结束');
    l.state='offering';save(); // durable freeze BEFORE asking relay to change ownership
    try{await uploadHistory(a.local,l);const r=await call('offer',{project:l.cloud,target:a.target,snapshot:snapshot(a.local)});updateCache(r.project);return {project:view(r.project)};}
    catch(e){if(e.status&&e.status<500){l.state='active';save();}throw e;}
   }
   if(op==='CancelTransfer'){
    const l=ownLink(a.local);if(l.state!=='offering')throw Error('没有待处理的主机交接');
    const r=await call('cancelTransfer',{project:l.cloud});l.state='active';save();updateCache(r.project);return {project:view(r.project)};
   }
   if(op==='Claim'){
    const r=await call('get',{project:a.project}),p=r.project;
    if(p.target!==device().device)throw Error('没有发给此 Mac 的主机交接');
    let local=localFor(p.id);
    if(local&&state.links[local].state!=='staged')throw Error('本机已有该项目，不能重复导入');
    if(!local){
     const history=[];let before=Number.MAX_SAFE_INTEGER;for(;;){const h=await call('history',{project:p.id,before});if(!h.messages.length)break;history.unshift(...h.messages);before=h.messages[0].seq;if(!h.more)break;}
     const messages=new Map([...history,...p.snapshot.chat].map(m=>[m.seq,m]));
     local=await execute(null,{action:'import',snapshot:{...p.snapshot,chat:[...messages.values()].sort((a,b)=>a.seq-b.seq)},folder:a.folder,agent:a.agent});
     state.links[local]={cloud:p.id,account:current().id,state:'staged',historySeq:Math.max(0,...p.snapshot.chat.map(m=>m.seq))};save();
    }
    const claimed=await call('claimTransfer',{project:p.id});
    state.links[local].state='active';save();updateCache(claimed.project);return {local,project:view(claimed.project)};
   }
   throw Error('Unsupported collaboration action');
  });
 }
 async function unlinkForDelete(localId){
  const initial=linkFor(localId);
  if(!initial)return {ok:true};
  if(initial.state==='offering')throw Error('项目正在交接主机，请先取消交接再删除。');
  if(initial.state==='retired')throw Error('该项目已交接至其他主机，无法直接删除原始记录。');
  return serial(async()=>{
   const cur=linkFor(localId);
   if(!cur)return {ok:true};
   if(cur.state==='offering')throw Error('项目正在交接主机，请先取消交接再删除。');
   if(cur.state==='retired')throw Error('该项目已交接至其他主机，无法直接删除原始记录。');
   if(current()?.id===cur.account){
    try{await call('disable',{project:cur.cloud});}
    catch(e){
     if(e.status!==404&&e.status!==403){state.pendingDisable[cur.cloud]=cur.account;}
    }
   }else{
    state.pendingDisable[cur.cloud]=cur.account;
   }
   delete state.links[localId];
   cached=cached.filter(p=>p.id!==cur.cloud);
   save();
   return {ok:true};
  });
 }
 return {action,sync,list,cloudFor,linkFor,blocked,hiddenLocal,unlinkForDelete,stop:()=>clearInterval(timer)};
}

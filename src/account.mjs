// Desktop account client. Secrets are kept out of the renderer and project records.
import {readFileSync,writeFileSync,renameSync,rmSync,chmodSync} from 'node:fs';
import {join} from 'node:path';

function validOrigin(value){
 const u=new URL(String(value));
 if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('请输入 HTTPS 账户服务网址（本机测试可用 HTTP 127.0.0.1）。');
 return u.origin;
}
const readJSON=p=>{try{return JSON.parse(readFileSync(p,'utf8'));}catch{return null;}};
const writePrivate=(p,v)=>{writeFileSync(p+'.tmp',JSON.stringify(v),{mode:0o600});chmodSync(p+'.tmp',0o600);renameSync(p+'.tmp',p);};
const remove=p=>rmSync(p,{force:true});
const safeAccount=a=>{
 if(!a||typeof a.id!=='string'||typeof a.email!=='string'||typeof a.name!=='string'||!['email','google'].includes(a.provider))throw Error('账户服务返回的信息无效。');
 return {id:a.id.slice(0,200),email:a.email.slice(0,254),name:a.name.slice(0,80),provider:a.provider};
};
export const DEFAULT_ACCOUNT_ORIGIN='https://auth.octodesk.cn';
export function accountClient(dir,{fetcher=fetch,initialOrigin=process.env.OCTO_ACCOUNT_ORIGIN??DEFAULT_ACCOUNT_ORIGIN,now=Date.now}={}){
 const configPath=join(dir,'.account-config'),sessionPath=join(dir,'.account-session');
 let origin='',pending=null,session=null;
 try{const url=readJSON(configPath)?.origin??initialOrigin;if(url)origin=validOrigin(url);}catch{}
 try{const s=readJSON(sessionPath);if(s?.origin===origin&&s.expires>now()&&typeof s.token==='string'){session={...s,account:safeAccount(s.account)};}else if(s)remove(sessionPath);}catch{}
 const view=(extra={})=>({configured:!!origin,origin,account:session?.account||null,...extra});
 const request=async(path,{method='GET',data,auth}={})=>{
  if(!origin)throw Error('请先在设置中配置账户服务地址。');
  let r;
  try{r=await fetcher(origin+path,{method,redirect:'error',signal:AbortSignal.timeout(7000),headers:{...(data?{'Content-Type':'application/json'}:{}),...(auth?{Authorization:'Bearer '+auth}:{})},...(data?{body:JSON.stringify(data)}:{})});}catch{throw Error('无法连接账户服务，请检查网络与服务地址。');}
  let v;try{v=await r.json();}catch{throw Error('账户服务响应无效。');}
  if(!r.ok)throw Object.assign(Error(v.error||'账户服务暂时不可用。'),{status:r.status});
  return v;
 };
 const clear=()=>{session=null;remove(sessionPath);};
 const client=async a=>{
  switch(a.action){
   case 'accountConfig':{
    if(Object.hasOwn(a,'origin')){
     const next=String(a.origin||'').trim()?validOrigin(String(a.origin).trim()):'';
     if(session&&next!==origin)throw Error('请先退出账户，再更改服务地址。');
     if(next!==origin){pending=null;origin=next;writePrivate(configPath,{origin});}
    }
    return view();
   }
   case 'accountStatus':{
    if(!session)return view();
    if(session.expires<=now()){clear();return view();}
    try{const r=await request('/v1/me',{auth:session.token});session={...session,account:safeAccount(r.account),expires:r.expires};writePrivate(sessionPath,session);return view({online:true});}
    catch(e){if(e.status===401){clear();return view();}return view({online:false,notice:'账户服务暂时不可用，显示上次验证的账户。'});}
   }
   case 'accountStart':{
    if(session)throw Error('请先退出当前账户。');
    if(pending){const old=pending;pending=null;request('/v1/desktop/cancel',{method:'POST',data:{id:old.id,poll:old.poll}}).catch(()=>{});}
    const r=await request('/v1/desktop/start',{method:'POST',data:{}});
    const url=new URL(r.url);if(url.origin!==origin||url.pathname!=='/login'||url.username||url.password||url.hash||url.searchParams.get('session')!==r.id||typeof r.poll!=='string'||typeof r.id!=='string'||!Number.isFinite(r.expires)||!/^\d{6}$/.test(r.code))throw Error('账户服务返回了无效的登录链接。');
    pending={id:r.id,poll:r.poll,url:url.href,code:r.code,expires:r.expires};
    return view({status:'pending',url:pending.url,code:pending.code,expires:pending.expires,methods:r.methods});
   }
   case 'accountPoll':{
    if(!pending)return view({status:'cancelled'});
    if(now()>=pending.expires){pending=null;return view({status:'expired'});}
    const target=pending;
    let r;
    try{r=await request('/v1/desktop/poll',{method:'POST',data:{id:target.id,poll:target.poll}});}catch(e){if(e.status===410){pending=null;return view({status:'expired'});}throw e;}
    if(pending!==target)return view({status:'cancelled'});
    if(r.status==='pending')return view({status:'pending'});
    if(r.status!=='authenticated'||typeof r.token!=='string'||r.token.length<32||!Number.isFinite(r.expires)||r.expires<=now())throw Error('登录结果无效。');
    const next={origin,token:r.token,expires:r.expires,account:safeAccount(r.account)};
    writePrivate(sessionPath,next);session=next;pending=null;return view({status:'authenticated',online:true});
   }
   case 'accountCancel':{
    const target=pending;pending=null;
    if(target)try{await request('/v1/desktop/cancel',{method:'POST',data:{id:target.id,poll:target.poll}});}catch{}
    return view({status:'cancelled'});
   }
   case 'accountSignOut':{
    const target=session;let revoked=true;
    if(target)try{await request('/v1/logout',{method:'POST',auth:target.token});}catch(e){revoked=e.status===401;}
    clear();return view({revoked});
   }
   // Opt-in anonymous usage ping: sends only a random install id, version and platform.
   case 'usagePing':{
    const install=String(a.install||'');
    if(!/^[a-f0-9-]{16,64}$/.test(install))throw Error('安装标识无效。');
    const target=origin||DEFAULT_ACCOUNT_ORIGIN;
    try{
     const r=await fetcher(target+'/v1/usage/ping',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),headers:{'Content-Type':'application/json'},body:JSON.stringify({install,version:String(a.version||'').slice(0,20),platform:String(a.platform||'')})});
     return {ok:r.ok};
    }catch{return {ok:false};}
   }
   default:throw Error('未知账户操作');
  }
 };
 client.account=()=>session&&session.expires>now()?session.account:null;
 client.relay=async(path,data)=>{if(!session||session.expires<=now())throw Error('请先登录 Octo 账户');return request('/v1/relay/'+path,{method:'POST',data,auth:session.token});};
 return client;
}

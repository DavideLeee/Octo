// Standalone Octo account and opt-in collaboration relay. Only explicitly shared chat/progress enters the relay.
import {mobileManifest,mobileIcon,mobilePage,mobileScript,mobileWorker} from './mobile.mjs';
import {relayRoutes} from './relay.mjs';
import {sendSmtpMail} from './smtp.mjs';
import {DatabaseSync} from 'node:sqlite';
import {createHash,createHmac,randomBytes,randomInt,timingSafeEqual,createPublicKey,verify} from 'node:crypto';
import {mkdirSync,chmodSync,appendFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

const rnd=()=>randomBytes(32).toString('base64url');
const hash=x=>createHash('sha256').update(String(x)).digest('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const validEmail=x=>typeof x==='string'&&x.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const bad=(message,status=400)=>Object.assign(Error(message),{status});
const cleanName=(x,email)=>String(x||email.split('@')[0]).trim().slice(0,80);
export function validateOrigin(value){
 const u=new URL(String(value));if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('Account origin must be HTTPS or HTTP loopback, without a path');
 return u.origin;
}
const brandMark='<svg class="mark" viewBox="0 0 64 64" width="36" height="36" fill="none" aria-hidden="true"><path d="M12 34V25C12 0 52 0 52 25V34Q52 42 59 41Q58 57 43 46Q43 50 48 54Q37 63 32 49Q27 63 16 54Q21 50 21 46Q6 57 5 41Q12 42 12 34Z" fill="currentColor"/><g class="eyes"><ellipse cx="25" cy="31" rx="3.1" ry="4.4"/><ellipse cx="39" cy="31" rx="3.1" ry="4.4"/></g></svg>';
const css=`*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}html{color-scheme:light dark;-webkit-font-smoothing:antialiased}body{margin:0;min-height:100svh;display:grid;place-items:center;background:#fafafa;color:#1f1f1f;font:15px/1.6 -apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC",system-ui,sans-serif;padding:20px}main{width:min(100%,410px);padding:32px 26px;background:#ffffff;border:1px solid #e4e5e8;border-radius:22px;box-shadow:0 8px 30px rgba(0,0,0,.04)}.brand{display:flex;align-items:center;gap:10px;margin-bottom:20px;color:#1f1f1f}.brand span{font-weight:620;letter-spacing:-.02em;font-size:17px}.mark .eyes{fill:#ffffff}.wxTip{margin:0 0 18px;padding:12px 14px;border-radius:14px;border:1px solid rgba(77,110,94,.28);background:rgba(77,110,94,.08);font-size:13px;line-height:1.55;color:#2f4a3d}.wxTip b{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:13.5px;margin-bottom:4px;color:#22382e}.wxTipArrow{font-size:15px;opacity:.85}.infoTip{margin:0 0 14px;padding:10px 12px;border-radius:11px;border:1px solid rgba(77,110,94,.25);background:rgba(77,110,94,.07);font-size:13px;line-height:1.5;color:#355344}h1{font:620 26px/1.25 -apple-system,BlinkMacSystemFont,"SF Pro Display","PingFang SC",sans-serif;margin:0 0 10px;letter-spacing:-.03em}h2{font-size:15.5px;font-weight:600;margin:22px 0 8px}p{color:#6e7178;line-height:1.6;margin:0 0 12px}a{color:#4d6e5e;text-decoration:none;border-bottom:1px solid currentColor}label{display:block;margin:14px 0 6px;font-size:13px;color:#4f5359}input:not([type=hidden]),button{width:100%;height:46px;border:1px solid #d9dbe0;border-radius:12px;background:transparent;color:inherit;padding:10px 14px;font:inherit;outline:none}input:not([type=hidden]):focus{border-color:#4d6e5e}button{cursor:pointer;display:flex;align-items:center;justify-content:center;gap:9px;background:#1f1f1f;color:#fafafa;border:0;margin-top:12px;font-weight:580}button.secondary{background:#f7f7f8;color:#1f1f1f;border:1px solid #dcdde2}button:disabled{opacity:.48;cursor:not-allowed}small{color:#787c84}code{display:inline-block;font-size:20px;letter-spacing:3px;font-variant-numeric:tabular-nums;padding:4px 10px;border-radius:8px;background:#f0f1f3;color:#1f1f1f}hr{border:0;border-top:1px solid #e4e5e8;margin:20px 0}.error{color:#c64343}.note{font-size:13px;color:#787c84}.links{display:flex;flex-wrap:wrap;gap:16px;margin-top:20px;font-size:13px}@media(prefers-color-scheme:dark){body{background:#1f1f1f;color:#ececec}main{background:#272727;border-color:#3a3a3a;box-shadow:0 12px 36px rgba(0,0,0,.35)}.brand{color:#ececec}.mark .eyes{fill:#272727}.wxTip{border-color:rgba(143,179,162,.35);background:rgba(143,179,162,.10);color:#d7e5de}.wxTip b{color:#edf5f1}.infoTip{border-color:rgba(143,179,162,.30);background:rgba(143,179,162,.09);color:#cde0d6}p,small,.note,label{color:#989898}a{color:#8fb3a2}code{background:#333333;color:#f0f0f0}input:not([type=hidden]){border-color:#444444;background:#202020}input:not([type=hidden]):focus{border-color:#8fb3a2}button{background:#ececec;color:#1f1f1f}button.secondary{background:#2f2f2f;color:#ececec;border-color:#444444}hr{border-color:#3a3a3a}.error{color:#f28b8b}}`;
const googleMark='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
const wxBanner='<div class="wxTip"><b><span>建议在默认浏览器打开（Safari / Chrome）</span><span class="wxTipArrow">↗</span></b>微信内置浏览器无法读取手机已保存的 Google 账号。请点右上角「···」→「在默认浏览器打开」，即可一键登录 Google 并添加到主屏幕。</div>';
const isWeChat=req=>/MicroMessenger/i.test(req.headers.get('user-agent')||'');
export function createAuthService(opts={}){
 const origin=validateOrigin(opts.origin||'http://127.0.0.1:8787');
 const secret=String(opts.secret||'');
 if(secret.length<32)throw Error('OCTO_AUTH_SECRET must have at least 32 characters');
 const dbPath=opts.dbPath||':memory:';
 if(dbPath!==':memory:')mkdirSync(dirname(dbPath),{recursive:true,mode:0o700});
 const db=new DatabaseSync(dbPath);
 if(dbPath!==':memory:')chmodSync(dbPath,0o600);
 db.exec(`PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, identity TEXT UNIQUE NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,provider TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS account_identities(identity TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,provider TEXT NOT NULL);
 INSERT OR IGNORE INTO account_identities(identity,account,provider) SELECT identity,id,provider FROM accounts;
 CREATE TABLE IF NOT EXISTS flows(id TEXT PRIMARY KEY,poll TEXT NOT NULL,pair TEXT NOT NULL,expires INTEGER NOT NULL,browser TEXT,email TEXT,otp TEXT,otp_exp INTEGER,attempts INTEGER DEFAULT 0,sent INTEGER DEFAULT 0,state TEXT UNIQUE,verifier TEXT,nonce TEXT,account TEXT,consumed INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY,until INTEGER NOT NULL,count INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS mobile_flows(id TEXT PRIMARY KEY REFERENCES flows(id) ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS mobile_sessions(token TEXT PRIMARY KEY,account TEXT NOT NULL REFERENCES accounts(id),device TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS site_events(day TEXT NOT NULL,type TEXT NOT NULL,path TEXT NOT NULL,platform TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(day,type,path,platform));
 CREATE TABLE IF NOT EXISTS usage_pings(install TEXT NOT NULL,day TEXT NOT NULL,version TEXT NOT NULL,platform TEXT NOT NULL,PRIMARY KEY(install,day));`);
 const now=opts.now||Date.now,fetcher=opts.fetch||fetch;
 const relay=relayRoutes(db,{now,enabled:!!opts.relayEnabled});
 const emailEnabled=!!opts.sendEmail,googleEnabled=!!(opts.googleClientId&&opts.googleClientSecret);
 const callback=origin+'/oauth/google/callback';
 const get=(sql,...v)=>db.prepare(sql).get(...v),all=(sql,...v)=>db.prepare(sql).all(...v),run=(sql,...v)=>db.prepare(sql).run(...v);
 const otpHash=(id,email,code)=>createHmac('sha256',secret).update(id+'\0'+email+'\0'+code).digest('hex');
 const limit=(key,max,ms)=>{
  const t=now(),k=hash(key),l=get('SELECT * FROM limits WHERE key=?',k);
  if(l&&l.until>t&&l.count>=max)throw bad('Too many requests. Please try again later.',429);
  run('INSERT INTO limits(key,until,count) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET until=excluded.until,count=excluded.count',k,l&&l.until>t?l.until:t+ms,l&&l.until>t?l.count+1:1);
 };
 const cleanup=()=>{run('DELETE FROM flows WHERE expires<=?',now());run('DELETE FROM sessions WHERE expires<=?',now());run('DELETE FROM mobile_sessions WHERE expires<=?',now());run('DELETE FROM limits WHERE until<=?',now());};
 const flow=id=>{const r=get('SELECT * FROM flows WHERE id=?',String(id||''));if(!r||r.expires<=now()||r.consumed)throw bad('This sign-in has expired. Return to Octo and try again.',410);return r;};
 const cookie=req=>req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('octo_browser='))?.slice(13)||'';
 const browser=(req,f,csrf)=>{const key=cookie(req);if(!key||!equal(hash(key),f.browser)||csrf!==undefined&&!equal(key,csrf))throw bad('This browser is not linked to the sign-in.',403);return key;};
 const hidden=(f,key)=>'<input type="hidden" name="id" value="'+escape(f.id)+'"><input type="hidden" name="csrf" value="'+escape(key)+'">';
 const doc=(body,status=200,extra={})=>new Response('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Octo · Sign in</title><style>'+css+'</style><body><main><div class="brand">'+brandMark+'<span>Octo</span></div>'+body+'</main></body></html>',{status,headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://accounts.google.com; frame-ancestors 'none'; base-uri 'none'",...extra}});
 const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8'}});
 const mobileFlow=id=>!!get('SELECT id FROM mobile_flows WHERE id=?',id);
 const mobileCookie=req=>req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('octo_mobile='))?.slice(12)||'';
 const cookieHeader=(token,maxAge)=>'octo_mobile='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+maxAge+(origin.startsWith('https:')?'; Secure':'');
 const mobileSession=req=>{const token=mobileCookie(req);const s=token&&get('SELECT * FROM mobile_sessions WHERE token=? AND expires>?',hash(token),now());return s?{...s,raw:token}:null;};
 const redirect=(where,headers={})=>new Response(null,{status:303,headers:{Location:where,...headers}});
 const browserCookie=key=>'octo_browser='+key+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=600'+(origin.startsWith('https:')?'; Secure':'');
 const newMobileFlow=()=>{const id=rnd(),key=rnd();db.exec('BEGIN IMMEDIATE');try{run('INSERT INTO flows(id,poll,pair,expires,browser) VALUES(?,?,?,?,?)',id,hash(rnd()),String(randomInt(100000,1000000)),now()+10*60000,hash(key));run('INSERT INTO mobile_flows VALUES(?)',id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return {id,key,cookie:browserCookie(key)};};
 const finishPage=(f)=>{if(!mobileFlow(f.id))return completePage();const token=rnd();db.exec('BEGIN IMMEDIATE');try{run('UPDATE flows SET consumed=1 WHERE id=?',f.id);run('INSERT INTO mobile_sessions VALUES(?,?,?,?)',hash(token),f.account,rnd(),now()+30*86400000);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return redirect('/mobile',{'Set-Cookie':cookieHeader(token,30*86400)});};
 const completePage=()=>doc('<h1>Signed in.</h1><p>登录已完成，可以关闭此页面并返回 Octo 桌面客户端。</p><p class="note">You can close this tab and return to Octo.</p>');
 const page=(f,key,error='',opts2={})=>doc((mobileFlow(f.id)&&opts2.wechat?wxBanner:'')+'<h1>Sign in to Octo</h1>'+(opts.dev?'<p class="error">Development mode · codes are written to the local test outbox; no email is sent.</p>':'')+(mobileFlow(f.id)&&opts2.switched?'<p class="infoTip">已切换到当前浏览器，请再点一次「Continue with Google」即可一键登录。</p>':'')+(mobileFlow(f.id)?'<p>使用与 Mac / PC 端相同的 Octo 账号登录手机远程工作台。</p>':'<p>请确认桌面端 Octo 显示的 6 位配对码一致：<code>'+escape(f.pair)+'</code></p>')+(error?'<p class="error">'+escape(error)+'</p>':'')+
   (f.email&&f.otp_exp>now()?'<form method="post" action="/login/verify">'+hidden(f,key)+'<p>验证码已发送至 <b>'+escape(f.email)+'</b>（5 分钟内有效）。</p><label for="code">8 位邮箱验证码 · Email code</label><input id="code" name="code" required maxlength="8" inputmode="numeric" autocomplete="one-time-code" placeholder="输入 8 位数字验证码"><button>验证并登录 · Verify and sign in</button></form><hr>':'')+
   (emailEnabled?'<form method="post" action="/login/email">'+hidden(f,key)+'<label for="email">'+(f.email&&f.otp_exp>now()?'更换邮箱或重新发送 · Email address':'邮箱验证码注册 / 登录 · Email address')+'</label><input id="email" name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com" value="'+escape(f.email||'')+'"><button>获取验证码 · Continue with email</button></form>':'<p class="note">邮箱验证码服务暂未配置，请先使用 Google 账号登录。</p>')+
   (googleEnabled?'<form method="post" action="/login/google">'+hidden(f,key)+'<button class="secondary">'+googleMark+'<span>Continue with Google</span></button></form>':'<button class="secondary" disabled>Google · Not configured</button>')+
   '<div class="links"><a href="https://octodesk.cn">octodesk.cn</a><a href="/privacy">隐私政策 · Privacy</a></div>');
 // Unify verified identities sharing the exact same verified email so Google & Email OTP share one account and invites resolve cleanly.
 const account=(provider,identity,email,name)=>{
   const normalized=email.trim().toLowerCase();
   const linked=get('SELECT account FROM account_identities WHERE identity=?',identity);
   if(linked){
     run('UPDATE accounts SET name=?,email=? WHERE id=?',name,normalized,linked.account);
     return linked.account;
   }
   const sameEmail=all('SELECT id,name,provider FROM accounts WHERE lower(email)=?',normalized);
   if(sameEmail.length===1){
     const target=sameEmail[0];
     run('INSERT OR IGNORE INTO account_identities(identity,account,provider) VALUES(?,?,?)',identity,target.id,provider);
     if(provider==='google'&&name&&target.name===normalized.split('@')[0])run('UPDATE accounts SET name=? WHERE id=?',name,target.id);
     return target.id;
   }
   const id=rnd();
   db.exec('BEGIN IMMEDIATE');
   try{
     run('INSERT INTO accounts VALUES(?,?,?,?,?)',id,identity,normalized,name,provider);
     run('INSERT INTO account_identities(identity,account,provider) VALUES(?,?,?)',identity,id,provider);
     db.exec('COMMIT');
   }catch(e){db.exec('ROLLBACK');throw e;}
   return id;
 };
 const publicAccount=id=>get('SELECT id,email,name,provider FROM accounts WHERE id=?',id);
 const finish=(id,user)=>{const f=flow(id);if(f.account)throw bad('Sign-in already approved.',409);run('UPDATE flows SET account=?,otp=NULL,state=NULL,verifier=NULL,nonce=NULL WHERE id=?',user,id);};
 const authSession=req=>{const auth=req.headers.get('authorization')||'';if(!auth.startsWith('Bearer '))throw bad('Not signed in',401);const s=get('SELECT * FROM sessions WHERE token=?',hash(auth.slice(7)));if(!s||s.expires<=now())throw bad('Session expired',401);return s;};
 const parse=async req=>{const text=await req.text();if(text.length>(new URL(req.url).pathname.startsWith('/v1/relay/')?2600000:8192))throw bad('Request too large',413);return req.headers.get('content-type')?.includes('application/json')?JSON.parse(text):Object.fromEntries(new URLSearchParams(text));};
 let jwksCache=null;
 async function verifyGoogle(idToken,nonce){
   const parts=String(idToken||'').split('.');if(parts.length!==3)throw bad('Invalid Google identity',401);
   const [header,payload,sig]=parts;let h,c;
   try{h=JSON.parse(Buffer.from(header,'base64url'));c=JSON.parse(Buffer.from(payload,'base64url'));}catch{throw bad('Invalid Google identity',401);}
   if(h.alg!=='RS256'||typeof h.kid!=='string'||!['https://accounts.google.com','accounts.google.com'].includes(c.iss)||c.aud!==opts.googleClientId||c.azp&&c.azp!==opts.googleClientId||!Number.isFinite(c.exp)||c.exp*1000<=now()||!equal(c.nonce,nonce)||typeof c.sub!=='string'||!validEmail(c.email)||c.email_verified!==true)throw bad('Google identity verification failed',401);
   if(!jwksCache||jwksCache.until<=now()||!jwksCache.keys.some(k=>k.kid===h.kid)){
     const r=await fetcher('https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(8000),redirect:'error'});if(!r.ok)throw bad('Unable to verify Google identity',502);
     const keys=(await r.json()).keys;if(!Array.isArray(keys))throw bad('Unable to verify Google identity',502);jwksCache={keys,until:now()+300000};
   }
   const jwk=jwksCache.keys.find(k=>k.kid===h.kid&&k.kty==='RSA');if(!jwk||!verify('RSA-SHA256',Buffer.from(header+'.'+payload),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(sig,'base64url')))throw bad('Google signature verification failed',401);
   return c;
 }
 async function route(req,ip='local'){
  const url=new URL(req.url),path=url.pathname,rawMethod=req.method,isHead=rawMethod==='HEAD',method=isHead?'GET':rawMethod;
  const web=!path.startsWith('/v1/');
  // The public website proxies /v1/site/* here, so that one anonymous counter path
  // is exempt from the strict same-origin guard (it stores no identifiers).
  const siteEvent=path==='/v1/site/event';
  let result;
  try{
   if(!siteEvent&&url.origin!==origin)throw bad('Invalid origin',403);
   if(method==='POST'&&web&&req.headers.get('origin')!==origin)throw bad('Invalid origin',403);
   if(method==='GET'&&path==='/'){
    result=doc('<h1>Octo Account</h1><p>One Creator. Thousandfold Output.</p><p>Octo 是本地优先的 macOS AI 项目工作台。此域名提供账号授权、跨网络协同中继与手机远程工作台服务。</p><div class="links"><a href="https://octodesk.cn">官网 octodesk.cn</a><a href="/mobile">手机远程工作台</a><a href="https://github.com/DavideLeee/Octo/releases">下载 macOS 版</a><a href="/privacy">Privacy information</a></div>');
   }else if(method==='GET'&&path==='/privacy'){
    result=doc('<h1>Octo privacy information</h1><p>Octo is a local-first project application. Signing in is optional for local projects.</p><h2>Account data</h2><p>When you sign in, the account service stores your verified email address, display name, provider and an account identifier. Verified Google and email sign-ins using the same verified email address link to the same Octo account. For Google sign-in, Octo requests only OpenID, email and basic profile information, and verifies the resulting identity. Octo does not request access to your Google Drive, Gmail, contacts or calendar.</p><h2>Shared projects</h2><p>When you enable cross-network collaboration, project titles, goals, chat history, plan and progress summaries, file names and descriptions, participant accounts, device names, and project commands are synchronized through the Octo account service. Local documents, file contents, model API keys, and local Agent sessions are not uploaded automatically by this collaboration service. Project chat may contain information you or an Agent choose to include, so do not share confidential material unless you have permission.</p><h2>Storage and access</h2><p>Connections use HTTPS. The relay is not end-to-end encrypted. Accepted project members can read shared project information, and the service operator can access server-side data. The account service stores session-token hashes and retains shared records on its server. Local Agents and model providers have their own data practices. Octo does not sell account data or use Google identity data for advertising.</p><h2>Control</h2><p>Sign out to revoke the current session. Project owners can remove members and disable sharing, and members can leave a project at any time; disabling sharing revokes access but does not automatically delete historical cloud records. To request account or cloud-data deletion, contact the project operator through the <a href="https://github.com/DavideLeee/Octo">Octo repository</a>. Do not post private account information or project contents in public issues.</p><div class="links"><a href="https://octodesk.cn">octodesk.cn</a><a href="/">Back to Octo</a></div>');
   }else if(method==='GET'&&path==='/mobile'){
    result=new Response(mobilePage(!!mobileSession(req),{wechat:isWeChat(req)}),{headers:{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
   }else if(method==='GET'&&path==='/mobile/app.js'){
    result=new Response(mobileScript,{headers:{'Content-Type':'text/javascript; charset=utf-8'}});
   }else if(method==='GET'&&path==='/mobile/sw.js'){
    result=new Response(mobileWorker,{headers:{'Content-Type':'text/javascript; charset=utf-8','Service-Worker-Allowed':'/mobile'}});
   }else if(method==='GET'&&path==='/mobile/manifest.json'){result=json(mobileManifest);
   }else if(method==='GET'&&path==='/mobile/icon.svg'){result=new Response(mobileIcon,{headers:{'Content-Type':'image/svg+xml'}});
   }else if(method==='POST'&&path==='/mobile/start'){
    cleanup();limit('start:'+ip,60,600000);const id=rnd();
    db.exec('BEGIN IMMEDIATE');try{run('INSERT INTO flows(id,poll,pair,expires) VALUES(?,?,?,?)',id,hash(rnd()),String(randomInt(100000,1000000)),now()+10*60000);run('INSERT INTO mobile_flows VALUES(?)',id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
    result=redirect('/login?session='+id);
   }else if(method==='POST'&&path.startsWith('/v1/mobile/')){
    if(req.headers.get('origin')!==origin)throw bad('Invalid origin',403);
    const s=mobileSession(req);if(!s)throw bad('Not signed in',401);
    const op=path.slice('/v1/mobile/'.length);
    if(op==='logout'){run('DELETE FROM mobile_sessions WHERE token=?',s.token);result=json({signedOut:true});result.headers.set('Set-Cookie',cookieHeader('',0));}
    else{
     if(!['list','get','accept','decline','leave','command','history','receipts'].includes(op))throw bad('Unsupported mobile action',403);
     const data=await parse(req);const d={device:s.device,secret:createHmac('sha256',secret).update('mobile:'+s.raw).digest('base64url')};
     await relay('/v1/relay/register',s.account,{...d,name:'Mobile',kind:'mobile'});
     const response=await relay('/v1/relay/'+op,s.account,{...data,...d});
     result=json(op==='list'?{...response,account:publicAccount(s.account)}:response);
    }
   }else if(method==='POST'&&path==='/v1/desktop/start'){
    cleanup();limit('start:'+ip,60,600000);const id=rnd(),poll=rnd(),pair=String(randomInt(100000,1000000)),expires=now()+10*60000;
    run('INSERT INTO flows(id,poll,pair,expires) VALUES(?,?,?,?)',id,hash(poll),pair,expires);
    result=json({id,poll,code:pair,url:origin+'/login?session='+id,expires,methods:{email:emailEnabled,google:googleEnabled}});
   }else if(method==='POST'&&['/v1/desktop/poll','/v1/desktop/cancel'].includes(path)){
    const data=await parse(req);const f=flow(data.id);if(mobileFlow(f.id)||!equal(hash(data.poll),f.poll))throw bad('Invalid sign-in secret',403);
    if(path.endsWith('/cancel')){run('DELETE FROM flows WHERE id=?',f.id);result=json({cancelled:true});}
    else if(!f.account)result=json({status:'pending'});
    else {
      const token=rnd(),expires=now()+30*86400000;
      db.exec('BEGIN IMMEDIATE');try{run('UPDATE flows SET consumed=1 WHERE id=? AND consumed=0',f.id);run('INSERT INTO sessions VALUES(?,?,?)',hash(token),f.account,expires);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
      result=json({status:'authenticated',token,expires,account:publicAccount(f.account)});
    }
   }else if(method==='POST'&&path.startsWith('/v1/relay/')){const session=authSession(req);result=json(await relay(path,session.account,await parse(req)));
   }else if(method==='GET'&&path==='/v1/me'){const s=authSession(req);result=json({account:publicAccount(s.account),expires:s.expires});}
   else if(method==='POST'&&path==='/v1/logout'){const s=authSession(req);run('DELETE FROM sessions WHERE token=?',s.token);result=json({signedOut:true});}
   // Anonymous, cookieless counters only: no IP, no User-Agent, no account, no identifiers are stored.
   else if(method==='POST'&&path==='/v1/site/event'){
    limit('site:'+ip,240,600000);
    const data=await parse(req);
    const type=data.type==='download'?'download':'view';
    const p=String(data.path||'/').replace(/[^a-zA-Z0-9/_-]/g,'').slice(0,80)||'/';
    const platform=['mac','win'].includes(data.platform)?data.platform:'';
    const day=new Date(now()).toISOString().slice(0,10);
    run('INSERT INTO site_events(day,type,path,platform,count) VALUES(?,?,?,?,1) ON CONFLICT(day,type,path,platform) DO UPDATE SET count=count+1',day,type,p,platform);
    result=json({ok:true});
   }else if(method==='POST'&&path==='/v1/usage/ping'){
    limit('usage:'+ip,60,600000);
    const data=await parse(req);
    const install=String(data.install||'');
    if(!/^[a-f0-9-]{16,64}$/.test(install))throw bad('Invalid install id');
    const version=String(data.version||'').slice(0,20);
    const platform=['darwin','win32','linux'].includes(data.platform)?data.platform:'other';
    const day=new Date(now()).toISOString().slice(0,10);
    run('INSERT OR IGNORE INTO usage_pings(install,day,version,platform) VALUES(?,?,?,?)',install,day,version,platform);
    result=json({ok:true});
   }
   else if(method==='GET'&&path==='/login'){
    const sessionId=url.searchParams.get('session');
    if(!sessionId){result=redirect('/mobile');}
    else{
      const raw=get('SELECT * FROM flows WHERE id=?',String(sessionId));
      const isMob=!!(raw&&mobileFlow(raw.id));
      const curKey=cookie(req);
      const mismatch=isMob&&(raw.expires<=now()||raw.consumed||!!(raw.browser&&(!curKey||!equal(hash(curKey),raw.browser))));
      if(mismatch){
        cleanup();limit('start:'+ip,60,600000);
        const fresh=newMobileFlow();
        result=redirect('/login?session='+fresh.id,{'Set-Cookie':fresh.cookie});
      }else{
        const f=flow(sessionId);let key=curKey,headers={};
        if(f.browser)browser(req,f);else {
          key=rnd();run('UPDATE flows SET browser=? WHERE id=?',hash(key),f.id);
          headers={'Set-Cookie':browserCookie(key)};
        }
        result=f.account?finishPage(f):page(f,key,'',{wechat:isWeChat(req),switched:url.searchParams.get('switched')==='1'});for(const [k,v] of Object.entries(headers))result.headers.set(k,v);
      }
    }
   }else if(method==='POST'&&['/login/email','/login/verify','/login/google'].includes(path)){
    const data=await parse(req),f=flow(data.id),key=browser(req,f,data.csrf);
    if(f.account)throw bad('Already signed in',409);
    if(path==='/login/email'){
     if(!emailEnabled)throw bad('Email delivery is not configured',503);
     const email=String(data.email||'').trim().toLowerCase();
     if(!validEmail(email))throw bad('Enter a valid email address');
     if(f.sent&&now()-f.sent<60000)throw bad('Wait one minute before requesting another code',429);
     limit('mail-ip:'+ip,20,3600000);limit('mail:'+email,5,3600000);
     const code=String(randomInt(10000000,100000000));
     run('UPDATE flows SET email=?,otp=?,otp_exp=?,attempts=0,sent=? WHERE id=?',email,otpHash(f.id,email,code),now()+5*60000,now(),f.id);
     try{await opts.sendEmail({email,code});}catch{run('UPDATE flows SET otp=NULL,otp_exp=0 WHERE id=?',f.id);throw bad('Email could not be sent. Please try again later.',502);}
     result=page(flow(f.id),key,'',{wechat:isWeChat(req)});
    }else if(path==='/login/verify'){
     if(!f.otp||f.otp_exp<=now()||f.attempts>=5)throw bad('Code expired. Request a new code.',410);
     run('UPDATE flows SET attempts=attempts+1 WHERE id=?',f.id);
     if(!equal(otpHash(f.id,f.email,String(data.code||'').trim()),f.otp))result=page(flow(f.id),key,'Incorrect code. Try again.',{wechat:isWeChat(req)});
     else {finish(f.id,account('email','email:'+f.email,f.email,cleanName('',f.email)));result=finishPage(flow(f.id));}
    }else{
     if(!googleEnabled)throw bad('Google sign-in is not configured',503);
     const state=rnd(),verifier=rnd(),nonce=rnd();run('UPDATE flows SET state=?,verifier=?,nonce=? WHERE id=?',hash(state),verifier,nonce,f.id);
     const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');u.search=new URLSearchParams({client_id:opts.googleClientId,redirect_uri:callback,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'S256',prompt:'select_account'}).toString();
     result=new Response(null,{status:303,headers:{Location:u.href}});
    }
   }else if(method==='GET'&&path==='/oauth/google/callback'){
    if(!googleEnabled)throw bad('Google sign-in is not configured',503);
    const state=url.searchParams.get('state'),f=state&&get('SELECT * FROM flows WHERE state=?',hash(state));if(!f)throw bad('Invalid Google authorization state',403);
    const isMob=mobileFlow(f.id);
    if(isMob){
      const curKey=cookie(req);
      if(!curKey||!equal(hash(curKey),f.browser)){
        run('UPDATE flows SET state=NULL,verifier=NULL,nonce=NULL WHERE id=?',f.id);
        cleanup();limit('start:'+ip,60,600000);
        const fresh=newMobileFlow();
        result=redirect('/login?session='+fresh.id+'&switched=1',{'Set-Cookie':fresh.cookie});
      }
    }
    if(!result){
    flow(f.id);browser(req,f);run('UPDATE flows SET state=NULL,verifier=NULL,nonce=NULL WHERE id=?',f.id);
    if(url.searchParams.has('error')||!url.searchParams.get('code'))throw bad('Google authorization was cancelled',400);
    const r=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:url.searchParams.get('code'),client_id:opts.googleClientId,client_secret:opts.googleClientSecret,redirect_uri:callback,grant_type:'authorization_code',code_verifier:f.verifier}),signal:AbortSignal.timeout(8000),redirect:'error'});
    if(!r.ok)throw bad('Google token exchange failed',502);
    const c=await verifyGoogle((await r.json()).id_token,f.nonce);
    finish(f.id,account('google','google:'+c.sub,c.email.toLowerCase(),cleanName(c.name,c.email)));result=finishPage(flow(f.id));
    }
   }else result=web?doc('<h1>Octo</h1><p>Start sign-in from your desktop app.</p>',404):json({error:'Not found'},404);
  }catch(e){const message=e.status?e.message:'Account service temporarily unavailable';result=web?doc('<h1>Sign-in unavailable</h1><p class="error">'+escape(message)+'</p><p>Return to Octo and try again.</p>',e.status||500):json({error:message},e.status||500);}
  result.headers.set('Cache-Control','no-store');result.headers.set('Referrer-Policy','same-origin');result.headers.set('X-Content-Type-Options','nosniff');if(origin.startsWith('https:'))result.headers.set('Strict-Transport-Security','max-age=31536000');
  if(isHead)return new Response(null,{status:result.status,headers:result.headers});
  return result;
 }
 return {handle:route,close:()=>db.close(),origin};
}

export function authOptions(env=process.env){
 const origin=validateOrigin(env.OCTO_AUTH_ORIGIN||'http://127.0.0.1:8787');
 const dev=env.OCTO_AUTH_DEV==='1';
 if(dev&&!origin.startsWith('http://127.0.0.1:')&&!origin.startsWith('http://localhost:'))throw Error('Development outbox is permitted only on HTTP loopback');
 const outbox=env.OCTO_AUTH_DEV_OUTBOX||'.data/auth-dev/outbox.jsonl';
 const otpText=code=>'你的 Octo 登录验证码为 '+code+'，5 分钟内有效。如非本人操作请忽略。\n\nYour Octo verification code is '+code+'. It expires in 5 minutes. If you did not request it, ignore this email.';
 let sendEmail;
 if(dev){
  mkdirSync(dirname(outbox),{recursive:true,mode:0o700});
  sendEmail=async ({email,code})=>{appendFileSync(outbox,JSON.stringify({email,code,created:new Date().toISOString()})+'\n',{mode:0o600});chmodSync(outbox,0o600);};
 }else if(env.OCTO_RESEND_API_KEY&&env.OCTO_EMAIL_FROM){
  sendEmail=async ({email,code})=>{
   const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env.OCTO_RESEND_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({from:env.OCTO_EMAIL_FROM,to:[email],subject:'Octo 登录验证码 · Your sign-in code',text:otpText(code)}),signal:AbortSignal.timeout(8000),redirect:'error'});
   if(!r.ok)throw Error('Delivery failed');
  };
 }else if(env.OCTO_SMTP_HOST&&env.OCTO_SMTP_USER&&env.OCTO_SMTP_PASS&&env.OCTO_EMAIL_FROM){
  const port=Number(env.OCTO_SMTP_PORT||465);
  const secure=env.OCTO_SMTP_SECURE==='1'?true:env.OCTO_SMTP_SECURE==='0'?false:port===465;
  sendEmail=async ({email,code})=>{
   await sendSmtpMail({host:env.OCTO_SMTP_HOST,port,user:env.OCTO_SMTP_USER,pass:env.OCTO_SMTP_PASS,from:env.OCTO_EMAIL_FROM,to:email,subject:'Octo 登录验证码 · Your sign-in code',text:otpText(code),secure});
  };
 }
 if(!dev&&!origin.startsWith('https:'))throw Error('Production auth requires an HTTPS public origin');
 if(!dev&&!env.OCTO_AUTH_DB)throw Error('Set OCTO_AUTH_DB to a persistent private database path');
 return {origin,dev,relayEnabled:dev||env.OCTO_RELAY_ENABLED==='1',secret:env.OCTO_AUTH_SECRET||(dev?rnd():''),dbPath:env.OCTO_AUTH_DB||(dev?'.data/auth-dev/accounts.sqlite':undefined),sendEmail,googleClientId:env.OCTO_GOOGLE_CLIENT_ID,googleClientSecret:env.OCTO_GOOGLE_CLIENT_SECRET};
}
export async function listenAuth(service,{host='127.0.0.1',port=8787}={}){
 const server=createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  try{
   let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>(req.url?.startsWith('/v1/relay/')?2600000:8192)){res.writeHead(413);res.end();return;}chunks.push(c);}
   const url=new URL(req.url,service.origin);if(url.origin!==service.origin){res.writeHead(403);res.end();return;}
   const r=await service.handle(new Request(url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})}),req.socket.remoteAddress||'unknown');
   res.writeHead(r.status,Object.fromEntries(r.headers.entries()));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(400);res.end();}
 });
 await new Promise((resolve,reject)=>server.once('error',reject).listen(port,host,resolve));return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dev=process.argv.includes('--dev');if(dev)process.env.OCTO_AUTH_DEV='1';
 const options=authOptions();const service=createAuthService(options);
 const host=process.env.OCTO_AUTH_BIND||'127.0.0.1';if(process.env.OCTO_AUTH_DEV==='1'&&!['127.0.0.1','::1'].includes(host))throw Error('Development server must bind to loopback');
 const server=await listenAuth(service,{host,port:Number(process.env.OCTO_AUTH_PORT||8787)});
 console.log('Octo account service ready: '+service.origin+(process.env.OCTO_AUTH_DEV==='1'?' (development outbox only)':''));
 const stop=()=>server.close(()=>{service.close();process.exit()});process.on('SIGTERM',stop);process.on('SIGINT',stop);
}

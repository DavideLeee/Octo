import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
function readVersion(url) {
  try {
    const p=JSON.parse(readFileSync(url,"utf8"));
    return p.name==="octo-desktop"&&/^\d+\.\d+\.\d+$/.test(p.version)?p.version:null;
  } catch { return null; }
}
const manifest=new URL("../package.json",import.meta.url);
const bundle=import.meta.url.includes("/Octo.app/Contents/Resources/");
const source=bundle?new URL("../../../../package.json",import.meta.url):manifest;
const installed=bundle?manifest:new URL("../Octo.app/Contents/Resources/package.json",import.meta.url);
const current=readVersion(manifest)||"未知";
function compare(a,b){
  if(!a||!b||a==="未知"||b==="未知")return 0;
  const x=a.split(".").map(Number),y=b.split(".").map(Number);
  for(let i=0;i<3;i++)if(x[i]!==y[i])return Math.sign(x[i]-y[i]);
  return 0;
}
export function versionStatus(running,sourceVersion,builtVersion){
  const candidates=[sourceVersion,builtVersion].filter(Boolean).sort(compare);
  const latest=candidates.at(-1)||null;
  const suffix="尚未配置在线更新渠道，无法判断公开发布版本。";
  if(running==="未知")return {current:running,latest,status:"unknown",message:"无法读取当前版本。"+suffix};
  if(compare(builtVersion,running)>0&&compare(builtVersion,sourceVersion)>=0)
    return {current:running,latest,status:"restart",message:"已检测到本地新版 "+builtVersion+"，请重新打开新版 Octo。"+suffix};
  if(compare(sourceVersion,running)>0)
    return {current:running,latest,status:"build",message:"本地开发目录有新版 "+sourceVersion+"，需要构建并打开新版。"+suffix};
  if(sourceVersion)return {current:running,latest,status:"local-current",message:"已是本地开发目录最新版本（"+running+"）。"+suffix};
  return {current:running,latest,status:"no-channel",message:"当前版本 "+running+"。"+suffix};
}
export function versionInfo(check=false){
  return check?versionStatus(current,readVersion(source),readVersion(installed)):{current};
}

const releasePage='https://github.com/DavideLeee/Octo/releases';
const websiteUrl='https://octodesk.cn';
export async function onlineVersionInfo({fetcher=fetch,local=versionInfo(true),platform=process.platform}={}){
  try{
    const response=await fetcher('https://api.github.com/repos/DavideLeee/Octo/releases/latest',{
      headers:{Accept:'application/vnd.github+json','User-Agent':'Octo-desktop'},redirect:'error',signal:AbortSignal.timeout(5000)
    });
    if(!response.ok)throw Error('release lookup failed');
    const release=await response.json(),match=/^v(\d+\.\d+\.\d+)$/.exec(release.tag_name||'');
    if(!match||release.draft||release.prerelease||!Array.isArray(release.assets))throw Error('invalid release');
    const latest=match[1];
    const suffixes=platform==='win32'?['windows-setup.exe','windows.zip']:['macos-arm64.dmg','macos-arm64.zip'];
    const autoSuffixes=platform==='win32'?['windows-setup.exe']:['macos-arm64.zip'];
    const findAsset=list=>list.map(s=>'Octo-'+latest+'-'+s).filter(f=>release.assets.some(a=>a.name===f+'.sha256')).map(f=>({pkg:release.assets.find(a=>a.name===f),sha:release.assets.find(a=>a.name===f+'.sha256')})).find(x=>x.pkg&&x.sha);
    const matched=findAsset(suffixes);
    if(!matched)throw Error('missing package');
    const autoMatched=findAsset(autoSuffixes)||matched;
    const validReleaseUrl=u=>typeof u==='string'&&u.startsWith('https://github.com/DavideLeee/Octo/releases/download/v'+latest+'/');
    const downloadUrl=validReleaseUrl(matched.pkg.browser_download_url)?matched.pkg.browser_download_url:releasePage;
    const autoUrl=validReleaseUrl(autoMatched.pkg.browser_download_url)?autoMatched.pkg.browser_download_url:'';
    const autoShaUrl=validReleaseUrl(autoMatched.sha.browser_download_url)?autoMatched.sha.browser_download_url:'';
    const message=compare(latest,local.current)>0?'发现公开新版 '+latest+'。可一键下载安装，或从官网下载。':
      compare(local.current,latest)>0?'当前为开发版 '+local.current+'，最新公开版 '+latest+'。':'已是最新公开版本（'+latest+'）。';
    return {...local,online:true,publicLatest:latest,releasePage,downloadUrl,autoUrl,autoShaUrl,autoFile:autoMatched.pkg.name,websiteUrl,publishedAt:release.published_at||'',status:local.current==='未知'?'unknown':compare(latest,local.current)>0?'available':compare(local.current,latest)>0?'development':'current',message};
  }catch{
    return {...local,online:false,releasePage,websiteUrl,message:local.message.replace('尚未配置在线更新渠道，无法判断公开发布版本。','暂时无法连接 GitHub，不能确认最新公开版本。')};
  }
}

export async function downloadAndVerifyUpdate({ fetcher=fetch, platform=process.platform, local=versionInfo(true) }={}) {
  const info=await onlineVersionInfo({fetcher,local,platform});
  if(!info.online||info.status!=='available') throw Error(info.online?'当前已是最新版本，无需更新。':'暂时无法连接 GitHub，请稍后再试。');
  if(!info.autoUrl||!info.autoShaUrl||!info.autoFile) throw Error('未找到可自动校验的安装包，请前往官网下载。');
  const expectedPrefix='https://github.com/DavideLeee/Octo/releases/download/v'+info.publicLatest+'/';
  if(!info.autoUrl.startsWith(expectedPrefix)||!info.autoShaUrl.startsWith(expectedPrefix)) throw Error('更新包来源地址异常，已拒绝下载。');
  const shaRes=await fetcher(info.autoShaUrl,{headers:{'User-Agent':'Octo-desktop'},signal:AbortSignal.timeout(20000)});
  if(!shaRes.ok) throw Error('无法获取更新包校验码（'+shaRes.status+'）。');
  const shaText=(await shaRes.text()).trim();
  const shaMatch=/^([a-f0-9]{64})\b/i.exec(shaText);
  if(!shaMatch) throw Error('更新包校验码格式无效。');
  const expectedSha=shaMatch[1].toLowerCase();
  const pkgRes=await fetcher(info.autoUrl,{headers:{'User-Agent':'Octo-desktop'},signal:AbortSignal.timeout(180000)});
  if(!pkgRes.ok) throw Error('更新包下载失败（'+pkgRes.status+'）。');
  const buf=Buffer.from(await pkgRes.arrayBuffer());
  if(buf.length<10000) throw Error('下载的更新包不完整。');
  const actualSha=createHash('sha256').update(buf).digest('hex');
  if(actualSha!==expectedSha) throw Error('更新包 SHA256 校验未通过，已中止安装。');
  const stage=mkdtempSync(join(tmpdir(),'octo-upd-'));
  const filePath=join(stage,info.autoFile);
  try{
    writeFileSync(filePath,buf,{mode:0o600});
  }catch(err){
    rmSync(stage,{recursive:true,force:true});
    throw err;
  }
  return { ok:true, version:info.publicLatest, filePath, sha256:actualSha, platform };
}

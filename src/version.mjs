import { readFileSync } from "node:fs";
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
    const pkg=suffixes.map(s=>'Octo-'+latest+'-'+s).filter(f=>release.assets.some(a=>a.name===f+'.sha256')).map(f=>release.assets.find(a=>a.name===f)).find(Boolean);
    if(!pkg)throw Error('missing package');
    const downloadUrl=typeof pkg.browser_download_url==='string'&&pkg.browser_download_url.startsWith('https://github.com/DavideLeee/Octo/releases/download/')?pkg.browser_download_url:releasePage;
    const message=compare(latest,local.current)>0?'发现公开新版 '+latest+'。请从 GitHub 或官网下载并安装。':
      compare(local.current,latest)>0?'当前为开发版 '+local.current+'，最新公开版 '+latest+'。':'已是最新公开版本（'+latest+'）。';
    return {...local,online:true,publicLatest:latest,releasePage,downloadUrl,websiteUrl,publishedAt:release.published_at||'',status:local.current==='未知'?'unknown':compare(latest,local.current)>0?'available':compare(local.current,latest)>0?'development':'current',message};
  }catch{
    return {...local,online:false,releasePage,websiteUrl,message:local.message.replace('尚未配置在线更新渠道，无法判断公开发布版本。','暂时无法连接 GitHub，不能确认最新公开版本。')};
  }
}

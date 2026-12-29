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

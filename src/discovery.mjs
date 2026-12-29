import {execFileSync} from "node:child_process";
import {win32,join} from "node:path";
import {statSync,readdirSync} from "node:fs";
import {homedir} from "node:os";

const file=p=>{try{return statSync(p).isFile()}catch{return false}};
const children=p=>{try{return readdirSync(p,{withFileTypes:true}).filter(x=>x.isDirectory()).map(x=>x.name)}catch{return []}};
let registered;
export function refreshDiscovery(){registered=undefined}
function registry(env){
  if(!env.SystemRoot)return [];
  if(registered)return registered;
  const ps=win32.join(env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe");
  const cmd=`[Console]::OutputEncoding=[Text.Encoding]::UTF8
$keys=@('HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion')
foreach($k in $keys){
  $app=Get-Item "$k\\App Paths\\WorkBuddy.exe" -ErrorAction SilentlyContinue; if($app){$app.GetValue('')}
  Get-ItemProperty "$k\\Uninstall\\*" -ErrorAction SilentlyContinue | Where-Object {$_.DisplayName -match '^WorkBuddy( |$)'} | ForEach-Object {$_.InstallLocation; $_.DisplayIcon}
}
Get-Process WorkBuddy -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Path -Unique
exit 0`;
  try{
    const output=execFileSync(ps,["-NoProfile","-NonInteractive","-Command",cmd],{windowsHide:true,encoding:"utf8",timeout:4000});
    registered=output.split(/\r?\n/).map(x=>x.trim().replace(/,\s*-?\d+$/,"").replace(/^"|"$/g,"")).filter(x=>/^[A-Za-z]:[\\/]/.test(x)).map(x=>/\.exe$/i.test(x)?win32.dirname(x):x);
  }catch{registered=[]}
  return registered;
}
export function locateBuddy({platform=process.platform,env=process.env,home=homedir(),has=file,list=children,registryRoots=registry,extra=""}={}){
  const win=platform==="win32", path=win?win32.join:join;
  const roots=win?[env.LOCALAPPDATA&&path(env.LOCALAPPDATA,"Programs","WorkBuddy"),env.LOCALAPPDATA&&path(env.LOCALAPPDATA,"WorkBuddy"),...[env.ProgramFiles,env["ProgramFiles(x86)"],env.ProgramW6432].filter(Boolean).map(x=>path(x,"WorkBuddy"))]:
    ["/Applications/WorkBuddy.app",path(home,"Applications","WorkBuddy.app")];
  let desktop=false;
  function scan(root){
    const dirs=win?[root,...list(root).filter(s=>/^(?:app-|v)?\d+(?:\.\d+)+(?:[-+][\w.-]+)?$/i.test(s)).sort((a,b)=>b.localeCompare(a,"en",{numeric:true})).map(x=>path(root,x))]:[root];
    for(const base of dirs){
      const resources=win?path(base,"resources"):path(base,"Contents","Resources");
      const entry=path(resources,"app.asar.unpacked","cli","dist","codebuddy-lite-wb.mjs");
      if(has(entry))return {entry,desktop:true};
      if(has(win?path(base,"WorkBuddy.exe"):path(base,"Contents","MacOS","WorkBuddy")))desktop=true;
    }
  }
  if(extra)return scan(extra)||{desktop};
  for(const root of new Set([env.OCTO_WORKBUDDY_DIR,...roots].filter(Boolean))){
    const hit=scan(root);if(hit)return hit;
  }
  if(win)for(const root of new Set(registryRoots(env))){const hit=scan(root);if(hit)return hit}
  return {desktop};
}

import {readFileSync,writeFileSync,renameSync,statSync,realpathSync,accessSync,constants} from 'node:fs';
import {join,isAbsolute} from 'node:path';
export const runtimeDefaults=Object.freeze({maxProjects:3,helperParallelism:2,callLimit:60,days:0,mode:'auto',retries:3,preference:'质量',keepAwake:true,sendKey:'enter',defaultAgent:'',defaultModel:'',defaultFolder:'',usageStats:false});
export function validateRuntime(base,patch){
 const out={...base};
 for(const [k,v] of Object.entries(patch||{})){
  if(!Object.hasOwn(runtimeDefaults,k))throw Error('未知设置：'+k);
  const ranges={maxProjects:[1,10],helperParallelism:[1,4],callLimit:[10,5000],retries:[1,5]};
  if(ranges[k]&&(!Number.isInteger(v)||v<ranges[k][0]||v>ranges[k][1]))throw Error('设置超出范围：'+k);
  const enums={days:[0,1,3,7],mode:['auto','step'],preference:['质量','速度','成本'],sendKey:['enter','mod-enter']};
  if(enums[k]&&!enums[k].includes(v))throw Error('设置无效：'+k);
  if((k==='keepAwake'||k==='usageStats')&&typeof v!=='boolean')throw Error('设置无效');
  if(k==='defaultAgent'&&(typeof v!=='string'||!/^[-a-z0-9_]{0,50}$/.test(v)))throw Error('Agent 无效');
  if(k==='defaultModel'&&(typeof v!=='string'||v.length>150||/[\r\n]/.test(v)))throw Error('模型无效');
  if(k==='defaultFolder'&&v){if(typeof v!=='string'||!isAbsolute(v)||!statSync(v).isDirectory())throw Error('选择有效的本地文件夹');accessSync(v,constants.W_OK);out[k]=realpathSync(v);continue;}
  if(k==='defaultFolder'&&v!=='')throw Error('文件夹无效');
  out[k]=v;
 }
 return out;
}
export function loadRuntime(dir){let out={...runtimeDefaults};try{const data=JSON.parse(readFileSync(join(dir,'.runtime-preferences'),'utf8'));for(const [k,v] of Object.entries(data)){try{out=validateRuntime(out,{[k]:v});}catch{}}}catch{}return out;}
export function saveRuntime(dir,base,patch){const out=validateRuntime(base,patch);const path=join(dir,'.runtime-preferences');writeFileSync(path+'.tmp',JSON.stringify(out),{mode:0o600});renameSync(path+'.tmp',path);return out;}

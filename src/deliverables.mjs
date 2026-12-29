import {lstatSync,realpathSync} from 'node:fs';
import {basename,relative,join,isAbsolute} from 'node:path';
const safe=(path,root)=>{try{if(!root||!isAbsolute(path)||lstatSync(path).isSymbolicLink())return false;const realRoot=realpathSync(root),target=realpathSync(path),rel=relative(realRoot,target);return !!rel&&!/^\.\.(?:[\\/]|$)/.test(rel)&&!isAbsolute(rel)&&(lstatSync(target).isFile()||lstatSync(target).isDirectory());}catch{return false;}};
const mainType=name=>/\.(docx|pdf|pptx|xlsx|html|md|ipynb|csv|parquet|py|js|ts|r)$/i.test(name)&&!/^Octo-交付摘要-/.test(name);
const clip=(x,n=500)=>typeof x==='string'?x.slice(0,n):'';
export function deliverableView(p,{outputs=[],shared=false}={}){
 const root=p.workspace?.folder,accepted=new Map(),groups=[];
 for(const [i,a] of (p.accepted||[]).entries()){
  const group={id:a.id||'legacy-'+i,nodeIds:(a.nodeIds||[]).filter(id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(id)),title:clip(a.task||a.reason||'交付 '+(i+1),120),reason:clip(a.reason||a.coreSummary||'',900),summary:clip(a.summary,2400),recheck:!!a.recheck,time:a.time||0,files:[]};
  for(const path of a.files||[]){
   if(typeof path!=='string'||accepted.has(path))continue;
   const ann=a.artifacts?.find(x=>x.path===path),name=basename(path);
   const f={name,path,title:clip(ann?.title,100)||name,purpose:clip(ann?.purpose),evidence:clip(ann?.evidence),primary:ann?.primary===true,
      verified:!a.recheck,exists:safe(path,root),annotated:!!ann,group:group.id,automatic:/^Octo-交付摘要-/.test(name)};
   accepted.set(path,f);group.files.push(f);
  }
  groups.push(group);
 }
 const all=[...accepted.values()];let primary=all.filter(f=>f.primary&&f.verified&&!f.automatic&&f.exists);
 const inferred=!primary.length;
 if(inferred)primary=all.filter(f=>f.verified&&f.exists&&mainType(f.name)).slice(0,4);
 const ids=new Set(primary.map(x=>x.path));const remaining=all.filter(x=>!ids.has(x.path));
 const other=new Map();
 for(const path of [...Object.values(p.workspace?.files||{}).map(x=>join(root||'',x.name)),...outputs.map(x=>join(root||'',x))]){
  if(!accepted.has(path))other.set(path,{path,name:basename(path),title:basename(path),exists:safe(path,root),verified:false});
 }
 const attachments=(p.attachments||[]).map(x=>({name:x.name||basename(x.path||''),path:x.path,title:x.name||basename(x.path||''),exists:!!x.path&&safe(x.path,root),verified:false}));
 const view={overview:p.doneOverview||null,primary,remaining,groups,other:[...other.values()],attachments,inferred,acceptedCount:groups.filter(g=>!g.recheck).length,recheckCount:groups.filter(g=>g.recheck).length,pending:!!p.delivery,hasStale:!!p.coreSummary?.stale||groups.some(g=>g.recheck)};
 if(!shared)return view;
 // No paths or input attachment names cross the relay. Shared users see only the
 // names of explicitly accepted output files and Core's own project narrative.
 const strip=f=>({name:f.name,title:f.title,purpose:f.purpose,evidence:f.evidence,primary:f.primary,verified:f.verified,annotated:f.annotated,automatic:f.automatic,group:f.group});
 return {...view,primary:primary.slice(0,20).map(strip),remaining:remaining.slice(0,80).map(strip),groups:groups.slice(-40).map(g=>({...g,summary:g.summary.slice(0,1200),files:g.files.slice(0,25).map(strip)})),other:[],attachments:[]};
}

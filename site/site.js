(() => {
  const root = document.documentElement;
  const savedTheme = localStorage.getItem("octo-site-theme");
  if (savedTheme === "dark" || savedTheme === "light") root.dataset.theme = savedTheme;

  const savedLang = localStorage.getItem("octo-site-lang");
  const initialLang = savedLang === "en" || savedLang === "zh" ? savedLang : "zh";
  root.dataset.lang = initialLang;
  root.lang = initialLang === "en" ? "en" : "zh-CN";

  const themeBtn = document.querySelector("[data-toggle-theme]");
  const langBtn = document.querySelector("[data-toggle-lang]");

  function syncButtons() {
    if (themeBtn) {
      const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
      themeBtn.textContent = dark ? "☀" : "☾";
      themeBtn.title = dark ? "浅色模式 / Light" : "深色模式 / Dark";
    }
    if (langBtn) {
      langBtn.textContent = root.dataset.lang === "en" ? "中文" : "EN";
    }
  }

  themeBtn?.addEventListener("click", () => {
    const dark = root.dataset.theme === "dark" || (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const next = dark ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("octo-site-theme", next);
    syncButtons();
  });

  langBtn?.addEventListener("click", () => {
    const next = root.dataset.lang === "en" ? "zh" : "en";
    root.dataset.lang = next;
    root.lang = next === "en" ? "en" : "zh-CN";
    localStorage.setItem("octo-site-lang", next);
    syncButtons();
  });

  syncButtons();

  // Check latest GitHub release assets without blocking render
  const dlMac = document.querySelectorAll("[data-download-mac]");
  const dlWin = document.querySelectorAll("[data-download-win]");
  const verNodes = document.querySelectorAll("[data-latest-version]");
  if (dlMac.length || dlWin.length) {
    fetch("https://api.github.com/repos/DavideLeee/Octo/releases/latest", {
      headers: { Accept: "application/vnd.github+json" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((rel) => {
        if (!rel || rel.draft || rel.prerelease) return;
        const m = /^v(\d+\.\d+\.\d+)$/.exec(rel.tag_name || "");
        if (!m) return;
        const ver = m[1];
        const assets = rel.assets || [];
        const macAsset = assets.find((a) => a.name === `Octo-${ver}-macos-arm64.dmg`) || assets.find((a) => a.name === `Octo-${ver}-macos-arm64.zip`);
        const winAsset = assets.find((a) => a.name === `Octo-${ver}-windows-setup.exe`);
        if (macAsset?.browser_download_url) dlMac.forEach((a) => a.setAttribute("href", macAsset.browser_download_url));
        if (winAsset?.browser_download_url) dlWin.forEach((a) => a.setAttribute("href", winAsset.browser_download_url));
        if (macAsset || winAsset) verNodes.forEach((n) => { n.textContent = "v" + ver; });
      })
      .catch(() => {});
  }
})();

(()=>{
 const desk=document.querySelector('#desk');
 if(!desk)return;
 const projects=[
 ['销售周报|Sales report','已验收|Reviewed','各区合计已对上总表|Totals reconciled','帮我做一页周报，告诉我哪个地区销售额掉得最多。|Make a one-page report. Which region fell most?',
 '初稿漏掉了线上订单。我让帮手重新汇总，再把各区合计和总表核了一遍。华东降幅最大，销售额从 50 万降到 44 万，下降 12%。|I sent the draft back for missing online orders. The totals now match. East fell most, down 12% from 500k to 440k.',
 '为什么退回了初稿？|Why did you reject the draft?', '各区加起来只有 181 万，总表是 200 万。重新查到 19 万线上订单后，两边就对上了。你不用逐行翻原表。|The regions added up to 1.81m against 2m overall. The missing 190k came from online orders.',
 '本周销售额 200 万。华东少了 6 万，是降幅最大的地区。|Sales reached 2m. East had the steepest drop at 60k.',
 '销售周报.pdf|Weekly report.pdf','地区明细.xlsx|Regions.xlsx','核对两周统计口径|Align reporting periods','按地区汇总|Group by region','单独核对线上订单|Check online orders','合计不符就退回重算|Recount if totals differ','交付周报和明细|Deliver report and sheets','本轮已完成，等待你的新要求。|Complete. Ready for your next request.'],
 ['摄影作品集|Portfolio','进行中|Running','正在检查手机布局|Checking mobile layout','把旅行照片做成一个作品集网站。希望朋友在手机上也能舒服地看。|Build a travel portfolio that reads well on a phone.',
 '首页已经做好了。我在检查手机布局时发现，横版标题挡住了竖版照片的人脸。已经退回修改，原图都保留着。|The homepage is ready. The mobile title covered faces in portraits, so I sent it back. Originals are untouched.',
 '现在做到哪了？|How far along are we?','新版已把标题移到照片下方。正在复查窄屏排版，你可以先看已完成的首页和相册。|Captions now sit below the photos. Narrow screens are being checked. The homepage and gallery are ready to preview.',
 '已完成首页和三个主题相册。手机版还在复查，网站尚未发布。|Homepage and three galleries ready. Mobile review pending. Site unpublished.',
 '首页预览.html|Homepage.html','相册目录.md|Gallery.md','整理照片，保留原图|Sort and preserve originals','搭建相册页面|Build galleries','生成小尺寸预览图|Make thumbnails','检查窄屏遮挡，有问题就改版|Check for overlap and revise','交付整站文件|Deliver site files','下一步复查手机布局，通过后打包。|Next, review mobile layouts before packaging.'],
 ['论文图表复现|Paper charts','等你决定|Decision needed','最后一个月有偏差|Last month differs','用这份数据复现论文图 2，有对不上的地方单独标出来。|Reproduce Figure 2 and flag discrepancies.',
 '我让两位帮手分别重算曲线、核对样本。调整起始月份后，前 35 个月都对上了。最后一个月缺两条记录，需要你确认有没有更新的数据。|Two helpers computed the curve and checked the sample. After aligning dates, 35 months match. Two records are missing in the last month. Do you have newer data?',
 '能先给我看结果吗？|Can I see the results?', '可以。Done 里有对照图和差异说明。最后一个月用虚线标出，暂时没有把它算作复现成功。|Yes. Done has the comparison and notes. The last month is dashed and remains unverified.',
 '已核对前 35 个月。第 36 个月缺两条记录，保留差异，等待补充。|35 months verified. Month 36 is missing two records and remains open.',
 '图2对照.png|Figure2.png','差异说明.md|Discrepancies.md','读取图注和样本条件|Read sample criteria','独立计算曲线|Compute curve','核对样本与日期|Audit sample dates','对照原图，偏差超限则复算|Compare and recalculate discrepancies','补齐数据后交付复现脚本|Deliver script after data arrives','等你补充数据，或决定保留缺口。|Waiting for data or your decision to keep the gap.']
 ];
 let project=0,tab=1;
 const asked=new Set();
 function render(){
  const en=document.documentElement.lang==='en';
  const tr=s=>s.split('|')[+en];
  const p=projects[project].map(tr);
  const button=(key,i,label,active)=>'<button data-'+key+'="'+i+'" aria-pressed="'+active+'">'+label+'</button>';
  const tabs=['Done','Chat','Plan'];
  const status='<small class="state s'+project+'">'+p[1]+'</small>';
  const summary='<div class="reply"><b>Octo</b><p>'+p[4]+'</p></div>';
  const chat='<div class="bubble">'+p[3]+'</div>'+summary+(asked.has(project)?'<div class="bubble">'+p[5]+'</div><p>'+p[6]+'</p>':'<button class="ask" data-ask>'+p[5]+' ↗</button>');
  const sample=[
   {count:4,events:[
    ['16:42','已验收|Accepted','核对帮手|Reviewer','各区合计 200 万，和总表一致。|Regional totals now match the 2m overall.'],
    ['16:21','退回修改|Returned','汇总帮手|Analyst','少算了 19 万线上订单，已要求重算。|190k in online orders missing. Recount requested.']
   ],next:[]},
   {count:3,events:[
    ['14:26','退回修改|Returned','排版帮手|Designer','手机上标题挡住了人脸，改放到照片下方。|Move captions below portraits to keep faces visible.'],
    ['13:50','已验收|Accepted','建站帮手|Developer','首页和三个相册可以预览了。|Homepage and three galleries ready for preview.']
   ],next:[['执行中|Running','在窄屏上复查每一张竖版照片。|Check every portrait on a narrow screen.'],['通过后|If approved','打包整站文件，保留原图。|Package the site and keep the originals.']]},
   {count:2,events:[
    ['10:18','需要你决定|Decision needed','核对帮手|Reviewer','最后一个月缺两条记录。|Two records missing for the last month.'],
    ['09:54','已验收|Accepted','研究帮手|Researcher','统一起始月份后，前 35 个月的曲线与原图一致。|The first 35 months match after aligning start dates.']
   ],next:[['补齐数据后|If data arrives','重算最后一个月，并与原图对照。|Recalculate the last month and compare it with the paper.'],['如果没有新数据|Without new data','保留虚线和差异说明，等你确认后交付。|Keep the dashed line and discrepancy note for approval.']]}
  ][project];
  const card=(tag,body,meta='',time='')=>'<article class="sampleCard"><div><b>'+tr(tag)+'</b> '+(meta?tr(meta):'')+(time?'<time>'+time+'</time>':'')+'</div>'+tr(body)+'</article>';
  const done='<div class="sampleProgress"><span>'+tr('计划任务已验收|Planned tasks accepted')+' '+sample.count+' / 4</span><strong>'+sample.count*25+'%</strong></div><progress value="'+sample.count+'" max="4"></progress><p>'+p[7]+'</p><div class="files">'+p.slice(8,10).map(x=>'<span>▤　'+x+'</span>').join('')+'</div><small>'+tr('最近进展 · 北京时间|Recent activity · Beijing time')+'</small>'+sample.events.map(([time,tag,meta,body])=>card(tag,body,meta,time)).join('')+'<details><summary>'+tr('查看负责人复核记录|Review notes')+'</summary>'+summary+'</details>';
  const plan='<h3>'+tr('接下来|Up next')+'</h3><p>'+p[15]+'</p>'+sample.next.map(([tag,body])=>card(tag,body)).join('')+'<details><summary>'+tr('完整路线与验收标准|Full plan and review criteria')+'</summary><div class="route"><div>Core · '+p[10]+'</div>↓<small>'+tr('调度助手分派两项并行工作|Dispatcher assigns two parallel tasks')+'</small><section><div>'+p[11]+'</div><div>'+p[12]+'</div></section>↓<div>↺ Core · '+p[13]+'</div>↓<div>'+p[14]+'</div></div></details>';
  desk.innerHTML='<div class="inbox"><strong>Octo</strong>'+projects.map((item,i)=>button('pick',i,'<i class="av a'+i+'">'+['▥','◩','∿'][i]+'</i><span>'+tr(item[0])+'<small>'+tr(item[2])+'</small></span>',i===project)).join('')+'</div><div class="work"><div class="toolbar"><strong>'+p[0]+'</strong>'+status+'</div><div class="views">'+tabs.map((x,i)=>button('view',i,x+' · '+tr(['成果|Results','对话|Updates','计划|Next'][i]),tab===i)).join('')+'</div><div class="inside" aria-live="polite">'+[done,chat,plan][tab]+'</div></div>';
 }
 desk.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-pick'))project=+b.dataset.pick;
  if(b.hasAttribute('data-view'))tab=+b.dataset.view;
  if(b.hasAttribute('data-ask'))asked.add(project);
  const key=b.getAttributeNames().find(k=>k.startsWith('data-'));
  render();
  desk.querySelector('['+key+'="'+b.getAttribute(key)+'"]')?.focus({preventScroll:true});
 });
 document.querySelector('[data-toggle-lang]').addEventListener('click',render);
 render();
})();

// Eight circular project avatars orbit a sculpted, velvety, responsive octopus.
(()=>{
 const canvas=document.querySelector('#ocean');
 if(!canvas)return;
 const ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const W=600,H=490;
 const arms=[
  {x:170,y:96, c1:[-102,2],  c2:[-8,80],  zh:'论文复现',en:'Research',  color:'#7f8db0',icon:'book',  layer:'back', labelTop:true, status:'review',  subZh:'第 3 轮验证', subEn:'Round 3'},
  {x:430,y:94, c1:[104,-4],  c2:[8,78],   zh:'产品设计',en:'Design',    color:'#b88464',icon:'pen',   layer:'back', labelTop:true, status:'running', subZh:'进行中',     subEn:'Running'},
  {x:96,y:202, c1:[-96,62],  c2:[56,-32], zh:'销售周报',en:'Sales',     color:'#6f8e82',icon:'chart', layer:'back', status:'done',    subZh:'已验收',     subEn:'Reviewed'},
  {x:504,y:198,c1:[96,60],   c2:[-56,-30],zh:'摄影网站',en:'Portfolio', color:'#b8786e',icon:'camera',layer:'back', status:'running', subZh:'进行中',     subEn:'Running'},
  {x:116,y:332,c1:[-84,74],  c2:[52,-42], zh:'访谈整理',en:'Interviews',color:'#a4845e',icon:'mic',   layer:'front',status:'done',    subZh:'已验收',     subEn:'Reviewed'},
  {x:484,y:330,c1:[86,78],   c2:[-52,-44],zh:'市场调研',en:'Market',    color:'#6d8a96',icon:'globe', layer:'front',status:'running', subZh:'进行中',     subEn:'Running'},
  {x:216,y:406,c1:[-60,96],  c2:[50,-48], zh:'数据分析',en:'Analytics', color:'#7c8e74',icon:'spark', layer:'front',status:'review',  subZh:'待确认',     subEn:'Needs review'},
  {x:386,y:406,c1:[66,94],   c2:[-52,-48],zh:'课程笔记',en:'Notes',     color:'#927ea8',icon:'note',  layer:'front',status:'done',    subZh:'已验收',     subEn:'Reviewed'}
 ].map((a,i)=>({...a,phase:i*0.85,ox:0,oy:0,vx:0,vy:0,midOX:0,midOY:0,midVX:0,midVY:0,hoverMix:0,armGlow:0,bounce:0,scale:1,tipX:a.x,tipY:a.y,midX:a.x,midY:a.y}));

 // Subtle organic freckles on the upper crown
 const freckles=[
  [-24,-40,2.2],[-15,-48,1.5],[19,-42,2.0],[28,-33,1.3],[-33,-22,1.6],[32,-21,1.4],[-8,-52,1.1],[12,-50,1.2]
 ];

 ctx.setTransform(2,0,0,2,0,0);

 let mx=300,my=224,inside=false,last=-100,frame,shown=true;
 let bodyOffX=0,bodyOffY=0,bodyVX=0,bodyVY=0,bodyTilt=0,bodyVT=0;
 let bodyRipple=0,pulse=0,squint=0,nextBlink=3400,blinkStart=-999,bodyHovered=false;
 let headX=300,headY=214,hoveredArm=-1;

 const hexToRgb=hex=>{
  const n=parseInt(hex.slice(1),16);
  return [(n>>16)&255,(n>>8)&255,n&255];
 };
 const mixRgb=(a,b,t)=>`rgb(${Math.round(a[0]+(b[0]-a[0])*t)},${Math.round(a[1]+(b[1]-a[1])*t)},${Math.round(a[2]+(b[2]-a[2])*t)})`;
 const oval=(x,y,rx,ry,fill)=>{ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();};

 function drawOrbIcon(kind){
  ctx.save();
  ctx.strokeStyle='rgba(255,253,250,0.95)';
  ctx.fillStyle='rgba(255,253,250,0.95)';
  ctx.lineWidth=1.7;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  if(kind==='book'){
   ctx.moveTo(-7.5,-5.5);ctx.lineTo(-1,-3.6);ctx.lineTo(-1,6.5);ctx.lineTo(-7.5,4.6);ctx.closePath();
   ctx.moveTo(7.5,-5.5);ctx.lineTo(1,-3.6);ctx.lineTo(1,6.5);ctx.lineTo(7.5,4.6);ctx.closePath();
   ctx.stroke();
  }else if(kind==='pen'){
   ctx.moveTo(-5.5,5.5);ctx.lineTo(3.6,-5.5);ctx.lineTo(6.5,-2.6);ctx.lineTo(-2.6,8.4);ctx.closePath();ctx.stroke();
   ctx.beginPath();ctx.moveTo(-5.5,5.5);ctx.lineTo(-7.5,8.4);ctx.lineTo(-2.6,8.4);ctx.stroke();
  }else if(kind==='chart'){
   ctx.moveTo(-7.5,6.5);ctx.lineTo(7.5,6.5);
   ctx.moveTo(-4.5,6.5);ctx.lineTo(-4.5,1);
   ctx.moveTo(0,6.5);ctx.lineTo(0,-5.5);
   ctx.moveTo(4.5,6.5);ctx.lineTo(4.5,-2);
   ctx.stroke();
  }else if(kind==='camera'){
   ctx.roundRect(-7.5,-3.6,15,10,2.2);ctx.stroke();
   ctx.beginPath();ctx.arc(0,1.4,2.8,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-3.6,-3.6);ctx.lineTo(-1.8,-6.4);ctx.lineTo(1.8,-6.4);ctx.lineTo(3.6,-3.6);ctx.stroke();
  }else if(kind==='mic'){
   ctx.roundRect(-3,-7.5,6,9.5,3);ctx.stroke();
   ctx.beginPath();ctx.arc(0,-1,5.6,0.2,Math.PI-0.2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(0,4.6);ctx.lineTo(0,8);ctx.moveTo(-3.2,8);ctx.lineTo(3.2,8);ctx.stroke();
  }else if(kind==='globe'){
   ctx.arc(0,0,7,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.ellipse(0,0,3,7,0,0,Math.PI*2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-6.8,0);ctx.lineTo(6.8,0);ctx.stroke();
  }else if(kind==='spark'){
   ctx.moveTo(0,-7.5);ctx.quadraticCurveTo(1.4,-1.4,7.5,0);
   ctx.quadraticCurveTo(1.4,1.4,0,7.5);ctx.quadraticCurveTo(-1.4,1.4,-7.5,0);
   ctx.quadraticCurveTo(-1.4,-1.4,0,-7.5);ctx.closePath();ctx.fill();
  }else{
   ctx.roundRect(-6,-7.5,12,15,2);ctx.stroke();
   ctx.beginPath();ctx.moveTo(-3.2,-2.8);ctx.lineTo(3.2,-2.8);ctx.moveTo(-3.2,1);ctx.lineTo(3.2,1);ctx.moveTo(-3.2,4.8);ctx.lineTo(1.4,4.8);ctx.stroke();
  }
  ctx.restore();
 }

 function drawMantle(dark,accentHex,accentRgb,ms,reduced){
  const lightTone=mixRgb(accentRgb,[246,204,176],dark?0.24:0.28);
  const midTone=mixRgb(accentRgb,[188,88,60],0.06);
  const shadeTone=mixRgb(accentRgb,[92,38,28],dark?0.46:0.30);

  ctx.save();
  ctx.translate(headX,headY);
  ctx.rotate(bodyTilt);
  const squish=1+pulse*0.08+Math.sin(ms/980)*0.012;
  ctx.scale(1/Math.sqrt(squish),squish);

  // Graceful sculpted clay dome silhouette with clean soft rounded collar
  ctx.beginPath();
  ctx.moveTo(-47,26);
  ctx.bezierCurveTo(-47,-14,-53,-62,0,-64);
  ctx.bezierCurveTo(53,-62,47,-14,47,26);
  ctx.bezierCurveTo(47,50,30,57,0,56);
  ctx.bezierCurveTo(-30,57,-47,50,-47,26);
  ctx.closePath();

  // Velvety matte-terracotta editorial shading (no plastic shine)
  const mantleGrad=ctx.createRadialGradient(-18,-30,10,4,10,74);
  mantleGrad.addColorStop(0,lightTone);
  mantleGrad.addColorStop(0.55,midTone);
  mantleGrad.addColorStop(1,shadeTone);
  ctx.shadowColor=dark?'rgba(0,0,0,0.44)':'rgba(78,34,18,0.18)';
  ctx.shadowBlur=20;
  ctx.shadowOffsetY=9;
  ctx.fillStyle=mantleGrad;
  ctx.fill();

  // Soft diffused top-left rim highlight (very subtle, matte feel)
  ctx.shadowColor='transparent';
  ctx.save();
  ctx.clip();
  const warmTop=ctx.createRadialGradient(-20,-42,2,-16,-36,44);
  warmTop.addColorStop(0,dark?'rgba(255,228,208,0.20)':'rgba(255,244,230,0.26)');
  warmTop.addColorStop(1,'rgba(255,244,230,0)');
  ctx.fillStyle=warmTop;
  ctx.fillRect(-60,-72,120,90);

  // Subtle organic crown freckles
  ctx.fillStyle=dark?'rgba(72,28,18,0.24)':'rgba(128,50,30,0.16)';
  for(const [fx,fy,fr] of freckles){
   ctx.beginPath();ctx.arc(fx,fy,fr,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();

  // Very gentle matte contour
  ctx.strokeStyle=dark?'rgba(255,224,198,0.14)':'rgba(110,44,26,0.12)';
  ctx.lineWidth=1;
  ctx.stroke();

  // Soft warm cheeks
  oval(-25,18,6.5,3.5,dark?'rgba(255,196,178,0.18)':'rgba(255,212,196,0.26)');
  oval(25,18,6.5,3.5,dark?'rgba(255,196,178,0.18)':'rgba(255,212,196,0.26)');

  // Expressive eyes: warm cream sclera, brow shadow, espresso iris + deep pupil, twin catchlights, happy squint on click
  if(!reduced&&ms>nextBlink){
   blinkStart=ms;
   nextBlink=ms+3600+Math.random()*2800;
  }
  const blinkElapsed=ms-blinkStart;
  const blinkScale=(!reduced&&blinkElapsed>=0&&blinkElapsed<160)?Math.max(0.1,Math.abs(1-blinkElapsed/80)):1;
  const gazeDist=Math.max(92,Math.hypot(mx-headX,my-headY));
  const gazeX=(mx-headX)/gazeDist;
  const gazeY=(my-headY)/gazeDist;

  for(const side of [-1,1]){
   const ex=side*16.5,ey=5;
   ctx.save();
   ctx.translate(ex,ey);
   if(squint>0.28&&!reduced){
    // Happy curved-squint eye during click/pat
    ctx.strokeStyle='#2b1d18';
    ctx.lineWidth=2.6;
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.arc(0,3.5,6.6,Math.PI*1.12,Math.PI*1.88);
    ctx.stroke();
   }else{
    ctx.scale(1,blinkScale);
    // Warm cream sclera
    oval(0,0,7.8,10.2,'#fbf2e6');
    // Subtle top brow shadow arc
    ctx.save();
    ctx.beginPath();ctx.ellipse(0,0,7.8,10.2,0,0,Math.PI*2);ctx.clip();
    oval(0,-8.5,9,5.5,'rgba(110,68,52,0.16)');
    // Espresso iris & deep pupil
    const px=gazeX*2.8,py=gazeY*3.4+0.5;
    oval(px,py,4.4,5.9,'#4a2f24');
    oval(px,py+0.3,2.9,4.0,'#221612');
    // Twin crisp catchlights
    oval(px-1.3,py-1.9,1.35,1.55,'rgba(255,253,248,0.92)');
    oval(px+1.2,py+1.7,0.65,0.7,'rgba(255,253,248,0.65)');
    ctx.restore();
   }
   ctx.restore();
  }
  ctx.restore();
 }

 function drawArm(info,dark,accentHex,accentRgb,ms,reduced,bodyRipple,pulse){
  const {a,curve,endX,endY,sx,sy,side,isBack}=info;
  const deepTone=mixRgb(accentRgb,[66,26,18],dark?(isBack?0.58:0.42):(isBack?0.40:0.24));
  const midTone=mixRgb(accentRgb,[188,88,60],isBack?-0.08:0.06);
  const tipTone=mixRgb(accentRgb,[238,176,144],dark?(isBack?0.10:0.22):(isBack?0.18:0.30));
  const underTone=dark?'rgba(255,212,186,0.22)':'rgba(255,240,224,0.38)';
  const waveTime=reduced?0:ms/240;
  const waveAmp=reduced?0:(1.4+bodyRipple*5.6+pulse*4.5+a.armGlow*3.8);

  const steps=56,leftPts=[],rightPts=[],centerPts=[],suckers=[];
  for(let j=0;j<=steps;j++){
   const u=j/steps;
   const [bx,by]=curve(u);
   const [nx,ny]=curve(Math.min(1,u+0.004));
   const ang=Math.atan2(ny-by,nx-bx);
   const normX=Math.sin(ang),normY=-Math.cos(ang);
   // Traveling underwater silk ripple anchored cleanly at root (u=0) and orb (u=1)
   const env=Math.sin(u*Math.PI);
   const ripple=waveAmp*env*Math.sin(waveTime-u*4.2+a.phase);
   const px=bx+normX*ripple,py=by+normY*ripple;

   const width=(isBack?2.0:2.3)+(isBack?10.5:13.2)*(1-u)**1.45;
   const dx=Math.sin(ang)*width,dy=Math.cos(ang)*width;
   const sign=dy<0?-1:1;
   leftPts.push([px-dx,py+dy]);
   rightPts.push([px+dx,py-dy]);
   centerPts.push([px+sign*dx*0.42,py-sign*dy*0.42]);
   if(j>9&&j<steps-10&&j%6===0){
    const fade=Math.sin((j-8)/(steps-16)*Math.PI);
    const padRx=Math.max(1.0,width*0.24*(0.65+0.35*fade));
    const padRy=Math.max(0.75,padRx*0.64);
    suckers.push([px+sign*dx*0.28,py-sign*dy*0.28,padRx,padRy,ang,fade]);
   }
  }

  const grad=ctx.createLinearGradient(sx,sy,endX,endY);
  grad.addColorStop(0,deepTone);
  grad.addColorStop(0.32,isBack?deepTone:midTone);
  grad.addColorStop(0.75,isBack?midTone:accentHex);
  grad.addColorStop(1,tipTone);

  ctx.save();
  ctx.fillStyle=grad;
  ctx.beginPath();
  leftPts.forEach((pt,idx)=>idx?ctx.lineTo(pt[0],pt[1]):ctx.moveTo(pt[0],pt[1]));
  for(let j=rightPts.length-1;j>=0;j--)ctx.lineTo(rightPts[j][0],rightPts[j][1]);
  ctx.closePath();
  ctx.fill();

  // Soft two-tone warm underside ribbon along inner edge
  ctx.strokeStyle=isBack?'rgba(255,212,186,0.10)':underTone;
  ctx.lineWidth=isBack?1.5:2.2;
  ctx.lineCap='round';
  ctx.beginPath();
  for(let j=6;j<steps-6;j++){
   const [ux,uy]=centerPts[j];
   if(j===6)ctx.moveTo(ux,uy);else ctx.lineTo(ux,uy);
  }
  ctx.stroke();

  // Delicate graduated oval suction pads along inner curve
  if(!isBack){
   for(const [sx0,sy0,rx,ry,ang,fade] of suckers){
    ctx.save();
    ctx.translate(sx0,sy0);
    ctx.rotate(ang);
    ctx.fillStyle=dark?`rgba(255,220,196,${0.18+0.14*fade})`:`rgba(255,248,238,${0.42+0.24*fade})`;
    ctx.beginPath();ctx.ellipse(0,0,rx,ry,0,0,Math.PI*2);ctx.fill();
    ctx.restore();
   }
  }
  ctx.restore();
 }

 function drawOrb(info,dark,ink,en,ms,reduced){
  const {a,endX,endY,hoverMix}=info;
  const r=22.5+hoverMix*4.2+a.bounce*4.8;
  a.scale=r/22.5;
  const orbRgb=hexToRgb(a.color);
  ctx.save();
  ctx.translate(endX,endY);

  // Soft hover glow halo
  if(hoverMix>0.02){
   const halo=ctx.createRadialGradient(0,0,r*0.7,0,0,r+12);
   halo.addColorStop(0,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${0.28*hoverMix})`);
   halo.addColorStop(1,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},0)`);
   ctx.fillStyle=halo;
   ctx.beginPath();ctx.arc(0,0,r+12,0,Math.PI*2);ctx.fill();
  }

  // Jewel-like matte Morandi avatar disc
  const orbGrad=ctx.createRadialGradient(-r*0.3,-r*0.34,2,r*0.12,r*0.18,r*1.15);
  orbGrad.addColorStop(0,mixRgb(orbRgb,[255,252,248],0.26));
  orbGrad.addColorStop(0.6,a.color);
  orbGrad.addColorStop(1,mixRgb(orbRgb,[26,22,20],0.18));
  ctx.shadowColor=dark?'rgba(0,0,0,0.44)':'rgba(25,18,12,0.14)';
  ctx.shadowBlur=12+hoverMix*8;
  ctx.shadowOffsetY=4+hoverMix*2;
  ctx.beginPath();
  ctx.arc(0,0,r,0,Math.PI*2);
  ctx.fillStyle=orbGrad;
  ctx.fill();

  // Crisp subtle top inner highlight ring
  ctx.shadowColor='transparent';
  ctx.save();
  ctx.beginPath();ctx.arc(0,0,r-0.8,0,Math.PI*2);ctx.clip();
  ctx.strokeStyle=dark?'rgba(255,250,242,0.22)':'rgba(255,255,255,0.48)';
  ctx.lineWidth=1.2;
  ctx.beginPath();ctx.arc(0,0,r-1.1,Math.PI*1.08,Math.PI*1.92);ctx.stroke();
  ctx.restore();

  ctx.lineWidth=1.35+hoverMix*0.65;
  ctx.strokeStyle=dark?`rgba(255,250,242,${0.20+hoverMix*0.38})`:`rgba(255,255,255,${0.76+hoverMix*0.20})`;
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();

  drawOrbIcon(a.icon);

  // Subtle live avatar presence dot tucked at bottom-right rim
  const dotColor=a.status==='done'?'#5ba082':a.status==='review'?'#d4a25e':'#78a6a0';
  const dotPulse=(!reduced&&a.status==='running')?(0.78+0.22*Math.sin(ms/420+a.phase)):1;
  const dx=r*0.70,dy=r*0.70;
  ctx.beginPath();ctx.arc(dx,dy,4.3,0,Math.PI*2);
  ctx.fillStyle=dark?'#141413':'#faf9f5';
  ctx.fill();
  ctx.beginPath();ctx.arc(dx,dy,2.95*dotPulse,0,Math.PI*2);
  ctx.fillStyle=dotColor;
  ctx.fill();

  // Clean box-free floating label + subtle hover micro-status
  const text=en?a.en:a.zh;
  const subText=en?a.subEn:a.subZh;
  ctx.font=`${hoverMix>0.35?600:500} ${en?12.5:13.5}px -apple-system, "PingFang SC", sans-serif`;
  ctx.textAlign='center';
  ctx.fillStyle=hoverMix>0.25?ink:(dark?'rgba(244,240,232,0.86)':'rgba(40,36,32,0.82)');
  if(a.labelTop){
   ctx.textBaseline='bottom';
   ctx.fillText(text,0,-r-9);
   if(hoverMix>0.08){
    ctx.globalAlpha=Math.min(1,hoverMix*1.25);
    ctx.font=`450 10.5px -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle=dark?'rgba(226,220,210,0.84)':'rgba(88,82,74,0.86)';
    ctx.fillText(subText,0,-r-28);
    ctx.globalAlpha=1;
   }
  }else{
   ctx.textBaseline='top';
   ctx.fillText(text,0,r+8);
   if(hoverMix>0.08){
    ctx.globalAlpha=Math.min(1,hoverMix*1.25);
    ctx.font=`450 10.5px -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle=dark?'rgba(226,220,210,0.84)':'rgba(88,82,74,0.86)';
    ctx.fillText(subText,0,r+27);
    ctx.globalAlpha=1;
   }
  }
  ctx.restore();
 }

 function paint(ms){
  if(!shown)return;
  if(last>0&&ms-last<14){frame=requestAnimationFrame(paint);return;}
  const dt=last<0?1:Math.min(2.2,Math.max(0.4,(ms-last)/16.67));
  last=ms;
  const reduced=motion.matches;
  const t=reduced?0:ms/1150;
  const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  const style=getComputedStyle(document.body);
  const ink=style.color;
  const accentHex=style.getPropertyValue('--accent').trim()||'#c96442';
  const accentRgb=hexToRgb(accentHex.startsWith('#')&&accentHex.length===7?accentHex:'#c96442');
  const en=document.documentElement.lang==='en';

  const bodyDist=Math.hypot(mx-300,my-218);
  bodyHovered=inside&&bodyDist<92;
  const targetRipple=bodyHovered&&!reduced?1:0;
  bodyRipple+=(targetRipple-bodyRipple)*(1-Math.pow(0.90,dt));
  pulse*=Math.pow(0.90,dt);
  squint*=Math.pow(0.89,dt);

  const btx=inside&&!reduced?Math.max(-15,Math.min(15,(mx-300)*0.072)):0;
  const bty=inside&&!reduced?Math.max(-11,Math.min(11,(my-218)*0.068)):0;
  const btTilt=inside&&!reduced?Math.max(-0.10,Math.min(0.10,(mx-300)*0.0005)):0;
  bodyVX=(bodyVX+(btx-bodyOffX)*0.12*dt)*Math.pow(0.76,dt);
  bodyVY=(bodyVY+(bty-bodyOffY)*0.12*dt)*Math.pow(0.76,dt);
  bodyVT=(bodyVT+(btTilt-bodyTilt)*0.12*dt)*Math.pow(0.74,dt);
  bodyOffX+=bodyVX*dt;bodyOffY+=bodyVY*dt;bodyTilt+=bodyVT*dt;

  const bob=Math.sin(t*1.12)*2.4+bodyOffY;
  headX=300+bodyOffX;
  headY=214+bob;

  ctx.clearRect(0,0,W,H);

  // Pure circular radial gradient squashed vertically => zero sharp clipping edges
  ctx.save();
  ctx.translate(headX,308);
  ctx.scale(1,0.23);
  const shadow=ctx.createRadialGradient(0,0,8,0,0,145);
  shadow.addColorStop(0,dark?'rgba(0,0,0,0.34)':'rgba(54,34,18,0.062)');
  shadow.addColorStop(0.55,dark?'rgba(0,0,0,0.12)':'rgba(54,34,18,0.022)');
  shadow.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=shadow;
  ctx.beginPath();ctx.arc(0,0,145,0,Math.PI*2);ctx.fill();
  ctx.restore();

  const armInfos=[];
  hoveredArm=-1;
  let bestDist=54;

  // Detect hovered arm/orb & sympathy neighbor boost
  const nearArm=arms.map((a)=>{
   const dOrb=Math.hypot(mx-a.x,my-a.y);
   const dMid=Math.hypot(mx-a.midX,my-a.midY);
   return {dOrb,dMid};
  });
  nearArm.forEach(({dOrb},i)=>{
   if(inside&&dOrb<bestDist){bestDist=dOrb;hoveredArm=i;}
  });

  arms.forEach((a,i)=>{
   const side=Math.sign(a.x-300);
   const row=i>>1;
   const {dOrb,dMid}=nearArm[i];
   const isHov=i===hoveredArm;
   const orbInf=inside&&!reduced?Math.max(0,1-dOrb/118):0;
   const midInf=inside&&!reduced?Math.max(0,1-dMid/86):0;
   const neighborHov=(hoveredArm>=0&&(Math.abs(hoveredArm-i)===1||Math.abs(hoveredArm-i)===2))?0.35:0;

   const pullX=orbInf*(mx-a.x)*0.25+(bodyRipple*Math.sin(t*3.8+a.phase)*10*side)+(neighborHov*Math.sin(t*2.6+a.phase)*4*side);
   const pullY=orbInf*(my-a.y)*0.25+(bodyRipple*Math.cos(t*3.3+a.phase)*7)+(pulse*Math.sign(a.y-230)*18);
   const swayX=reduced?0:Math.sin(t*1.22+a.phase)*(3.0+bodyRipple*5.5);
   const swayY=reduced?0:Math.cos(t*1.52+a.phase)*(3.6+bodyRipple*4.8);

   a.vx=(a.vx+(pullX-a.ox)*0.14*dt)*Math.pow(0.76,dt);
   a.vy=(a.vy+(pullY-a.oy)*0.14*dt)*Math.pow(0.76,dt);
   a.ox+=a.vx*dt;a.oy+=a.vy*dt;

   const midPullX=midInf*(mx-a.midX)*0.34;
   const midPullY=midInf*(my-a.midY)*0.34;
   a.midVX=(a.midVX+(midPullX-a.midOX)*0.15*dt)*Math.pow(0.74,dt);
   a.midVY=(a.midVY+(midPullY-a.midOY)*0.15*dt)*Math.pow(0.74,dt);
   a.midOX+=a.midVX*dt;a.midOY+=a.midVY*dt;

   a.hoverMix+=((isHov?1:0)-a.hoverMix)*(1-Math.pow(0.84,dt));
   a.armGlow+=((Math.max(orbInf,midInf))-a.armGlow)*(1-Math.pow(0.86,dt));
   a.bounce*=Math.pow(0.86,dt);

   const endX=a.x+swayX+a.ox;
   const endY=a.y+swayY+a.oy;
   const isBack=a.layer==='back';

   const sx=headX+side*[34,28,22,8][row];
   const sy=headY+(isBack?[24,34,40,42][row]:[38,42,44,44][row]);
   const waveAmt=bodyRipple*14+pulse*11;
   const c1x=headX+a.c1[0]+Math.sin(t*2.4+a.phase)*waveAmt+a.midOX*0.65;
   const c1y=headY+a.c1[1]+Math.cos(t*2.0+a.phase)*(waveAmt*0.48)+a.midOY*0.65;
   const c2x=endX+a.c2[0]+Math.cos(t*2.0+a.phase)*(6.5+waveAmt*0.72)+a.ox*0.32+a.midOX*0.55;
   const c2y=endY+a.c2[1]+Math.sin(t*2.3+a.phase)*(5.5+waveAmt*0.52)+a.oy*0.32+a.midOY*0.55;

   const curve=k=>{
    const u=1-k;
    return [
     sx*u*u*u+3*c1x*k*u*u+3*c2x*k*k*u+endX*k*k*k,
     sy*u*u*u+3*c1y*k*u*u+3*c2y*k*k*u+endY*k*k*k
    ];
   };
   const [midX,midY]=curve(0.5);
   a.tipX=endX;a.tipY=endY;a.midX=midX;a.midY=midY;
   armInfos.push({a,curve,endX,endY,sx,sy,side,isBack,hoverMix:a.hoverMix});
  });

  canvas.classList.toggle('is-interactive',bodyHovered||hoveredArm>=0);

  // Depth layering: rear arms -> front arms -> mantle -> jewel-like orbs
  for(const info of armInfos) if(info.isBack) drawArm(info,dark,accentHex,accentRgb,ms,reduced,bodyRipple,pulse);
  for(const info of armInfos) if(!info.isBack) drawArm(info,dark,accentHex,accentRgb,ms,reduced,bodyRipple,pulse);
  drawMantle(dark,accentHex,accentRgb,ms,reduced);
  for(const info of armInfos) drawOrb(info,dark,ink,en,ms,reduced);

  if(!reduced)frame=requestAnimationFrame(paint);
 }

 window.__octoDebug=()=>({
  headX,headY,tilt:bodyTilt,bodyRipple,pulse,squint,hoveredArm,
  arms:arms.map(a=>({zh:a.zh,tipX:a.tipX,tipY:a.tipY,midX:a.midX,midY:a.midY,scale:a.scale,hoverMix:a.hoverMix})),
 });

 function start(){cancelAnimationFrame(frame);last=-100;frame=requestAnimationFrame(paint);}
 function track(e){
  const r=canvas.getBoundingClientRect();
  mx=(e.clientX-r.left)*W/r.width;
  my=(e.clientY-r.top)*H/r.height;
  inside=true;
  if(motion.matches)start();
 }
 canvas.addEventListener('pointermove',track);
 canvas.addEventListener('pointerdown',e=>{
  track(e);
  if(!motion.matches){
   if(hoveredArm>=0){
    arms[hoveredArm].bounce=1;
    arms[hoveredArm].vx+=(Math.sign(arms[hoveredArm].x-300))*4;
    arms[hoveredArm].vy+=Math.sign(arms[hoveredArm].y-230)*4;
   }else{
    pulse=1;
    squint=1;
    blinkStart=performance.now();
    arms.forEach(a=>{a.vx+=(Math.sign(a.x-300))*5;a.vy+=Math.sign(a.y-230)*4.5;});
   }
  }
 });
 canvas.addEventListener('pointerleave',()=>{inside=false;mx=300;my=224;canvas.classList.remove('is-interactive');start();});
 new IntersectionObserver(([entry])=>{shown=entry.isIntersecting;start();}).observe(canvas);
 motion.addEventListener('change',start);
 document.querySelectorAll('.icon-btn').forEach(b=>b.addEventListener('click',start));
 start();
})();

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
  {x:176,y:106,c1:[-98,6],   c2:[-10,76], zh:'论文复现',en:'Research',  color:'#7f8db0',icon:'book',  layer:'back', labelTop:true, status:'review',  subZh:'第 3 轮验证', subEn:'Round 3'},
  {x:424,y:104,c1:[100,2],   c2:[10,74],  zh:'产品设计',en:'Design',    color:'#b88464',icon:'pen',   layer:'back', labelTop:true, status:'running', subZh:'进行中',     subEn:'Running'},
  {x:108,y:206,c1:[-94,64],  c2:[56,-34], zh:'销售周报',en:'Sales',     color:'#6f8e82',icon:'chart', layer:'back', status:'done',    subZh:'已验收',     subEn:'Reviewed'},
  {x:492,y:202,c1:[94,62],   c2:[-56,-32],zh:'摄影网站',en:'Portfolio', color:'#b8786e',icon:'camera',layer:'back', status:'running', subZh:'进行中',     subEn:'Running'},
  {x:124,y:326,c1:[-84,74],  c2:[52,-44], zh:'访谈整理',en:'Interviews',color:'#a4845e',icon:'mic',   layer:'front',status:'done',    subZh:'已验收',     subEn:'Reviewed'},
  {x:476,y:324,c1:[86,78],   c2:[-52,-46],zh:'市场调研',en:'Market',    color:'#6d8a96',icon:'globe', layer:'front',status:'running', subZh:'进行中',     subEn:'Running'},
  {x:218,y:396,c1:[-60,92],  c2:[48,-48], zh:'数据分析',en:'Analytics', color:'#7c8e74',icon:'spark', layer:'front',status:'review',  subZh:'待确认',     subEn:'Needs review'},
  {x:382,y:396,c1:[64,90],   c2:[-48,-48],zh:'课程笔记',en:'Notes',     color:'#927ea8',icon:'note',  layer:'front',status:'done',    subZh:'已验收',     subEn:'Reviewed'}
 ].map((a,i)=>({...a,phase:i*0.85,ox:0,oy:0,vx:0,vy:0,midOX:0,midOY:0,midVX:0,midVY:0,hoverMix:0,armGlow:0,bounce:0,scale:1,tipX:a.x,tipY:a.y,midX:a.x,midY:a.y}));

 // Subtle organic freckles nestled on the round upper dome
 const freckles=[
  [-21,-36,2.1],[-12,-44,1.4],[17,-38,1.9],[25,-28,1.3],[-30,-19,1.5],[29,-18,1.4],[-6,-47,1.1],[10,-45,1.2]
 ];

 ctx.setTransform(2,0,0,2,0,0);

 let mx=300,my=218,pmx=300,pmy=218,mvx=0,mvy=0,inside=false,last=-100,frame,shown=true;
 let bodyRipple=0,pulse=0,squint=0,nextBlink=3400,blinkStart=-999,bodyHovered=false;
 let headX=300,headY=212,hoveredArm=-1;
 const sparks=[];
 function spawnBubbles(x,y,color,count=5){
  for(let k=0;k<count;k++){
   sparks.push({
    x:x+(Math.random()-0.5)*24,
    y:y-6+(Math.random()-0.5)*14,
    vx:(Math.random()-0.5)*0.9,
    vy:-0.75-Math.random()*1.15,
    r:2.2+Math.random()*3.4,
    life:1,
    color,
    wob:Math.random()*Math.PI*2,
   });
  }
 }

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
  // Serene gentle breathing pulse only — head stays calm and centered, never yanked by cursor
  const squish=1+pulse*0.045+(reduced?0:Math.sin(ms/1150)*0.011);
  ctx.scale(1/Math.sqrt(squish),squish);

  // Soft, round, organic bulbous octopus dome tapering smoothly into a curved lower collar
  ctx.beginPath();
  ctx.moveTo(0,-58);
  ctx.bezierCurveTo(30,-58,51,-38,50,-8);
  ctx.bezierCurveTo(49,21,37,46,0,47);
  ctx.bezierCurveTo(-37,46,-49,21,-50,-8);
  ctx.bezierCurveTo(-51,-38,-30,-58,0,-58);
  ctx.closePath();

  // Velvety matte-terracotta editorial shading (no plastic shine)
  const mantleGrad=ctx.createRadialGradient(-17,-26,8,4,8,68);
  mantleGrad.addColorStop(0,lightTone);
  mantleGrad.addColorStop(0.56,midTone);
  mantleGrad.addColorStop(1,shadeTone);
  ctx.shadowColor=dark?'rgba(0,0,0,0.42)':'rgba(78,34,18,0.16)';
  ctx.shadowBlur=18;
  ctx.shadowOffsetY=8;
  ctx.fillStyle=mantleGrad;
  ctx.fill();

  // Soft diffused top-left rim highlight (very subtle, matte feel)
  ctx.shadowColor='transparent';
  ctx.save();
  ctx.clip();
  const warmTop=ctx.createRadialGradient(-18,-36,2,-15,-30,42);
  warmTop.addColorStop(0,dark?'rgba(255,228,208,0.22)':'rgba(255,244,230,0.28)');
  warmTop.addColorStop(1,'rgba(255,244,230,0)');
  ctx.fillStyle=warmTop;
  ctx.fillRect(-58,-64,116,86);

  // Subtle organic crown freckles
  ctx.fillStyle=dark?'rgba(72,28,18,0.22)':'rgba(128,50,30,0.15)';
  for(const [fx,fy,fr] of freckles){
   ctx.beginPath();ctx.arc(fx,fy,fr,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();

  // Very gentle matte contour
  ctx.strokeStyle=dark?'rgba(255,224,198,0.14)':'rgba(110,44,26,0.11)';
  ctx.lineWidth=1;
  ctx.stroke();

  // Soft warm cheeks
  oval(-23,14,6.4,3.4,dark?'rgba(255,196,178,0.18)':'rgba(255,212,196,0.26)');
  oval(23,14,6.4,3.4,dark?'rgba(255,196,178,0.18)':'rgba(255,212,196,0.26)');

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
   const ex=side*15.8,ey=2;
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
  const waveTime=reduced?0:ms/260;
  const waveAmp=reduced?0:(5.2+bodyRipple*9.5+pulse*9.0+a.armGlow*10.5+a.bounce*8.0);

  const steps=56,leftPts=[],rightPts=[],centerPts=[],suckers=[];
  for(let j=0;j<=steps;j++){
   const u=j/steps;
   const [bx,by]=curve(u);
   const [nx,ny]=curve(Math.min(1,u+0.004));
   const ang=Math.atan2(ny-by,nx-bx);
   const normX=Math.sin(ang),normY=-Math.cos(ang);
   // Lush underwater traveling S-wave anchored smoothly at root (u=0) and orb (u=1)
   const env=Math.sin(u*Math.PI)*Math.pow(u,0.35);
   const ripple=waveAmp*env*(Math.sin(waveTime-u*4.9+a.phase)+0.32*Math.sin(waveTime*0.65-u*7.2+a.phase*1.7));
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
  const r=23.5+hoverMix*4.4+a.bounce*5.2;
  a.scale=r/23.5;
  const orbRgb=hexToRgb(a.color);
  // Subtle organic bubble membrane elasticity (surface-tension wobble)
  const bt=reduced?0:ms/520;
  const wobAmp=reduced?0:(0.026+hoverMix*0.030+a.bounce*0.085);
  const sx=1+Math.sin(bt+a.phase*1.7)*wobAmp;
  const sy=1/sx;
  const shimmerAng=reduced?0:ms/1700+a.phase;

  ctx.save();
  ctx.translate(endX,endY);

  // Soft underwater luminescent halo
  const haloR=r+10+hoverMix*8;
  const halo=ctx.createRadialGradient(0,0,r*0.55,0,0,haloR);
  halo.addColorStop(0,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${(dark?0.22:0.15)+hoverMix*0.22})`);
  halo.addColorStop(1,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},0)`);
  ctx.fillStyle=halo;
  ctx.beginPath();ctx.arc(0,0,haloR,0,Math.PI*2);ctx.fill();

  // Bubble sphere with membrane wobble
  ctx.save();
  ctx.scale(sx,sy);

  // Translucent sea-glass interior: airy luminous core, richer Fresnel rim
  const orbGrad=ctx.createRadialGradient(-r*0.28,-r*0.32,2,0,0,r*1.08);
  orbGrad.addColorStop(0,dark?`rgba(232,248,252,0.34)`:`rgba(255,255,255,0.72)`);
  orbGrad.addColorStop(0.36,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${dark?0.52:0.60})`);
  orbGrad.addColorStop(0.82,`rgba(${orbRgb[0]},${orbRgb[1]},${orbRgb[2]},${dark?0.80:0.84})`);
  orbGrad.addColorStop(1,mixRgb(orbRgb,dark?[168,232,244]:[255,255,255],dark?0.28:0.22));
  ctx.shadowColor=dark?'rgba(0,12,20,0.44)':'rgba(14,52,68,0.15)';
  ctx.shadowBlur=12+hoverMix*8;
  ctx.shadowOffsetY=4+hoverMix*2;
  ctx.beginPath();
  ctx.arc(0,0,r,0,Math.PI*2);
  ctx.fillStyle=orbGrad;
  ctx.fill();

  // Subtle iridescent soap-film rim shimmer (aqua-pearl + warm coral glint)
  ctx.shadowColor='transparent';
  ctx.save();
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.clip();

  // Soft bottom-right caustic bounce light inside the bubble
  const caustic=ctx.createRadialGradient(r*0.36,r*0.42,1,r*0.32,r*0.38,r*0.72);
  caustic.addColorStop(0,dark?'rgba(164,238,248,0.42)':'rgba(255,255,255,0.52)');
  caustic.addColorStop(1,'rgba(164,238,248,0)');
  ctx.fillStyle=caustic;
  ctx.fillRect(-r,-r,r*2,r*2);

  // Iridescent inner rim arcs
  ctx.lineWidth=2.0;
  ctx.strokeStyle=dark?'rgba(144,232,244,0.34)':'rgba(130,220,236,0.42)';
  ctx.beginPath();ctx.arc(0,0,r-1.5,shimmerAng,shimmerAng+1.55);ctx.stroke();
  ctx.strokeStyle=dark?'rgba(244,186,162,0.30)':'rgba(248,196,174,0.44)';
  ctx.beginPath();ctx.arc(0,0,r-1.5,shimmerAng+Math.PI,shimmerAng+Math.PI+1.35);ctx.stroke();

  // Crisp curved upper-left glass specular crescent + tiny pin catchlight
  ctx.strokeStyle=dark?'rgba(255,255,255,0.72)':'rgba(255,255,255,0.92)';
  ctx.lineWidth=2.4;
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.arc(0,0,r*0.74,Math.PI*1.12,Math.PI*1.44);
  ctx.stroke();
  ctx.fillStyle=dark?'rgba(255,255,255,0.68)':'rgba(255,255,255,0.88)';
  ctx.beginPath();ctx.arc(-r*0.52,-r*0.10,1.65,0,Math.PI*2);ctx.fill();
  ctx.restore();

  // Outer translucent glass film edge
  ctx.lineWidth=1.25+hoverMix*0.55;
  ctx.strokeStyle=dark?`rgba(208,242,250,${0.32+hoverMix*0.42})`:`rgba(255,255,255,${0.86+hoverMix*0.14})`;
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();

  // Crisp floating icon inside the bubble
  drawOrbIcon(a.icon);
  ctx.restore();

  // Subtle live status pearl tucked at bottom-right rim
  const dotColor=a.status==='done'?'#58b89c':a.status==='review'?'#e0ac64':'#6cc4d0';
  const dotPulse=(!reduced&&a.status==='running')?(0.78+0.22*Math.sin(ms/420+a.phase)):1;
  const dx=r*0.70,dy=r*0.70;
  ctx.beginPath();ctx.arc(dx,dy,4.3,0,Math.PI*2);
  ctx.fillStyle=dark?'#0b161c':'#eef5f7';
  ctx.fill();
  ctx.beginPath();ctx.arc(dx,dy,2.95*dotPulse,0,Math.PI*2);
  ctx.fillStyle=dotColor;
  ctx.fill();

  // Clean box-free floating label + subtle hover micro-status
  const text=en?a.en:a.zh;
  const subText=en?a.subEn:a.subZh;
  ctx.font=`${hoverMix>0.35?600:500} ${en?12.5:13.5}px -apple-system, "PingFang SC", sans-serif`;
  ctx.textAlign='center';
  ctx.fillStyle=hoverMix>0.25?ink:(dark?'rgba(232,244,248,0.88)':'rgba(18,44,54,0.84)');
  if(a.labelTop){
   ctx.textBaseline='bottom';
   ctx.fillText(text,0,-r-9);
   if(hoverMix>0.08){
    ctx.globalAlpha=Math.min(1,hoverMix*1.25);
    ctx.font=`450 10.5px -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle=dark?'rgba(188,218,228,0.86)':'rgba(66,104,118,0.88)';
    ctx.fillText(subText,0,-r-28);
    ctx.globalAlpha=1;
   }
  }else{
   ctx.textBaseline='top';
   ctx.fillText(text,0,r+8);
   if(hoverMix>0.08){
    ctx.globalAlpha=Math.min(1,hoverMix*1.25);
    ctx.font=`450 10.5px -apple-system, "PingFang SC", sans-serif`;
    ctx.fillStyle=dark?'rgba(188,218,228,0.86)':'rgba(66,104,118,0.88)';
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

  const bodyDist=Math.hypot(mx-300,my-212);
  bodyHovered=inside&&bodyDist<86;
  const targetRipple=bodyHovered&&!reduced?1:0;
  bodyRipple+=(targetRipple-bodyRipple)*(1-Math.pow(0.90,dt));
  pulse*=Math.pow(0.90,dt);
  squint*=Math.pow(0.89,dt);

  // Smooth cursor velocity wake so sweeping the pointer creates organic underwater currents on tentacles
  mvx=mvx*Math.pow(0.80,dt)+(mx-pmx)*0.45;
  mvy=mvy*Math.pow(0.80,dt)+(my-pmy)*0.45;
  pmx=mx;pmy=my;

  // Serene, free, unbothered central head: ONLY gentle breathing float, ZERO drag/tilt toward cursor
  const bob=reduced?0:Math.sin(t*0.95)*2.4;
  headX=300;
  headY=212+bob;

  ctx.clearRect(0,0,W,H);

  // Pure circular radial gradient squashed vertically => zero sharp clipping edges
  ctx.save();
  ctx.translate(headX,304);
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
  let bestDist=56;

  // Detect hovered orb & mid-arm proximity (using current live tipX/tipY)
  const nearArm=arms.map((a)=>{
   const dOrb=Math.hypot(mx-a.tipX,my-a.tipY);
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
   const orbInf=inside&&!reduced?Math.pow(Math.max(0,1-dOrb/175),1.15):0;
   const midInf=inside&&!reduced?Math.pow(Math.max(0,1-dMid/145),1.1):0;
   const neighborHov=(hoveredArm>=0&&(Math.abs(hoveredArm-i)===1||Math.abs(hoveredArm-i)===2))?0.45:0;

   // Generous, buoyant underwater drifting even at rest
   const swayX=reduced?0:(Math.sin(t*1.02+a.phase)*9.5+Math.cos(t*0.61+a.phase*1.7)*4.5);
   const swayY=reduced?0:(Math.cos(t*1.18+a.phase)*10.5+Math.sin(t*0.68+a.phase*1.3)*4.2);

   // Mouse moves the TENTACLES & ORBS freely (fluid wake + graceful reach + chorus wave on head hover)
   const wakeX=Math.max(-22,Math.min(22,mvx*1.55));
   const wakeY=Math.max(-22,Math.min(22,mvy*1.55));
   const pullX=orbInf*(mx-a.x)*0.34+midInf*wakeX*0.85+orbInf*wakeX*0.55+(bodyRipple*Math.sin(t*3.2+a.phase)*18*side)+(neighborHov*Math.sin(t*2.4+a.phase)*8*side);
   const pullY=orbInf*(my-a.y)*0.34+midInf*wakeY*0.85+orbInf*wakeY*0.55+(bodyRipple*Math.cos(t*2.9+a.phase)*14)+(pulse*Math.sign(a.y-220)*24);

   a.vx=(a.vx+(pullX-a.ox)*0.11*dt)*Math.pow(0.80,dt);
   a.vy=(a.vy+(pullY-a.oy)*0.11*dt)*Math.pow(0.80,dt);
   a.ox=Math.max(-34,Math.min(34,a.ox+a.vx*dt));
   a.oy=Math.max(-32,Math.min(32,a.oy+a.vy*dt));

   // Mid-tentacle reacts richly to mouse sweeping near the arm body (billowing silk curl)
   const midPullX=midInf*((mx-a.midX)*0.56+wakeX*1.35)+orbInf*((mx-a.x)*0.22);
   const midPullY=midInf*((my-a.midY)*0.56+wakeY*1.35)+orbInf*((my-a.y)*0.22);
   a.midVX=(a.midVX+(midPullX-a.midOX)*0.13*dt)*Math.pow(0.76,dt);
   a.midVY=(a.midVY+(midPullY-a.midOY)*0.13*dt)*Math.pow(0.76,dt);
   a.midOX=Math.max(-42,Math.min(42,a.midOX+a.midVX*dt));
   a.midOY=Math.max(-42,Math.min(42,a.midOY+a.midVY*dt));

   a.hoverMix+=((isHov?1:0)-a.hoverMix)*(1-Math.pow(0.84,dt));
   a.armGlow+=((Math.max(orbInf,midInf))-a.armGlow)*(1-Math.pow(0.85,dt));
   a.bounce*=Math.pow(0.86,dt);

   const endX=Math.max(52,Math.min(W-52,a.x+swayX+a.ox));
   const endY=Math.max(58,Math.min(H-54,a.y+swayY+a.oy));
   const isBack=a.layer==='back';

   const sx=headX+side*[31,26,20,8][row];
   const sy=headY+(isBack?[18,28,34,36][row]:[32,36,38,38][row]);
   const idleWave=reduced?0:12.5;
   const waveAmt=idleWave+bodyRipple*19+pulse*15+a.armGlow*16;
   const c1x=headX+a.c1[0]+Math.sin(t*1.85+a.phase)*waveAmt+a.midOX*0.85;
   const c1y=headY+a.c1[1]+Math.cos(t*1.55+a.phase)*(waveAmt*0.65)+a.midOY*0.85;
   const c2x=endX+a.c2[0]+Math.cos(t*1.75+a.phase-0.9)*(waveAmt*0.92)+a.ox*0.35+a.midOX*0.72;
   const c2y=endY+a.c2[1]+Math.sin(t*1.95+a.phase-0.9)*(waveAmt*0.72)+a.oy*0.35+a.midOY*0.72;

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

  // Depth layering: rear arms -> front arms -> mantle -> translucent idea bubbles -> escaping micro-bubbles
  for(const info of armInfos) if(info.isBack) drawArm(info,dark,accentHex,accentRgb,ms,reduced,bodyRipple,pulse);
  for(const info of armInfos) if(!info.isBack) drawArm(info,dark,accentHex,accentRgb,ms,reduced,bodyRipple,pulse);
  drawMantle(dark,accentHex,accentRgb,ms,reduced);
  for(const info of armInfos) drawOrb(info,dark,ink,en,ms,reduced);

  // Draw escaping micro-bubbles spawned on click
  for(let k=sparks.length-1;k>=0;k--){
   const s=sparks[k];
   s.wob+=0.14*dt;
   s.x+=(s.vx+Math.sin(s.wob)*0.35)*dt;
   s.y+=s.vy*dt;
   s.life-=0.022*dt;
   if(s.life<=0){sparks.splice(k,1);continue;}
   ctx.save();
   ctx.globalAlpha=Math.min(1,s.life*1.25);
   ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
   ctx.fillStyle=dark?'rgba(176,232,244,0.22)':'rgba(255,255,255,0.52)';
   ctx.fill();
   ctx.lineWidth=1;
   ctx.strokeStyle=dark?'rgba(210,244,252,0.72)':'rgba(120,196,214,0.78)';
   ctx.stroke();
   ctx.fillStyle='rgba(255,255,255,0.88)';
   ctx.beginPath();ctx.arc(s.x-s.r*0.32,s.y-s.r*0.32,Math.max(0.7,s.r*0.28),0,Math.PI*2);ctx.fill();
   ctx.restore();
  }

  if(!reduced)frame=requestAnimationFrame(paint);
 }

 window.__octoDebug=()=>({
  headX,headY,bodyRipple,pulse,squint,hoveredArm,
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
    const ha=arms[hoveredArm];
    ha.bounce=1;
    ha.vx+=(Math.sign(ha.x-300))*4;
    ha.vy+=Math.sign(ha.y-230)*4;
    spawnBubbles(ha.tipX,ha.tipY,ha.color,6);
   }else{
    pulse=1;
    squint=1;
    blinkStart=performance.now();
    spawnBubbles(headX,headY-32,accentHex,7);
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

// Subtle ambient underwater ocean atmosphere (sunlight shafts + sparse rising micro-bubbles)
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const bg=document.createElement('canvas');
 bg.id='sea-bg';
 bg.setAttribute('aria-hidden','true');
 document.body.prepend(bg);
 const ctx=bg.getContext('2d');
 if(!ctx)return;
 let vw=0,vh=0,dpr=1,raf=0,visible=true;
 const bubbles=Array.from({length:24},(_,i)=>({
  x:((i*137.5)%100)/100,
  y:((i*53.1)%100)/100,
  r:2.6+(i%5)*1.75,
  speed:0.00014+(i%4)*0.00006,
  drift:0.006+(i%3)*0.004,
  phase:i*0.95,
  alpha:0.22+(i%4)*0.08,
 }));

 function resize(){
  dpr=Math.min(2,window.devicePixelRatio||1);
  vw=window.innerWidth;vh=window.innerHeight;
  bg.width=Math.round(vw*dpr);bg.height=Math.round(vh*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
 }
 resize();
 window.addEventListener('resize',resize,{passive:true});

 function draw(ms){
  if(!visible)return;
  const dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  const reduced=motion.matches;
  const t=reduced?0:ms/1000;
  ctx.clearRect(0,0,vw,vh);

  // Soft sunlit caustic rays drifting lazily from the ocean surface
  ctx.save();
  for(let i=0;i<4;i++){
   const bx=vw*(0.14+i*0.26)+Math.sin(t*0.28+i*1.6)*38;
   const rw=Math.max(120,vw*0.14);
   const rh=vh*0.72;
   const grad=ctx.createLinearGradient(bx,-40,bx+110,rh);
   const a0=(dark?0.048:0.085)*(0.78+0.22*Math.sin(t*0.42+i*2.1));
   grad.addColorStop(0,dark?`rgba(122,212,232,${a0})`:`rgba(130,208,224,${a0})`);
   grad.addColorStop(0.55,dark?`rgba(92,186,208,${a0*0.38})`:`rgba(146,216,228,${a0*0.42})`);
   grad.addColorStop(1,'rgba(120,206,224,0)');
   ctx.fillStyle=grad;
   ctx.beginPath();
   ctx.moveTo(bx-rw*0.45,-40);
   ctx.lineTo(bx+rw*0.45,-40);
   ctx.lineTo(bx+rw*0.95+90,rh);
   ctx.lineTo(bx-rw*0.15+90,rh);
   ctx.closePath();
   ctx.fill();
  }
  ctx.restore();

  // Sparse, delicate rising sea-glass micro-bubbles
  for(const b of bubbles){
   if(!reduced){
    b.y-=b.speed*16.67;
    if(b.y<-0.06){b.y=1.06;b.x=(b.x+0.31)%1;}
   }
   const x=(b.x+Math.sin(t*0.55+b.phase)*b.drift)*vw;
   const y=b.y*vh;
   ctx.save();
   ctx.globalAlpha=b.alpha*(dark?0.75:0.95);
   const g=ctx.createRadialGradient(x-b.r*0.32,y-b.r*0.32,0.5,x,y,b.r);
   g.addColorStop(0,dark?'rgba(216,246,252,0.34)':'rgba(255,255,255,0.75)');
   g.addColorStop(0.7,dark?'rgba(124,206,224,0.08)':'rgba(136,206,222,0.12)');
   g.addColorStop(1,dark?'rgba(156,226,240,0.26)':'rgba(104,182,202,0.28)');
   ctx.fillStyle=g;
   ctx.beginPath();ctx.arc(x,y,b.r,0,Math.PI*2);ctx.fill();
   ctx.lineWidth=0.85;
   ctx.strokeStyle=dark?'rgba(182,236,248,0.36)':'rgba(116,192,210,0.42)';
   ctx.stroke();
   ctx.fillStyle=dark?'rgba(255,255,255,0.65)':'rgba(255,255,255,0.92)';
   ctx.beginPath();ctx.arc(x-b.r*0.34,y-b.r*0.34,Math.max(0.7,b.r*0.22),0,Math.PI*2);ctx.fill();
   ctx.restore();
  }

  if(!reduced)raf=requestAnimationFrame(draw);
 }
 const kick=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(draw);};
 document.addEventListener('visibilitychange',()=>{visible=!document.hidden;if(visible)kick();});
 motion.addEventListener('change',kick);
 document.querySelectorAll('.icon-btn').forEach(b=>b.addEventListener('click',kick));
 kick();
})();

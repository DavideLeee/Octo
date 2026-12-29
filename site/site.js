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
        const macAsset = assets.find((a) => a.name === `Octo-${ver}-macos-arm64.pkg`) || assets.find((a) => a.name === `Octo-${ver}-macos-arm64.zip`);
        const winAsset = assets.find((a) => a.name === `Octo-${ver}-windows-setup.exe`) || assets.find((a) => a.name === `Octo-${ver}-windows.zip`);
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
  const done='<h3>'+tr('已经交付|Delivered')+'</h3><p>'+p[7]+'</p><div class="files">'+p.slice(8,10).map(x=>'<span>▤　'+x+'</span>').join('')+'</div><details><summary>'+tr('查看负责人复核记录|Review notes')+'</summary>'+summary+'</details>';
  const plan='<p>'+p[15]+'</p><div class="route"><div>Core · '+p[10]+'</div>↓<small>'+tr('调度助手分派两项并行工作|Dispatcher assigns two parallel tasks')+'</small><section><div>'+p[11]+'</div><div>'+p[12]+'</div></section>↓<div>↺ Core · '+p[13]+'</div>↓<div>'+p[14]+'</div></div>';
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

// Eight projects orbit one creator. Each arm follows its own spring.
(()=>{
 const canvas=document.querySelector('#ocean');
 if(!canvas)return;
 const ctx=canvas.getContext('2d'),motion=matchMedia('(prefers-reduced-motion: reduce)');
 const arms=[
  [173,64,130,193,'论文复现','Research','#8680ad'],
  [427,64,470,193,'产品设计','Design','#d38e53'],
  [81,180,144,291,'销售周报','Sales','#5d9583'],
  [519,180,456,291,'摄影网站','Portfolio','#b87861'],
  [89,343,174,365,'访谈整理','Interviews','#ae815e'],
  [511,343,426,365,'市场调研','Market study','#7c92b1'],
  [214,436,304,375,'数据分析','Analytics','#698a98'],
  [386,436,296,375,'课程笔记','Course notes','#9c7a91']
 ].map(([x,y,cx,cy,zh,en,color])=>({x,y,cx,cy,zh,en,color,offset:0,v:0}));
 ctx.scale(2,2);
 let mx=300,my=234,inside=false,last=-100,frame,shown=true;
 const oval=(x,y,w,h,color)=>{
  ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
 };
 function paint(ms){
  if(!shown)return;
  if(ms-last<32){frame=requestAnimationFrame(paint);return}
  last=ms;
  const t=motion.matches?0:ms/1450;
  const style=getComputedStyle(document.body), ink=style.color,accent=style.getPropertyValue('--accent').trim();
  const en=document.documentElement.lang==='en',bob=Math.sin(t)*3;
  ctx.clearRect(0,0,600,490);
  const labels=[];
  arms.forEach((a,i)=>{
   const side=Math.sign(a.x-300),row=i>>1;
   const dist=Math.hypot(mx-a.x,my-a.y);
   const target=inside&&!motion.matches?Math.max(0,1-dist/105)*19:0;
   a.v=(a.v+(target-a.offset)*.14)*.76;
   a.offset+=a.v;
   const x=a.x+side*(Math.sin(t+i)*3+a.offset*.56);
   const y=a.y+Math.cos(t*1.4+i)*6+Math.sign(a.y-245)*a.offset;
   const sx=300+side*[48,44,30,10][row],sy=249+bob;
   const curve=(k)=>{
    const u=1-k;
    return [sx*u**3+3*(300+side*[119,104,64,2][row])*k*u*u+3*(a.cx+Math.cos(t+i)*10)*k*k*u+x*k**3,
      sy*u**3+3*([222,319,354,349][row]+bob)*k*u*u+3*a.cy*k*k*u+y*k**3];
   };
   const l=[],r=[];
   for(let j=0;j<=64;j++){
    const u=j/64,[px,py]=curve(u),[nx,ny]=curve(u+.001);
    const angle=Math.atan2(ny-py,nx-px),w=1.5+14*(1-u)**2;
    const dx=Math.sin(angle)*w,dy=Math.cos(angle)*w;
    l.push([px-dx,py+dy]);r.push([px+dx,py-dy]);
   }
   ctx.fillStyle=accent;ctx.beginPath();
   for(const pt of l.concat(r.reverse()))ctx.lineTo(...pt);
   ctx.closePath();ctx.fill();
   labels.push({a,x,y,hover:inside&&dist<69});
  });
  ctx.save();ctx.translate(300,211+bob);
  ctx.fillStyle=accent;ctx.beginPath();
  ctx.moveTo(-68,37);ctx.bezierCurveTo(-67,-20,-83,-91,0,-91);
  ctx.bezierCurveTo(83,-91,67,-20,68,37);ctx.bezierCurveTo(68,87,-68,87,-68,37);ctx.fill();
  const d=Math.max(110,Math.hypot(mx-300,my-225));
  for(const side of [-1,1]){
   const x=side*22;
   oval(x,5,9,13,'#fff6e8');
   oval(x+4*(mx-300)/d,5+6*(my-225)/d,4.4,6.6,'#312420');
  }
  ctx.restore();
  for(const {a,x,y,hover} of labels){
   ctx.save();ctx.translate(x,y);
   ctx.font='500 '+(en?15:17)+'px -apple-system, "PingFang SC", sans-serif';
   const text=en?a.en:a.zh,w=ctx.measureText(text).width+48;
   ctx.beginPath();ctx.roundRect(-w/2,-20,w,40,13);
   ctx.shadowColor='rgba(30,20,12,.12)';ctx.shadowBlur=20;ctx.shadowOffsetY=7;
   ctx.fillStyle=style.getPropertyValue('--bg-elevated').trim();ctx.fill();
   ctx.shadowColor='transparent';ctx.strokeStyle=hover?accent:style.getPropertyValue('--border-strong').trim();ctx.lineWidth=1;ctx.stroke();
   oval(-w/2+18,0,5,5,a.color);
   ctx.fillStyle=ink;ctx.textBaseline='middle';ctx.fillText(text,-w/2+32,1);
   ctx.restore();
  }
  if(!motion.matches)frame=requestAnimationFrame(paint);
 }
 function start(){cancelAnimationFrame(frame);last=-100;frame=requestAnimationFrame(paint)}
 function track(e){
  const r=canvas.getBoundingClientRect();
  mx=(e.clientX-r.left)*600/r.width;my=(e.clientY-r.top)*490/r.height;inside=true;
  if(motion.matches)start();
 }
 canvas.addEventListener('pointermove',track);
 canvas.addEventListener('pointerdown',e=>{track(e);if(!motion.matches)arms.forEach(a=>a.v=6)});
 canvas.addEventListener('pointerleave',()=>{inside=false;mx=300;my=225;start()});
 new IntersectionObserver(([entry])=>{shown=entry.isIntersecting;start()}).observe(canvas);
 motion.addEventListener('change',start);
 document.querySelectorAll('.icon-btn').forEach(b=>b.addEventListener('click',start));
 start();
})();

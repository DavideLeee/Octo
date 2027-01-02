#!/usr/bin/env bash
# 查看 Octo 官网访问 / 下载点击 / App 开启统计（只读，不修改服务器数据）
# 用法：bash scripts/stats.sh [服务器IP] [天数]
set -euo pipefail
host=${1:-139.59.224.34}
days=${2:-14}
key=${OCTO_SSH_KEY:-$HOME/.ssh/octo_digitalocean}
[[ -r "$key" ]] || { echo "SSH key not found: $key" >&2; exit 1; }

ssh -i "$key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 "root@$host" "OCTO_DAYS=$days /opt/octo-node/bin/node" <<'NODE'
const {DatabaseSync}=require("node:sqlite");
const days=Number(process.env.OCTO_DAYS||14);
const db=new DatabaseSync("/var/lib/octo-auth/accounts.sqlite",{readOnly:true});
const q=(sql,...v)=>db.prepare(sql).all(...v);
const g=(sql,...v)=>db.prepare(sql).get(...v);
const pad=(s,n)=>String(s).padEnd(n);
const num=n=>String(n).padStart(6);

console.log("\n=== 官网访问与下载点击（最近 "+days+" 天）===");
const since=new Date(Date.now()-days*86400000).toISOString().slice(0,10);
const daily=q("SELECT day,type,SUM(count) c FROM site_events WHERE day>=? GROUP BY day,type ORDER BY day DESC",since);
const byDay={};
for(const r of daily){(byDay[r.day]??={view:0,download:0})[r.type]=r.c;}
const days_=Object.keys(byDay).sort().reverse();
if(!days_.length)console.log("  （暂无数据）");
for(const d of days_)console.log("  "+d+"   访问 "+num(byDay[d].view||0)+"   下载点击 "+num(byDay[d].download||0));

console.log("\n=== 下载点击按平台 ===");
const plat=q("SELECT platform,SUM(count) c FROM site_events WHERE type='download' AND day>=? GROUP BY platform",since);
if(!plat.length)console.log("  （暂无数据）");
for(const r of plat)console.log("  "+pad(r.platform||"未知",8)+num(r.c));

console.log("\n=== 最常访问页面 ===");
const pages=q("SELECT path,SUM(count) c FROM site_events WHERE type='view' AND day>=? GROUP BY path ORDER BY c DESC LIMIT 8",since);
if(!pages.length)console.log("  （暂无数据）");
for(const r of pages)console.log("  "+pad(r.path,24)+num(r.c));

console.log("\n=== App 真正打开使用（需用户主动开启匿名统计）===");
const tot=g("SELECT COUNT(DISTINCT install) n FROM usage_pings");
const recent=g("SELECT COUNT(DISTINCT install) n FROM usage_pings WHERE day>=?",since);
console.log("  累计安装数（去重）      "+num(tot.n));
console.log("  最近 "+days+" 天活跃      "+num(recent.n));
const vers=q("SELECT version,COUNT(DISTINCT install) n FROM usage_pings GROUP BY version ORDER BY n DESC LIMIT 6");
for(const r of vers)console.log("  "+pad("v"+r.version,24)+num(r.n));

console.log("\n=== 注册账号（真实用户数）===");
console.log("  注册账号总数            "+num(g("SELECT COUNT(*) n FROM accounts").n));
const mails=q("SELECT email,provider FROM accounts ORDER BY rowid DESC LIMIT 10");
for(const m of mails)console.log("    "+m.email+"  ("+m.provider+")");
console.log("");
db.close();
NODE

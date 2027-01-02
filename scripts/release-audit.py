#!/usr/bin/env python3
"""Create a source-only staging directory, with strict file allowlist and secret checks."""
from pathlib import Path
import re, shutil, sys
root=Path(__file__).resolve().parent.parent
dest=Path(sys.argv[1]).resolve()
if dest.exists():
    raise SystemExit("Staging destination must not exist.")
top={".gitignore","README.md","DEVELOPMENT.md","package.json"}
allowed={"auth":{".mjs",".example"},"integrations":{".js"},"mac":{".swift",".plist",".mjs",".sh"},"mac/installer":{".html",".txt",""},"mobile":{".json",".md"},"site":{".html",".css",".js",".svg"},"src":{".mjs"},"test":{".mjs"},"web":{".html",".js",".css",".svg"},"windows":{".mjs",".cmd",".vbs",".md",".cs",".iss"},".github/workflows":{".yml"},"scripts":{".py",".sh"},"docs":{".md"},"docs/readme":{".md"},"docs/assets":{".jpg",".png",".svg"}}
files=[root/f for f in top]
for directory,exts in allowed.items():
    d=root/directory
    if not d.is_dir(): continue
    for f in d.iterdir():
        if f.is_file() and f.suffix in exts and (not f.name.startswith(".") or f.name==".env.example"):
            files.append(f)
patterns={
"private key":r"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----",
"GitHub credential":r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})",
"API token":r"\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}",
"Google/Slack credential":r"\b(?:AIza[A-Za-z0-9_-]{35}|GOCSPX-[A-Za-z0-9_-]{15,}|xox[baprs]-[A-Za-z0-9-]{15,})",
"personal absolute path":r"/Users/(?:davide|andrew)/",
"personal email":r"[\w.+-]+@(?:gmail\.com|qq\.com|icloud\.com|outlook\.com)",
"AWS credentials":r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
}
problems=[]
for f in files:
    if not f.is_file() or f.is_symlink():raise SystemExit("Unexpected file: "+str(f.relative_to(root)))
    if f.suffix in {".jpg",".png"}:
        if f.stat().st_size>3_000_000: problems.append((str(f.relative_to(root)),0,"image too large"))
        continue
    data=f.read_text(encoding="utf-8")
    rel=str(f.relative_to(root))
    for label,pattern in patterns.items():
        if f.name=="release-audit.py":continue
        for match in re.finditer(pattern,data,re.I):
            if label=="personal email" and rel.startswith("site/") and match.group(0).lower()=="helmordavid@gmail.com":
                continue
            problems.append((rel,data[:match.start()].count("\n")+1,label))
if problems:
    for item in problems:print(*item,sep=":")
    raise SystemExit("Potential sensitive content detected. Inspect manually; no staging created.")
for f in sorted(files):
    out=dest/f.relative_to(root);out.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(f,out)
print("Audited and staged",len(files),"source files. No local data, credentials, app bundles or external repositories included.")

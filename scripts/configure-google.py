#!/usr/bin/env python3
"""Install this Octo project's Google web credentials over SSH, never via argv."""
import argparse
import ipaddress
import json
import pathlib
import re
import shlex
import subprocess
import sys

PROJECT = "octo-519207"
ORIGIN = "https://auth.octodesk.cn"
CALLBACK = ORIGIN + "/oauth/google/callback"

def credentials(path):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))["web"]
        client = data["client_id"]
        secret = data["client_secret"]
        if data["project_id"] != PROJECT or CALLBACK not in data["redirect_uris"]:
            raise ValueError()
        if not re.fullmatch(r"[A-Za-z0-9_-]+\.apps\.googleusercontent\.com", client):
            raise ValueError()
        if not re.fullmatch(r"[A-Za-z0-9_-]{16,200}", secret):
            raise ValueError()
        return {"OCTO_GOOGLE_CLIENT_ID": client, "OCTO_GOOGLE_CLIENT_SECRET": secret}
    except (OSError, KeyError, TypeError, ValueError):
        raise SystemExit("Invalid credential file: use Octo's newly downloaded Web application JSON.")

REMOTE = r'''
import json, os, pathlib, re, subprocess, sys, tempfile, time, urllib.request
origin = "https://auth.octodesk.cn"
p = pathlib.Path("/etc/octo-auth/service.env")
def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def request(url, data=None):
    req=urllib.request.Request(url, data=None if data is None else json.dumps(data).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=10) as response:
        return response.read()
def replace(content):
    fd, name = tempfile.mkstemp(dir=p.parent, prefix=".octo-env-")
    try:
        with os.fdopen(fd, "w") as f:
            os.fchmod(f.fileno(), 0o600)
            f.write(content)
            f.flush()
            os.fsync(f.fileno())
        os.replace(name, p)
    finally:
        if os.path.exists(name): os.unlink(name)
def verify():
    base="http://127.0.0.1:8787"
    for _ in range(15):
        try:
            result=json.loads(request(base+"/v1/desktop/start", {}))
            try:
                return result["methods"]["google"] is True and result["url"].startswith(origin+"/login?")
            finally:
                request(base+"/v1/desktop/cancel", {"id":result["id"],"poll":result["poll"]})
        except Exception:
            time.sleep(1)
    return False
try:
    values=json.load(sys.stdin)
    assert set(values)=={"OCTO_GOOGLE_CLIENT_ID","OCTO_GOOGLE_CLIENT_SECRET"}
    assert re.fullmatch(r"[A-Za-z0-9_-]+\.apps\.googleusercontent\.com", values["OCTO_GOOGLE_CLIENT_ID"])
    assert re.fullmatch(r"[A-Za-z0-9_-]{16,200}", values["OCTO_GOOGLE_CLIENT_SECRET"])
    original=p.read_text()
    assert "OCTO_AUTH_ORIGIN="+origin in original.splitlines()
    assert "OCTO_AUTH_BIND=127.0.0.1" in original.splitlines()
    request(origin+"/mobile")
    run("systemctl","is-active","--quiet","octo-auth")
except Exception:
    sys.exit("Preflight failed: verify HTTPS and existing Octo service; no settings changed.")
updated="\n".join(line for line in original.splitlines() if line.split("=",1)[0] not in values)+"\n"
updated+="".join(key+"="+value+"\n" for key,value in values.items())
try:
    replace(updated)
    run("systemctl","restart","octo-auth")
    assert verify()
except Exception:
    replace(original)
    try:
        run("systemctl","restart","octo-auth")
    except Exception:
        sys.exit("Rollback saved original settings, but restart needs inspection.")
    sys.exit("Google configuration failed; original settings restored.")
print("Google login configured; Octo login endpoint confirms Google is enabled.")
'''

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("server")
    parser.add_argument("json_file", type=pathlib.Path)
    parser.add_argument("--check", action="store_true", help="validate without SSH")
    parser.add_argument("--ssh-key", type=pathlib.Path, default=pathlib.Path.home()/".ssh/octo_digitalocean")
    args = parser.parse_args()
    try:
        server=str(ipaddress.IPv4Address(args.server))
    except ValueError:
        raise SystemExit("Expected a valid server IPv4.")
    data=credentials(args.json_file.expanduser())
    if args.check:
        print("Octo OAuth credential format and callback: OK; no connection made.")
        sys.exit(0)
    if not args.ssh_key.is_file():
        raise SystemExit("SSH key not found.")
    result=subprocess.run(
        ["ssh","-i",str(args.ssh_key),"-o","IdentitiesOnly=yes","-o","BatchMode=yes","-o","StrictHostKeyChecking=yes","-o","ConnectTimeout=15","root@"+server,
         "python3 -c "+shlex.quote(REMOTE)],
        input=json.dumps(data),text=True)
    sys.exit(result.returncode)

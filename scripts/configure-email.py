#!/usr/bin/env python3
"""Install Octo email OTP delivery credentials (Resend or SMTP) over SSH, never via argv."""
import argparse
import getpass
import ipaddress
import json
import pathlib
import re
import shlex
import subprocess
import sys

ORIGIN = "https://auth.octodesk.cn"
EMAIL_KEYS = {
    "OCTO_RESEND_API_KEY",
    "OCTO_EMAIL_FROM",
    "OCTO_SMTP_HOST",
    "OCTO_SMTP_PORT",
    "OCTO_SMTP_USER",
    "OCTO_SMTP_PASS",
    "OCTO_SMTP_SECURE",
}

REMOTE = r'''
import json, os, pathlib, subprocess, sys, tempfile, time, urllib.request
origin = "https://auth.octodesk.cn"
p = pathlib.Path("/etc/octo-auth/service.env")
all_email_keys = {
    "OCTO_RESEND_API_KEY", "OCTO_EMAIL_FROM",
    "OCTO_SMTP_HOST", "OCTO_SMTP_PORT", "OCTO_SMTP_USER", "OCTO_SMTP_PASS", "OCTO_SMTP_SECURE",
}
def run(*args):
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def request(url, data=None):
    req = urllib.request.Request(url, data=None if data is None else json.dumps(data).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return r.read()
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
    base = "http://127.0.0.1:8787"
    for _ in range(15):
        try:
            r = json.loads(request(base + "/v1/desktop/start", {}))
            try:
                return r["methods"]["email"] is True
            finally:
                request(base + "/v1/desktop/cancel", {"id": r["id"], "poll": r["poll"]})
        except Exception:
            time.sleep(1)
    return False
try:
    values = json.load(sys.stdin)
    assert set(values).issubset(all_email_keys)
    assert "OCTO_EMAIL_FROM" in values
    original = p.read_text()
    assert "OCTO_AUTH_ORIGIN=" + origin in original.splitlines()
    run("systemctl", "is-active", "--quiet", "octo-auth")
except Exception:
    sys.exit("Preflight failed: verify Octo auth service is active; no settings changed.")
updated = "\n".join(line for line in original.splitlines() if line.split("=", 1)[0] not in all_email_keys) + "\n"
updated += "".join(f"{k}={v}\n" for k, v in values.items())
try:
    replace(updated)
    run("systemctl", "restart", "octo-auth")
    assert verify()
except Exception:
    replace(original)
    try:
        run("systemctl", "restart", "octo-auth")
    except Exception:
        sys.exit("Rollback saved original settings, but restart needs inspection.")
    sys.exit("Email configuration verification failed; original settings restored.")
print("Email OTP delivery configured; Octo login endpoint confirms email sign-in is enabled.")
'''

def validate_from(value: str) -> str:
    v = value.strip()
    if "\n" in v or "\r" in v or not re.search(r"[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+", v):
        raise SystemExit("Invalid sender address (--from). Example: Octo <noreply@octodesk.cn>")
    return v

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("server", help="Server IPv4 address")
    parser.add_argument("--provider", choices=["resend", "smtp"], required=True)
    parser.add_argument("--from", dest="sender", required=True, help="Verified sender address, e.g. Octo <noreply@octodesk.cn>")
    parser.add_argument("--smtp-host", default="")
    parser.add_argument("--smtp-port", type=int, default=465)
    parser.add_argument("--smtp-user", default="")
    parser.add_argument("--check", action="store_true", help="Validate without SSH")
    parser.add_argument("--ssh-key", type=pathlib.Path, default=pathlib.Path.home() / ".ssh/octo_digitalocean")
    args = parser.parse_args()
    try:
        server = str(ipaddress.IPv4Address(args.server))
    except ValueError:
        raise SystemExit("Expected a valid server IPv4.")
    sender = validate_from(args.sender)
    payload = {"OCTO_EMAIL_FROM": sender}
    if args.provider == "resend":
        key = "re_test_placeholder_000000000000" if args.check else getpass.getpass("Resend API Key: ").strip()
        if not key or "\n" in key or len(key) < 10:
            raise SystemExit("Invalid Resend API Key.")
        payload["OCTO_RESEND_API_KEY"] = key
    else:
        if not args.smtp_host or not args.smtp_user or not (1 <= args.smtp_port <= 65535):
            raise SystemExit("SMTP requires --smtp-host, --smtp-port, and --smtp-user.")
        pw = "check-only-pass" if args.check else getpass.getpass("SMTP Password: ").strip()
        if not pw or "\n" in pw:
            raise SystemExit("Invalid SMTP password.")
        payload.update({
            "OCTO_SMTP_HOST": args.smtp_host.strip(),
            "OCTO_SMTP_PORT": str(args.smtp_port),
            "OCTO_SMTP_USER": args.smtp_user.strip(),
            "OCTO_SMTP_PASS": pw,
        })
    if args.check:
        print(f"Octo {args.provider} email configuration format: OK; no connection made.")
        sys.exit(0)
    if not args.ssh_key.is_file():
        raise SystemExit("SSH key not found.")
    result = subprocess.run(
        ["ssh", "-i", str(args.ssh_key), "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes",
         "-o", "StrictHostKeyChecking=yes", "-o", "ConnectTimeout=15", "root@" + server,
         "python3 -c " + shlex.quote(REMOTE)],
        input=json.dumps(payload), text=True,
    )
    sys.exit(result.returncode)

if __name__ == "__main__":
    main()

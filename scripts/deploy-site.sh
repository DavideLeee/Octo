#!/usr/bin/env bash
# Deploy the static Octo official website (octodesk.cn) alongside auth.octodesk.cn without disrupting auth.
set -euo pipefail
base=$(cd "$(dirname "$0")/.." && pwd)
site_dir="$base/site"
required=(index.html philosophy.html docs.html privacy.html style.css site.js octo.svg)
for f in "${required[@]}"; do
  [[ -f "$site_dir/$f" ]] || { echo "Missing site file: site/$f" >&2; exit 1; }
done
# Audit site files for accidental secrets or local personal paths.
python3 - "$site_dir" <<'AUDIT'
from pathlib import Path
import re, sys
root = Path(sys.argv[1])
bad = [
    r"-----BEGIN .*PRIVATE KEY-----",
    r"\b(?:gh[pousr]_|github_pat_|sk-|AIza|GOCSPX-)",
    r"/Users/(?:davide|andrew)/",
]
for f in sorted(root.iterdir()):
    if not f.is_file(): continue
    text = f.read_text(encoding="utf-8")
    for pat in bad:
        if re.search(pat, text):
            raise SystemExit(f"Sensitive pattern in {f.name}: {pat}")
print("Octo official site preflight: OK (" + str(len(list(root.iterdir()))) + " files)")
AUDIT
if [[ "${1:-}" == "--check" ]]; then exit 0; fi

host=${1:?Usage: deploy-site.sh SERVER_IPV4 [SITE_DOMAIN] [AUTH_DOMAIN] [SSH_KEY]}
site_domain=${2:-octodesk.cn}
auth_domain=${3:-auth.octodesk.cn}
key=${4:-$HOME/.ssh/octo_digitalocean}
[[ "$host" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Expected IPv4 address." >&2; exit 2; }
[[ -r "$key" ]] || { echo "SSH key not found: $key" >&2; exit 2; }

local_stage=$(mktemp -d "${TMPDIR:-/tmp}/octo-site.XXXXXXXX")
trap 'rm -rf -- "$local_stage"' EXIT
bundle="$local_stage/octo-site.tar.gz"
tar -C "$site_dir" -czf "$bundle" "${required[@]}"

ssh_opts=(-i "$key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15)
target="root@$host"
stage=$(ssh "${ssh_opts[@]}" "$target" 'mktemp -d /tmp/octo-site-deploy.XXXXXXXX')
[[ "$stage" =~ ^/tmp/octo-site-deploy\.[A-Za-z0-9]+$ ]] || { echo "Unexpected staging path." >&2; exit 1; }
scp "${ssh_opts[@]}" "$bundle" "$target:$stage/"

ssh "${ssh_opts[@]}" "$target" bash -s -- "$stage" "$site_domain" "$auth_domain" <<'REMOTE'
set -euo pipefail
stage=$1
site_domain=$2
auth_domain=$3
trap 'rm -rf -- "$stage"' EXIT

marker='# Octo managed HTTPS proxy'
config=/etc/caddy/Caddyfile
if [[ -e "$config" ]] && ! grep -Fxq "$marker" "$config"; then
  echo 'Existing unmanaged Caddy configuration; refusing to overwrite.' >&2
  exit 1
fi
systemctl is-active --quiet octo-auth
systemctl is-active --quiet caddy

install -d -m 755 /var/www/octodesk
tar -xzf "$stage/octo-site.tar.gz" -C "$stage"
for f in index.html philosophy.html docs.html privacy.html style.css site.js octo.svg; do
  install -m 644 "$stage/$f" "/var/www/octodesk/$f"
done

cat > "$stage/Caddyfile" <<CADDY
$marker
$auth_domain {
    reverse_proxy 127.0.0.1:8787
}

www.$site_domain {
    redir https://$site_domain{uri} permanent
}

$site_domain {
    root * /var/www/octodesk
    encode zstd gzip
    header {
        X-Content-Type-Options nosniff
        Referrer-Policy same-origin
        X-Frame-Options DENY
        Content-Security-Policy "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self' https://api.github.com; frame-ancestors 'none'; base-uri 'self'"
    }
    # Explicit handle ordering: Caddy evaluates try_files before reverse_proxy by default,
    # which would rewrite /v1/site/* to index.html and swallow the anonymous counter.
    handle /v1/site/* {
        reverse_proxy 127.0.0.1:8787
    }
    handle {
        try_files {path} {path}.html /index.html
        file_server
    }
}
CADDY

caddy validate --config "$stage/Caddyfile" --adapter caddyfile
cp -p "$config" "$stage/Caddyfile.old"
install -m 644 "$stage/Caddyfile" "$config"
if ! systemctl reload caddy; then
  cp -p "$stage/Caddyfile.old" "$config"
  systemctl reload caddy || true
  echo 'Caddy reload failed; previous Caddyfile restored.' >&2
  exit 1
fi
# Verify auth service and local static files are healthy.
curl -fsS "https://$auth_domain/mobile" -o /dev/null
test -f /var/www/octodesk/index.html
echo "Official site deployed to /var/www/octodesk and Caddy reloaded; https://$auth_domain/mobile verified OK."
REMOTE

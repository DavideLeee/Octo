#!/usr/bin/env bash
# Bootstrap the private Octo account service. No public HTTP or TLS listener yet.
set -euo pipefail
base=$(cd "$(dirname "$0")/.." && pwd)
# Explicit allowlist, preserving the relative import layout. No local data or credentials.
files=(package.json auth/service.mjs auth/relay.mjs auth/mobile.mjs auth/smtp.mjs src/workflow.mjs web/workflow-view.js web/deliverable-view.js)
local_stage=$(mktemp -d "${TMPDIR:-/tmp}/octo-cloud.XXXXXXXX")
trap 'rm -rf -- "$local_stage"' EXIT
bundle="$local_stage/octo-cloud.tar.gz"
tar -C "$base" -czf "$bundle" "${files[@]}"
mkdir "$local_stage/check"
tar -xzf "$bundle" -C "$local_stage/check"
# Test the exact deploy bundle in isolation, without using real credentials or listening publicly.
node --input-type=module - "$local_stage/check" <<'CHECK'
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
const dir=process.argv[2];
const {createAuthService,authOptions}=await import(pathToFileURL(join(dir,'auth/service.mjs')).href);
const origin='https://example.invalid';
const service=createAuthService(authOptions({OCTO_AUTH_ORIGIN:origin,OCTO_AUTH_SECRET:randomBytes(32).toString('hex'),OCTO_AUTH_DB:join(dir,'accounts.sqlite'),OCTO_RELAY_ENABLED:'1'}));
try {
 for (const path of ['/mobile','/mobile/app.js','/mobile/manifest.json']) {
  const res=await service.handle(new Request(origin+path));
  if(res.status!==200)throw Error('Bundle preflight failed: '+path+' '+res.status);
 }
 console.log('Octo cloud bundle preflight: OK');
} finally {service.close();}
CHECK
if [[ "${1:-}" == '--check' ]]; then exit 0; fi
host=${1:?Usage: deploy-cloud.sh SERVER_IPV4 [SSH_KEY]}
key=${2:-$HOME/.ssh/octo_digitalocean}
[[ "$host" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Expected an IPv4 address.' >&2; exit 2; }
[[ -r "$key" ]] || { echo 'SSH key not found.' >&2; exit 2; }
ssh_opts=(-i "$key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15)
target="root@$host"
stage=$(ssh "${ssh_opts[@]}" "$target" 'mktemp -d /tmp/octo-deploy.XXXXXXXX')
[[ "$stage" =~ ^/tmp/octo-deploy\.[A-Za-z0-9]+$ ]] || { echo 'Unexpected staging path.' >&2; exit 1; }
scp "${ssh_opts[@]}" "$bundle" "$target:$stage/"
ssh "${ssh_opts[@]}" "$target" bash -s -- "$stage" "$host" <<'REMOTE'
set -euo pipefail
stage=$1
host=$2
trap 'rm -rf -- "$stage"' EXIT
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl xz-utils openssl
if ! /opt/octo-node/bin/node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)' 2>/dev/null; then
  cd "$stage"
  url=https://nodejs.org/dist/latest-v24.x
  curl -fsS --retry 3 "$url/SHASUMS256.txt" -o SHASUMS256.txt
  awk '$2 ~ /^node-v24\.[0-9]+\.[0-9]+-linux-x64\.tar\.xz$/ {print}' SHASUMS256.txt > node.sha256
  test "$(wc -l < node.sha256)" -eq 1
  archive=$(awk '{print $2}' node.sha256)
  curl -fsS --retry 3 "$url/$archive" -o "$archive"
  sha256sum -c node.sha256
  mkdir -p /opt/octo-node
  tar -xJf "$archive" --strip-components=1 -C /opt/octo-node
fi
id octo-auth >/dev/null 2>&1 || useradd --system --home-dir /var/lib/octo-auth --shell /usr/sbin/nologin octo-auth
install -d -m 755 /opt/octo-auth /opt/octo-auth/auth /opt/octo-auth/src /opt/octo-auth/web
install -d -m 700 -o octo-auth -g octo-auth /var/lib/octo-auth
tar -xzf "$stage/octo-cloud.tar.gz" -C "$stage"
install -m 644 "$stage/package.json" /opt/octo-auth/
install -m 644 "$stage/auth/service.mjs" "$stage/auth/relay.mjs" "$stage/auth/mobile.mjs" "$stage/auth/smtp.mjs" /opt/octo-auth/auth/
install -m 644 "$stage/src/workflow.mjs" /opt/octo-auth/src/
install -m 644 "$stage/web/workflow-view.js" "$stage/web/deliverable-view.js" /opt/octo-auth/web/
install -d -m 700 /etc/octo-auth
if [[ ! -e /etc/octo-auth/service.env ]]; then
  umask 077
  {
    printf 'OCTO_AUTH_ORIGIN=https://%s\n' "$host"
    printf 'OCTO_AUTH_BIND=127.0.0.1\nOCTO_AUTH_PORT=8787\n'
    printf 'OCTO_AUTH_DB=/var/lib/octo-auth/accounts.sqlite\nOCTO_RELAY_ENABLED=1\n'
    printf 'OCTO_AUTH_SECRET=%s\n' "$(openssl rand -hex 32)"
  } > /etc/octo-auth/service.env
fi
cat > /etc/systemd/system/octo-auth.service <<'UNIT'
[Unit]
Description=Octo account and collaboration service
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=octo-auth
Group=octo-auth
EnvironmentFile=/etc/octo-auth/service.env
ExecStart=/opt/octo-node/bin/node /opt/octo-auth/auth/service.mjs
Restart=on-failure
RestartSec=3
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/octo-auth

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --now octo-auth
systemctl restart octo-auth
for n in {1..20}; do
  if curl -fs http://127.0.0.1:8787/mobile -o /dev/null; then
    echo 'Octo service: active; internal mobile endpoint: OK.'
    /opt/octo-node/bin/node --version
    exit 0
  fi
  sleep 1
done
systemctl --no-pager status octo-auth || true
journalctl -u octo-auth -n 25 --no-pager || true
exit 1
REMOTE

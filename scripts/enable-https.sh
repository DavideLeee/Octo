#!/usr/bin/env bash
# Publish an already-deployed Octo service through Caddy, without exposing 8787.
set -euo pipefail
host=${1:?Usage: enable-https.sh SERVER_IPV4 AUTH_DOMAIN [SSH_KEY]}
domain=${2:?Provide the public auth domain}
key=${3:-$HOME/.ssh/octo_digitalocean}
[[ "$host" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Expected IPv4.' >&2; exit 2; }
[[ "$domain" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$ && "$domain" != *..* ]] || { echo 'Expected a public DNS name.' >&2; exit 2; }
[[ -r "$key" ]] || { echo 'SSH key not found.' >&2; exit 2; }
# A local VPN DNS resolver can substitute a synthetic IP or cache an old answer.
# When the system answer differs, verify against Google's public DNS over HTTPS.
resolved=$(dig +short +time=5 +tries=2 A "$domain" 2>/dev/null | sort -u || true)
if [[ "$resolved" == "$host" ]]; then
  echo "DNS: $domain -> $host OK (local resolver)"
else
  echo 'Local DNS differs; verifying public DNS over HTTPS...'
  if ! curl --proto '=https' --fail --silent --show-error --connect-timeout 5 --max-time 15 \
      "https://dns.google/resolve?name=$domain&type=A" |
      node -e '
        const fs = require("node:fs");
        const [domain, host] = process.argv.slice(1);
        try {
          const r = JSON.parse(fs.readFileSync(0, "utf8"));
          const expected = domain.toLowerCase() + ".";
          const records = (r.Answer || []).filter(a => a.type === 1 && a.name.toLowerCase() === expected);
          const ips = [...new Set(records.map(a => a.data))];
          if (r.Status !== 0 || ips.length !== 1 || ips[0] !== host) process.exit(1);
        } catch { process.exit(1); }
      ' "$domain" "$host"; then
    echo "Public DNS verification did not confirm $domain -> $host. Retry later." >&2
    exit 1
  fi
  echo "DNS: $domain -> $host OK (public DNS)"
fi
ssh -i "$key" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15 "root@$host" bash -s -- "$domain" <<'REMOTE'
set -euo pipefail
domain=$1
envfile=/etc/octo-auth/service.env
config=/etc/caddy/Caddyfile
marker='# Octo managed HTTPS proxy'
systemctl is-active --quiet octo-auth
curl -fsS http://127.0.0.1:8787/mobile -o /dev/null
test -f "$envfile"
grep -qx 'OCTO_AUTH_BIND=127.0.0.1' "$envfile"
grep -qx 'OCTO_AUTH_PORT=8787' "$envfile"
# Never overwrite a pre-existing Caddy site that is not managed by Octo.
if [[ -e "$config" ]] && ! grep -Fxq "$marker" "$config"; then
  echo 'Existing unmanaged Caddy configuration; stop to avoid changing another site.' >&2
  exit 1
fi
if ! command -v caddy >/dev/null; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq caddy
fi
umask 077
stage=$(mktemp -d /tmp/octo-https.XXXXXXXX)
trap 'rm -rf -- "$stage"' EXIT
cat > "$stage/Caddyfile" <<CADDY
$marker
$domain {
    reverse_proxy 127.0.0.1:8787
}
CADDY
caddy validate --config "$stage/Caddyfile" --adapter caddyfile
# Preserve the original secret, database, and any email/OAuth settings.
cp -p "$envfile" "$stage/service.env.old"
awk -v origin="https://$domain" '
  /^OCTO_AUTH_ORIGIN=/ {if(!found++) print "OCTO_AUTH_ORIGIN=" origin; next}
  {print}
  END {if(!found) print "OCTO_AUTH_ORIGIN=" origin}
' "$envfile" > "$stage/service.env"
install -m 600 "$stage/service.env" "$envfile"
systemctl restart octo-auth
ready=false
for n in {1..15}; do
  if curl -fs http://127.0.0.1:8787/mobile -o /dev/null; then ready=true; break; fi
  sleep 1
done
if [[ "$ready" != true ]]; then
  cp -p "$stage/service.env.old" "$envfile"
  systemctl restart octo-auth
  echo 'Octo failed to start with its public origin. Original settings restored.' >&2
  exit 1
fi
install -m 644 "$stage/Caddyfile" "$config"
systemctl enable --now caddy
systemctl reload caddy
echo 'Octo HTTPS proxy running; checking trusted certificate and mobile page...'
# Check via the real public domain; never ignore certificate verification.
for n in {1..12}; do
  if curl -fsS --connect-timeout 5 --max-time 10 "https://$domain/mobile" -o /dev/null 2>/dev/null; then
    echo "HTTPS ready: https://$domain/mobile"
    exit 0
  fi
  sleep 5
done
echo 'HTTPS not yet reachable. Verify public DNS and inbound TCP 80/443; do not open 8787.' >&2
systemctl is-active caddy octo-auth || true
exit 1
REMOTE

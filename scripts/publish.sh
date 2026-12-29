#!/bin/bash
# Publish a reviewed source snapshot and macOS release to the existing official repo.
set -euo pipefail
export GH_PAGER=cat GIT_PAGER=cat
cd "$(dirname "$0")/.."
ROOT="$PWD"
VERSION="$(node -p 'require("./package.json").version')"
PLIST_VER="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' mac/Info.plist)"
test "$VERSION" = "$PLIST_VER" || { echo "Version mismatch: package.json=$VERSION vs mac/Info.plist=$PLIST_VER"; exit 1; }
REPO="DavideLeee/Octo"
ASSET="$ROOT/dist/Octo-$VERSION-macos-arm64.zip"
test -f "$ASSET" && test -f "$ASSET.sha256" || { echo "Missing release asset or checksum: $ASSET"; exit 1; }
(cd "$(dirname "$ASSET")"; shasum -a 256 -c "$(basename "$ASSET").sha256")
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
python3 scripts/release-audit.py "$STAGE/source"
if [[ "${1:-}" == "--check" ]]; then echo "Source and package preflight: OK (v$VERSION)"; exit 0; fi
test "$(gh api user --jq .login)" = "DavideLeee" || { echo "Wrong GitHub account"; exit 1; }
# Never force push or replace an existing release. Require main tip to match the latest
# published semver tag (or an identical audited snapshot on retry).
if gh repo view "$REPO" --json nameWithOwner,visibility,defaultBranchRef > "$STAGE/repo.json"; then
  node -e 'const r=require(process.argv[1]);if(r.nameWithOwner.toLowerCase()!=="davideleee/octo"||r.visibility!=="PUBLIC"||r.defaultBranchRef.name!=="main")process.exit(1)' "$STAGE/repo.json"
  if gh release view "v$VERSION" --repo "$REPO" >/dev/null 2>&1; then echo "Release v$VERSION already exists; not overwriting."; exit 1; fi
  gh repo clone "$REPO" "$STAGE/repo" -- --branch main --single-branch
  cd "$STAGE/repo"
  git fetch --tags --quiet
  # Preserve project history; reject unrelated remote files not covered by the audited snapshot.
  python3 - "$STAGE/source" <<'PY'
from pathlib import Path
import subprocess, sys, shutil
source = Path(sys.argv[1])
tracked = subprocess.check_output(["git","ls-files","-z"]).decode().strip("\0").split("\0")
for name in tracked:
    if name and not (source/name).is_file():
        raise SystemExit("Remote file not covered by the audited source snapshot; inspect manually: "+name)
for f in source.rglob("*"):
    if f.is_file():
        rel=f.relative_to(source)
        dst=Path(rel)
        if dst.is_symlink() or any(parent.is_symlink() for parent in dst.parents):
            raise SystemExit("Unexpected symbolic link in repository")
        dst.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(f,dst)
PY
  git add -- .
  if ! git diff --cached --quiet; then
    latest_tag="$(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=-v:refname | head -n 1)"
    test -n "$latest_tag" || { echo "Could not locate previous release tag on remote."; exit 1; }
    previous="$(git rev-parse "${latest_tag}^{commit}")"
    test "$(git rev-parse HEAD)" = "$previous" || { echo "Remote main changed since $latest_tag. Inspect before publishing."; exit 1; }
    echo "Base release verified: $latest_tag ($previous)"
    git diff --cached --stat
    git -c user.name=DavideLeee -c user.email=DavideLeee@users.noreply.github.com commit -m "Octo v$VERSION"
    git push origin HEAD:main
  else
    echo "Remote main already matches the audited source."
  fi
else
  echo "Could not confirm the existing repository. Stop; do not create or overwrite another repository."
  exit 1
fi
target="$(git rev-parse HEAD)"
gh release create "v$VERSION" "$ASSET" "$ASSET.sha256" --repo "$REPO" --target "$target" \
  --title "Octo v$VERSION for macOS (Apple Silicon)" \
  --notes "### Octo v$VERSION for macOS (Apple Silicon)

- Official site & docs: https://octodesk.cn (Docs: https://octodesk.cn/docs)
- Default account service & mobile remote workbench: https://auth.octodesk.cn/mobile

#### Highlights in v$VERSION
- **Long-running autonomy**: transient network/timeout exponential retry, JSON self-healing retry, quota cooldown tracking & Dispatcher helper fallback, partial-batch retry, engine-wide keep-awake, sleep/restart checkpoint recovery, structured long-term memory, and pinned-first multi-project scheduling.
- **Done, Plan & Chat**: Core verification badges and plain-language summaries in Done; interactive dynamic SVG flowchart in Plan with collision-free multi-loop routing, decision/milestone states, rework timelines, and AlphaLab-style multi-round research support; per-project budget & duration controls.
- **Accounts, Collaboration & Mobile**: unified verified accounts across Google OAuth and email OTP, zero-dependency SMTP + Resend email delivery support, member self-leave with immediate revocation, richer safe snapshots (model identity & budget), and upgraded mobile workbench.
- **Official website & release pipeline**: minimalist octodesk.cn site, dynamic tag-verified publish script, and macOS packaging script.

#### Installation
Unzip \`Octo-$VERSION-macos-arm64.zip\` and move \`Octo.app\` to Applications. Requires Node.js 22.18+ and locally installed Agents. Ad-hoc signed (not yet Apple notarized); on first launch right-click Open or run \`xattr -dr com.apple.quarantine /Applications/Octo.app\`."

#!/bin/bash
# Publish a reviewed source snapshot to the existing official repo, or create it once.
set -euo pipefail
export GH_PAGER=cat GIT_PAGER=cat
cd "$(dirname "$0")/.."
ROOT="$PWD"
VERSION="$(node -p 'require("./package.json").version')"
REPO="DavideLeee/Octo"
ASSET="$ROOT/dist/Octo-$VERSION-macos-arm64.zip"
test -f "$ASSET" && test -f "$ASSET.sha256"
(cd "$(dirname "$ASSET")"; shasum -a 256 -c "$(basename "$ASSET").sha256")
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT
python3 scripts/release-audit.py "$STAGE/source"
if [[ "${1:-}" == "--check" ]]; then echo "Source and package preflight: OK"; exit 0; fi
test "$(gh api user --jq .login)" = "DavideLeee" || { echo "Wrong GitHub account"; exit 1; }
# Never force push or replace an existing release. Require the previous tagged
# release to be the main tip, or an identical audited snapshot after a retry.
if gh repo view "$REPO" --json nameWithOwner,visibility,defaultBranchRef > "$STAGE/repo.json"; then
  node -e 'const r=require(process.argv[1]);if(r.nameWithOwner.toLowerCase()!=="davideleee/octo"||r.visibility!=="PUBLIC"||r.defaultBranchRef.name!=="main")process.exit(1)' "$STAGE/repo.json"
  if gh release view "v$VERSION" --repo "$REPO" >/dev/null 2>&1; then echo "Release v$VERSION already exists; not overwriting."; exit 1; fi
  gh repo clone "$REPO" "$STAGE/repo" -- --branch main --single-branch
  cd "$STAGE/repo"
  # Preserve project history; reject unrelated files or unpublished changes.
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
    # This release is specifically based on the known 0.9.2 public release.
    previous="$(git rev-parse 'v0.9.2^{commit}')"
    test "$(git rev-parse HEAD)" = "$previous" || { echo "Remote main changed since the previous release. Inspect before publishing."; exit 1; }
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
gh release create "v$VERSION" "$ASSET" "$ASSET.sha256" --repo "$REPO" --target "$target" --title "Octo v$VERSION for macOS (Apple Silicon)" --notes "Unzip and move Octo.app to Applications. Requires Node.js 22.18+ and locally installed Agents. Ad-hoc signed, not Apple notarized. Default account service: https://auth.octodesk.cn. Google sign-in availability depends on OAuth audience configuration; local projects work without signing in. Cross-network projects explicitly opt in to cloud relay. See the README for limitations."

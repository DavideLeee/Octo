import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync, rmSync, lstatSync, realpathSync, readdirSync, unlinkSync } from "node:fs";
import { join, relative, dirname, isAbsolute } from "node:path";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const HISTORY_DIR = ".octo-history";
const MAX_SNAPSHOTS = 12;
const MAX_FILE_BYTES = 8 * 1024 * 1024;

function isInside(root, target) {
  try {
    if (!root || !target || !isAbsolute(target)) return false;
    const realRoot = realpathSync(root);
    const realTarget = realpathSync(target);
    const rel = relative(realRoot, realTarget);
    return !!rel && !/^\.\.(?:[\\/]|$)/.test(rel) && !isAbsolute(rel);
  } catch {
    return false;
  }
}

export function isGitWorkspace(root) {
  try {
    if (!root || !existsSync(root)) return false;
    const out = execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd: root,
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 3000,
    }).toString().trim();
    return out === "true";
  } catch {
    return false;
  }
}

function historyRoot(root) {
  return join(root, HISTORY_DIR);
}

function pruneSnapshots(root) {
  const hRoot = historyRoot(root);
  if (!existsSync(hRoot)) return;
  try {
    const entries = readdirSync(hRoot)
      .filter((name) => /^[a-z0-9-]+$/i.test(name))
      .map((name) => {
        const metaPath = join(hRoot, name, "meta.json");
        try {
          const meta = JSON.parse(readFileSync(metaPath, "utf8"));
          return { name, time: Number(meta.time) || 0 };
        } catch {
          return { name, time: 0 };
        }
      })
      .sort((a, b) => b.time - a.time);
    for (const stale of entries.slice(MAX_SNAPSHOTS)) {
      rmSync(join(hRoot, stale.name), { recursive: true, force: true });
    }
  } catch {}
}

/**
 * Capture a lightweight snapshot before/when a task's files are accepted.
 * Records previous contents for modified files and marks newly added files so
 * users can cleanly roll back with zero Git jargon.
 */
export function captureSnapshot(root, title, filePaths = [], options = {}) {
  if (!root || !existsSync(root)) return null;
  const realRoot = realpathSync(root);
  const id = `${Date.now().toString(36)}-${randomUUID().slice(0, 6)}`;
  const snapDir = join(historyRoot(realRoot), id);
  const filesDir = join(snapDir, "files");
  const seen = new Set();
  const changedFiles = [];

  for (const rawPath of filePaths || []) {
    if (typeof rawPath !== "string" || !rawPath) continue;
    const abs = isAbsolute(rawPath) ? rawPath : join(realRoot, rawPath);
    if (!existsSync(abs)) continue;
    let stat;
    try {
      stat = lstatSync(abs);
      if (stat.isSymbolicLink() || !stat.isFile()) continue;
    } catch {
      continue;
    }
    if (!isInside(realRoot, abs)) continue;
    const rel = relative(realRoot, realpathSync(abs));
    if (seen.has(rel) || rel.startsWith(HISTORY_DIR)) continue;
    seen.add(rel);
    if (stat.size > MAX_FILE_BYTES) {
      changedFiles.push({ rel, status: "added", hadPrev: false, skippedSize: true });
      continue;
    }
    const prevMode = options.previousFiles && Object.prototype.hasOwnProperty.call(options.previousFiles, rel);
    if (prevMode) {
      const backupDst = join(filesDir, rel);
      mkdirSync(dirname(backupDst), { recursive: true });
      const prevContent = options.previousFiles[rel];
      if (Buffer.isBuffer(prevContent)) writeFileSync(backupDst, prevContent);
      else writeFileSync(backupDst, String(prevContent), "utf8");
      changedFiles.push({ rel, status: "modified", hadPrev: true });
    } else if (options.mode === "backup") {
      const backupDst = join(filesDir, rel);
      mkdirSync(dirname(backupDst), { recursive: true });
      copyFileSync(abs, backupDst);
      changedFiles.push({ rel, status: "modified", hadPrev: true });
    } else {
      changedFiles.push({ rel, status: "added", hadPrev: false });
    }
  }

  if (!changedFiles.length) return null;
  mkdirSync(snapDir, { recursive: true });
  const meta = {
    id,
    time: Date.now(),
    title: String(title || "未命名改动").slice(0, 100),
    fileCount: changedFiles.length,
    files: changedFiles.slice(0, 80),
  };
  writeFileSync(join(snapDir, "meta.json"), JSON.stringify(meta, null, 2), { mode: 0o600 });
  pruneSnapshots(realRoot);
  return meta;
}

/**
 * Restore workspace files to their state before the specified snapshot.
 * Automatically saves a safety backup snapshot of current files first.
 */
export function restoreSnapshot(root, snapshotId) {
  if (!root || !existsSync(root)) throw Error("项目工作目录不存在，无法恢复。");
  if (!/^[a-z0-9-]+$/i.test(String(snapshotId || ""))) throw Error("无效的版本记录。");
  const realRoot = realpathSync(root);
  const snapDir = join(historyRoot(realRoot), snapshotId);
  const metaPath = join(snapDir, "meta.json");
  if (!existsSync(metaPath)) throw Error("找不到这份版本记录，可能已被自动清理。");
  const meta = JSON.parse(readFileSync(metaPath, "utf8"));
  const filesDir = join(snapDir, "files");

  // Save a safety backup of the files that are about to be changed/removed.
  const currentPaths = (meta.files || [])
    .map((f) => join(realRoot, f.rel))
    .filter((p) => existsSync(p));
  const backupMeta = currentPaths.length
    ? captureSnapshot(realRoot, "恢复前自动备份：" + meta.title, currentPaths, { mode: "backup" })
    : null;

  let restoredCount = 0;
  let removedCount = 0;
  for (const f of meta.files || []) {
    if (!f?.rel || f.skippedSize) continue;
    const target = join(realRoot, f.rel);
    // Reject traversal outside workspace.
    const normRel = relative(realRoot, target);
    if (!normRel || /^\.\.(?:[\\/]|$)/.test(normRel) || isAbsolute(normRel)) continue;
    if (f.hadPrev) {
      const backupFile = join(filesDir, f.rel);
      if (existsSync(backupFile)) {
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(backupFile, target);
        restoredCount++;
      }
    } else if (f.status === "added" && existsSync(target)) {
      try {
        if (!lstatSync(target).isSymbolicLink() && lstatSync(target).isFile()) {
          unlinkSync(target);
          removedCount++;
        }
      } catch {}
    }
  }
  return {
    ok: true,
    restoredId: meta.id,
    title: meta.title,
    restoredCount,
    removedCount,
    backup: backupMeta,
  };
}

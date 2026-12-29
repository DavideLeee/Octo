import {
  mkdirSync,
  realpathSync,
  writeFileSync,
  lstatSync,
  readFileSync,
  renameSync,
} from "node:fs";
import { join, isAbsolute } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import { metrics } from "../web/report.js";

const hash = (text) => createHash("sha256").update(text).digest("hex");
export function bindWorkspace(p, root) {
  if (!isAbsolute(root)) throw Error("请选择完整的本地文件夹路径");
  let parent, folder;
  try {
    parent = realpathSync(root);
    const name = Array.from(p.title.replace(/[\/\\:*?"<>|\x00-\x1f]/g, "-"))
      .slice(0, 30)
      .join("");
    folder = join(parent, "Octo · " + name + " - " + randomUUID().slice(0, 8));
    mkdirSync(folder, { mode: 0o700 });
  } catch {
    throw Error("无法在所选文件夹中新建项目，请检查位置和写入权限。");
  }
  p.workspace = { root: parent, folder, files: {} };
}
function publish(w, filename, text) {
  const prev = w.files[filename];
  const digest = hash(text);
  if (prev?.digest === digest) return;
  let out = prev?.name || filename;
  const path = join(w.folder, out);
  let replace = false;
  try {
    const st = lstatSync(path);
    if (prev && st.isFile() && st.size < 16000000 && hash(readFileSync(path)) === prev.digest)
      replace = true;
    else out = filename.replace(/(\.[^.]+)$/, " - " + randomUUID().slice(0, 8) + "$1");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const target = join(w.folder, out);
  const tmp = replace ? target + "." + randomUUID() + ".tmp" : target;
  writeFileSync(tmp, text, { flag: "wx", mode: 0o600, flush: true });
  if (replace) renameSync(tmp, target);
  w.files[filename] = { name: out, digest };
}
export function syncWorkspace(p) {
  const w = p.workspace;
  if (!w) return;
  try {
    if (realpathSync(w.folder) !== w.folder) throw Error();
    const plan = p.steps
      .map((s) => "- [" + (s.done && !s.warning ? "x" : " ") + "] " + s.title)
      .join("\n");
    const parts = [
      "# " + p.title,
      p.goal,
      ...p.instructions.map((t) => "补充要求 · " + t),
      "## 计划\n" + plan,
    ];
    for (const s of p.steps)
      if (s.result && s.kind !== "plan")
        parts.push("## " + s.title + "\n\n" + (s.stale ? "数据有变化，请复核。\n" : "") + s.result);
    if (p.board) {
      const b = p.board;
      parts.push("## " + b.title, metrics(b.rows).summary, b.note);
      const cell = (v) =>
        '"' +
        String(v)
          .replace(/^[=+@-]/, "'$&")
          .replaceAll('"', '""') +
        '"';
      publish(
        w,
        "行业周报.csv",
        "\ufeff周次,行业,金额\n" +
          b.rows.map((r) => [r.week, cell(r.sector), r.cents / 100].join(",")).join("\n"),
      );
    }
    const notes = p.steps.filter((s) => s.kind === "deep" && s.done && !s.stale);
    if (notes.length || w.files["精读笔记.md"])
      publish(
        w,
        "精读笔记.md",
        [
          "# 精读笔记",
          "仅核对引文与提取文字是否一致。观点、数据和适用范围请对照原稿复核。",
          ...notes.map((s) => "## " + s.title + "\n\n" + s.result),
        ].join("\n\n") + "\n",
      );
    publish(w, "项目成果.md", parts.join("\n\n") + "\n");
    delete w.error;
  } catch {
    w.error = "写入文件夹失败，进度仍保存在 Octo。请检查权限或重新选择位置。";
  }
}

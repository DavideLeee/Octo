import { splitText } from "./research.mjs";
import {
  readdirSync,
  realpathSync,
  lstatSync,
  openSync,
  closeSync,
  fstatSync,
  readFileSync,
  constants,
} from "node:fs";
import { join, isAbsolute, resolve, relative, sep } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const allowed = /\.(md|txt|csv|pdf)$/i;
const stamp = (s) => [s.dev, s.ino, s.size, s.mtimeMs].join(":");
const limit = (name) => (/\.pdf$/i.test(name) ? 24 * 1024 * 1024 : 1024 * 1024);
export function discover(root) {
  if (!root || !isAbsolute(root)) throw Error("请先选择项目文件夹");
  root = realpathSync(root);
  const entries = [],
    queue = [root];
  let n = 0;
  while (queue.length && n++ < 150) {
    const dir = queue.shift();
    if (realpathSync(dir) !== dir) continue;
    const children = readdirSync(dir, { withFileTypes: true });
    for (const item of children) {
      if (
        item.name.startsWith(".") ||
        item.name.startsWith("Octo · ") ||
        item.name === "node_modules" ||
        item.isSymbolicLink()
      )
        continue;
      const file = join(dir, item.name);
      if (item.isDirectory() && relative(root, file).split(sep).length <= 3 && queue.length < 150)
        queue.push(file);
      if (!item.isFile() || !allowed.test(item.name)) continue;
      const s = lstatSync(file);
      entries.push({
        name: relative(root, file),
        size: s.size,
        stamp: stamp(s),
        oversize: s.size > limit(file),
      });
      if (entries.length === 300) return entries;
    }
  }
  return entries;
}
function check(root, entry) {
  const file = resolve(root, entry.name);
  if (
    !allowed.test(file) ||
    !file.startsWith(root.endsWith(sep) ? root : root + sep) ||
    realpathSync(file) !== file ||
    entry.name.split(sep).some((x) => !x || x.startsWith("."))
  )
    throw Error("材料必须位于项目文件夹内，不能使用链接");
  const s = lstatSync(file);
  if (!s.isFile() || stamp(s) !== entry.stamp || s.size > limit(file))
    throw Error("材料已变动或过大，请重新选择：" + entry.name);
  return file;
}
export function select(root, entries) {
  if (!Array.isArray(entries) || entries.length > 12) throw Error("一次最多选 12 份材料");
  if (!entries.length) return [];
  const canonical = realpathSync(root);
  return entries.map(({ name, stamp }) => {
    check(canonical, { name, stamp });
    return { name, stamp };
  });
}
function decodePDF(bytes) {
  if (process.platform !== "darwin") {
    throw Error("PDF 自动文本提取仅在 Mac 桌面版内置，请转换为 Markdown/TXT 或让本地 Agent 直接读取原件");
  }
  const bin = fileURLToPath(new URL("../../Helpers/ReadPDF", import.meta.url));
  const { stdout, status } = spawnSync(bin, [], {
    input: bytes,
    timeout: 25000,
    maxBuffer: 8 * 1024 * 1024,
    env: {},
  });
  if (status !== 0) throw Error("无法提取 PDF，请检查文件是否加密，或使用 Mac 桌面版");
  return JSON.parse(stdout.toString());
}
function extract(root, e, terms, deep, index) {
  const file = check(root, e);
  const fd = openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  let bytes;
  try {
    if (stamp(fstatSync(fd)) !== e.stamp) throw Error("文件已变化");
    bytes = readFileSync(fd);
    if (stamp(fstatSync(fd)) !== e.stamp) throw Error("读取时文件发生变化");
  } finally {
    closeSync(fd);
  }
  const pdf = /\.pdf$/i.test(file);
  const { pages, partial, count } = pdf
    ? decodePDF(bytes)
    : { pages: [new TextDecoder("utf-8", { fatal: true }).decode(bytes)] };
  const parts = deep ? splitText(pages, pdf) : [];
  if (index !== undefined) {
    if (!parts[index]) throw Error("材料分段变化，请重新选择");
    return { part: parts[index] };
  }
  const candidates = [];
  let empty = 0;
  pages.forEach((page, i) => {
    if (!page.trim()) empty++;
    page.split(/\r?\n/).forEach((line, j) => {
      const text = line.trim();
      if (!text) return;
      const lower = text.toLowerCase();
      const matches = terms.filter((t) => lower.includes(t));
      const start = matches.length ? Math.max(0, lower.indexOf(matches[0]) - 70) : 0;
      const snippet =
        (start ? "…" : "") +
        text.slice(start, start + 280) +
        (text.length > start + 280 ? "…" : "");
      candidates.push({
        score: matches.length,
        loc: pdf ? "第 " + (i + 1) + " 页" : "第 " + (j + 1) + " 行",
        snippet,
      });
    });
  });
  if (!candidates.length)
    throw Error(pdf ? "未提取到文字，可能是扫描件，需要先识别文字" : "文件没有可用文字");
  const hits = candidates.sort((a, b) => b.score - a.score).slice(0, 4);
  const note = [
    pdf ? "共 " + count + " 页" : "",
    partial ? "仅读取前段" : "",
    empty ? empty + " 页没有可提取文字" : "",
    hits[0].score ? "按关键词选取" : "未命中关键词，展示开头",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    name: e.name,
    note,
    hits,
    ...(deep ? { count: parts.length, incomplete: !!(partial || empty) } : {}),
  };
}
export function collect({ root, entries, query, deep, index }) {
  const terms = [
    ...new Set(
      query
        .toLowerCase()
        .split(/[\s，。；、,;！？]+/)
        .filter((x) => x.length >= 2),
    ),
  ].slice(0, 40);
  return entries.map((e) => {
    try {
      return extract(root, e, terms, deep, index);
    } catch (error) {
      return {
        name: e.name,
        error: error.code ? "文件不可读或编码不支持，请检查原件后重选" : error.message,
      };
    }
  });
}

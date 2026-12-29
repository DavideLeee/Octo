import { records } from "./research.mjs";
import { collect } from "./sources.mjs";
// A one-shot worker has no chat history, credentials, or project store.
import { workerData as job, parentPort } from "node:worker_threads";
async function run() {
  if (job.kind === "sources") return { files: collect(job) };
  if (job.kind === "papers") {
    const u = new URL("https://api.crossref.org/works");
    u.searchParams.set("query.bibliographic", job.query);
    u.searchParams.set("rows", "6");
    u.searchParams.set("select", "title,DOI,published,author,container-title,abstract");
    const r = await fetch(u, { signal: AbortSignal.timeout(16000), redirect: "error" });
    if (!r.ok) throw Error("Crossref 返回 " + r.status);
    const list = records((await r.json()).message.items);
    if (!list.length) throw Error("没有找到包含 DOI 的记录");
    return {
      text:
        "Crossref 检索词 · " +
        job.query +
        "\n仅取得公开题录及可用摘要，未阅读论文全文。\n\n" +
        list.join("\n\n"),
    };
  }
  const terms = job.terms
    .split(/[，,。；\s、]+/)
    .filter(Boolean)
    .slice(0, 12);
  const lines = job.text.split(/\r?\n/).map((line, i) => ({ line: line.slice(0, 360), i: i + 1 }));
  const hits = lines.filter(({ line }) => terms.some((t) => line.includes(t))).slice(0, 12);
  return { hits };
}
run()
  .then((data) => parentPort.postMessage(data))
  .catch((e) => parentPort.postMessage({ error: e.message }));

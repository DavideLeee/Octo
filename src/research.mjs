// Keep the source location alongside each fragment. Never trust model-supplied page numbers.
export function splitText(pages, pdf) {
  const sections = [];
  let part = [],
    size = 0;
  for (const [i, page] of pages.entries()) {
    for (const [j, line] of page.split(/\r?\n/).entries()) {
      let text = line.trim();
      while (text) {
        let n = Math.min(text.length, 6000);
        if (/[\uD800-\uDBFF]/.test(text[n - 1])) n--;
        if (!n) n = 1;
        if (size + n > 7600 || part.length >= 180) {
          sections.push(part);
          part = [];
          size = 0;
        }
        part.push({
          loc: pdf ? "第 " + (i + 1) + " 页" : "第 " + (j + 1) + " 行",
          text: text.slice(0, n),
        });
        size += n;
        text = text.slice(n);
      }
    }
  }
  if (part.length) sections.push(part);
  return sections;
}

export function checkNote(reply, part, name) {
  let obj;
  try {
    obj = JSON.parse(reply.slice(reply.indexOf("{"), reply.lastIndexOf("}") + 1));
  } catch {}
  const note = typeof obj?.note === "string" ? obj.note.trim().slice(0, 320) : "";
  const quote = typeof obj?.quote === "string" ? obj.quote.trim() : "";
  const hit = quote.length >= 6 && quote.length <= 180 && part.find((x) => x.text.includes(quote));
  if (!hit || !note)
    return { warning: true, result: "缺少能与原文逐字匹配的引文，本段未作为证据。" };
  return {
    result: name + " · " + hit.loc + "\n原文「" + quote + "」\n阅读笔记（待核实） · " + note,
  };
}
export function records(items) {
  const seen = new Set(),
    list = [];
  const plain = (v) =>
    String(v ?? "")
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  for (const i of items) {
    const doi = plain(i.DOI),
      title = plain(i.title?.[0]).slice(0, 220);
    if (!title || !/^10\.\d{4,9}\/\S+$/i.test(doi) || seen.has(doi.toLowerCase())) continue;
    seen.add(doi.toLowerCase());
    const author = (i.author || [])
      .slice(0, 4)
      .map((a) => plain(a.family || a.name))
      .filter(Boolean)
      .join(", ")
      .slice(0, 150);
    const abstract = plain(i.abstract).slice(0, 480);
    list.push(
      [
        title,
        [
          author,
          plain(i["container-title"]?.[0]).slice(0, 120),
          i.published?.["date-parts"]?.[0]?.[0] || "年份待核",
        ]
          .filter(Boolean)
          .join(" · "),
        "https://doi.org/" + doi,
        abstract ? "摘要节选 · " + abstract : "未提供摘要",
      ].join("\n"),
    );
    if (list.length === 6) break;
  }
  return list;
}

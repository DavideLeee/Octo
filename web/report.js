// Original amounts stay in the source file. All calculations use integer cents.
export const sample = "周次,行业,金额\n上周,科技,100\n上周,消费,100\n本周,科技,120\n本周,消费,90";
export function money(raw) {
  const v = String(raw).trim();
  if (!/^-?\d{1,10}(\.\d{1,2})?$/.test(v)) throw Error("金额必须是数字，最多十位整数、两位小数");
  return Math.round(Number(v) * 100);
}
export function rowsFrom(text) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim());
  const split = (l) => l.split(/[,，\t]/).map((v) => v.trim().replace(/^"|"$/g, ""));
  const head = split(lines.shift() || "");
  const cols = ["周次", "行业", "金额"].map((k) => {
    if (head.filter((h) => h === k).length !== 1)
      throw Error("请检查「" + k + "」列，应当恰好有一列");
    return head.indexOf(k);
  });
  if (!lines.length || lines.length > 2000) throw Error("请提供 1 至 2000 行数据");
  const rows = lines.map((line, i) => {
    const cells = split(line),
      [week, sector, value] = cols.map((j) => cells[j]);
    if (cells.length !== head.length || !["上周", "本周"].includes(week) || !sector)
      throw Error("请检查第 " + (i + 2) + " 行的周次、行业和列数");
    return { week, sector, cents: money(value) };
  });
  for (const w of ["上周", "本周"])
    if (!rows.some((r) => r.week === w)) throw Error("缺少" + w + "数据");
  return rows;
}
export const amount = (n) => (n / 100).toLocaleString("zh-CN", { maximumFractionDigits: 2 });
export function metrics(rows) {
  const total = (week, key) =>
    rows.reduce(
      (v, r) => (r.week === week && (key === undefined || r.sector === key) ? v + r.cents : v),
      0,
    );
  const a = total("上周"),
    b = total("本周"),
    diff = b - a;
  const change =
    diff === 0
      ? "持平"
      : (diff > 0 ? "增长" : "下降") +
        (a > 0
          ? " " + Number(Math.abs((diff / a) * 100).toFixed(2)) + "%"
          : " " + amount(Math.abs(diff)) + " 元");
  const summary = "本周合计 " + amount(b) + " 元，上周 " + amount(a) + " 元，环比" + change + "。";
  const groups = [...new Set(rows.map((r) => r.sector))].map((key) => ({
    key,
    a: total("上周", key),
    b: total("本周", key),
  }));
  return { a, b, diff, change, summary, groups };
}
export function conflict(note, diff) {
  return (
    (diff <= 0 && /上升|增长|上涨|增加|上扬/.test(note)) ||
    (diff >= 0 && /下降|下跌|减少|回落/.test(note)) ||
    (diff !== 0 && /持平/.test(note))
  );
}

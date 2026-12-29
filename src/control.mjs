import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
export const apps = {
  TextEdit: "com.apple.TextEdit",
  Calculator: "com.apple.calculator",
  Numbers: "com.apple.iWork.Numbers",
  Pages: "com.apple.iWork.Pages",
  Keynote: "com.apple.iWork.Keynote",
  Preview: "com.apple.Preview",
  Safari: "com.apple.Safari",
  Finder: "com.apple.finder",
  Notes: "com.apple.Notes",
  Chrome: "com.google.Chrome",
  Excel: "com.microsoft.Excel",
  Word: "com.microsoft.Word",
};
export function control(request, signal) {
  return new Promise((resolve, reject) => {
    const bin = fileURLToPath(new URL("../../Helpers/Control", import.meta.url));
    const proc = execFile(
      bin,
      [],
      { timeout: 20000, signal, env: { HOME: process.env.HOME }, maxBuffer: 1024 * 1024 },
      (err, out) => {
        if (err) return reject(Error("电脑操作未确认，请检查桌面版、权限和目标应用状态"));
        try {
          const data = JSON.parse(out);
          if (data.error) reject(Error(data.error));
          else resolve(data);
        } catch {
          reject(Error("没有取得应用状态"));
        }
      },
    );
    proc.stdin.on("error", () => {});
    proc.stdin.end(JSON.stringify(request));
  });
}
export function operation(app, raw, state) {
  let a;
  try {
    a = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {}
  if (!Object.hasOwn(apps, app) || !["open", "inspect", "press", "fill"].includes(a?.op))
    throw Error("未识别电脑操作，请重试");
  const req = { bundle: apps[app], op: a.op };
  let label = app + " · " + (a.op === "open" ? "打开应用" : "查看当前窗口并将控件文字交给模型");
  if (["press", "fill"].includes(a.op)) {
    const node = state?.nodes.find((n) => n.id === a.id);
    if (!node || !(a.op === "press" ? node.press : node.edit))
      throw Error("目标控件不可用，请重新查看窗口");
    Object.assign(req, { expected: node, pid: state.pid, window: state.window });
    label =
      app +
      " · " +
      state.window +
      " · " +
      (a.op === "press" ? "点击" : "替换输入框全文") +
      " #" +
      node.id +
      " " +
      (node.label || node.role) +
      " " +
      node.value;
    if (a.op === "fill") {
      if (typeof a.text !== "string" || !a.text.trim() || a.text.length > 4000)
        throw Error("输入文字无效");
      req.text = a.text;
      label += "\n将写入：" + a.text;
    }
  }
  return { kind: "perform", title: label, req, pending: true };
}

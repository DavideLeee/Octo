import { readFileSync as read, writeFileSync } from "node:fs";
const html = (f) => read("web/" + f, "utf8");
const app =
  html("report.js").replaceAll("export ", "") + "\n" + html("workflow-view.js").replaceAll("export ", "") + "\n" + html("deliverable-view.js").replaceAll("export ", "") + "\n" + html("dispatch-view.js").replaceAll("export ", "") + "\n" + html("app.js").replace(/^import .*$/gm, "");
const page = html("index.html")
  .replace(
    '<link rel="stylesheet" href="/style.css">',
    () => "<style>" + html("style.css") + "</style>",
  )
  .replace(
    '<script type="module" src="/app.js"></script>',
    () => '<script type="module">' + app + "</script>",
  );
writeFileSync("Octo.app/Contents/Resources/web/desktop.html", page);

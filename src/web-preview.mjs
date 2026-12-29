import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

export const DEFAULT_VIEWPORTS = Object.freeze([
  Object.freeze({ name: "desktop", width: 1440, height: 900, mobile: false }),
  Object.freeze({ name: "mobile", width: 390, height: 844, mobile: true }),
]);

export function findBrowserBinary(platform = process.platform, env = process.env) {
  const candidates =
    platform === "win32"
      ? [
          env.ProgramFiles && join(env.ProgramFiles, "Microsoft", "Edge", "Application", "msedge.exe"),
          env["ProgramFiles(x86)"] && join(env["ProgramFiles(x86)"], "Microsoft", "Edge", "Application", "msedge.exe"),
          env.ProgramFiles && join(env.ProgramFiles, "Google", "Chrome", "Application", "chrome.exe"),
          env["ProgramFiles(x86)"] && join(env["ProgramFiles(x86)"], "Google", "Chrome", "Application", "chrome.exe"),
          env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Microsoft", "Edge", "Application", "msedge.exe"),
          env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe"),
        ]
      : platform === "darwin"
        ? [
            "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
            "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
            "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
            "/Applications/Chromium.app/Contents/MacOS/Chromium",
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
            "/usr/bin/microsoft-edge",
          ];
  for (const file of candidates) {
    if (!file) continue;
    try {
      if (platform !== "win32") accessSync(file, constants.X_OK);
      else accessSync(file, constants.R_OK);
      if (statSync(file).isFile()) return file;
    } catch {}
  }
  return null;
}

function insideBase(base, candidate) {
  return candidate === base || candidate.startsWith(base + sep);
}

export function findHtmlEntry(dir, requestedEntry = "") {
  if (!dir || typeof dir !== "string") return null;
  let base;
  try {
    base = realpathSync(dir);
    if (!statSync(base).isDirectory()) return null;
  } catch {
    return null;
  }
  if (requestedEntry) {
    if (typeof requestedEntry !== "string" || requestedEntry.includes("\0")) return null;
    const trimmed = requestedEntry.replace(/^\/+/, "").trim();
    if (!trimmed) return null;
    try {
      const target = realpathSync(resolve(base, trimmed));
      if (!insideBase(base, target) || !statSync(target).isFile()) return null;
      if (!/\.html?$/i.test(target)) return null;
      return relative(base, target).split(sep).join("/");
    } catch {
      return null;
    }
  }
  const preferred = ["index.html", "index.htm"];
  for (const name of preferred) {
    try {
      const target = realpathSync(join(base, name));
      if (insideBase(base, target) && statSync(target).isFile()) return name;
    } catch {}
  }
  try {
    const topHtml = readdirSync(base, { withFileTypes: true })
      .filter((d) => d.isFile() && !d.name.startsWith(".") && /\.html?$/i.test(d.name))
      .map((d) => d.name)
      .sort()[0];
    if (topHtml) {
      const target = realpathSync(join(base, topHtml));
      if (insideBase(base, target) && statSync(target).isFile()) return topHtml;
    }
  } catch {}
  for (const sub of ["dist/index.html", "public/index.html", "build/index.html"]) {
    try {
      const target = realpathSync(join(base, sub));
      if (insideBase(base, target) && statSync(target).isFile()) {
        return relative(base, target).split(sep).join("/");
      }
    } catch {}
  }
  return null;
}

function startStaticServer(rootDir) {
  const base = realpathSync(rootDir);
  const server = createServer((req, res) => {
    try {
      const urlObj = new URL(req.url || "/", "http://127.0.0.1");
      const reqPath = decodeURIComponent(urlObj.pathname).replace(/^\/+/, "") || "index.html";
      if (reqPath.includes("\0")) {
        res.writeHead(400).end("Bad request");
        return;
      }
      let target;
      try {
        target = realpathSync(resolve(base, reqPath));
      } catch {
        if (reqPath === "favicon.ico") {
          res.writeHead(204).end();
          return;
        }
        res.writeHead(404).end("Not found");
        return;
      }
      if (!insideBase(base, target)) {
        res.writeHead(403).end("Forbidden");
        return;
      }
      let st = statSync(target);
      if (st.isDirectory()) {
        const idx = join(target, "index.html");
        if (!existsSync(idx)) {
          res.writeHead(404).end("Not found");
          return;
        }
        target = realpathSync(idx);
        if (!insideBase(base, target)) {
          res.writeHead(403).end("Forbidden");
          return;
        }
        st = statSync(target);
      }
      if (!st.isFile()) {
        res.writeHead(404).end("Not found");
        return;
      }
      const ext = extname(target).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(readFileSync(target));
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end("Server error");
    }
  });
  return new Promise((resolvePromise, rejectPromise) => {
    server.once("error", rejectPromise);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolvePromise({ server, origin: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function sanitizeHash(hash) {
  if (!hash || typeof hash !== "string") return "";
  const trimmed = hash.trim();
  if (!trimmed) return "";
  const withHash = trimmed.startsWith("#") ? trimmed : "#" + trimmed;
  return /^#[a-zA-Z0-9_./~:@!$&'()*+,;=%-]{0,120}$/.test(withHash) ? withHash : "";
}

function killBrowser(child) {
  if (!child?.pid) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      }).on("error", () => {});
    } catch {}
    return;
  }
  try {
    child.kill("SIGKILL");
  } catch {}
}

export async function captureWebPreview({
  dir,
  entry = "",
  hash = "",
  outputDir,
  viewports = DEFAULT_VIEWPORTS,
  timeoutMs = 25000,
  browserPath,
} = {}) {
  const htmlEntry = findHtmlEntry(dir, entry);
  if (!htmlEntry) return { ok: false, skipped: true, reason: "no_html" };
  const browser = browserPath || findBrowserBinary();
  if (!browser) return { ok: false, error: "未检测到本机 Chrome/Edge 浏览器" };
  const safeHash = sanitizeHash(hash);
  const outDir = outputDir || join(realpathSync(dir), ".octo-preview");
  mkdirSync(outDir, { recursive: true, mode: 0o700 });
  const profileDir = mkdtempSync(join(tmpdir(), "octo-preview-chrome-"));
  let server, chrome, ws;
  const deadline = Date.now() + Math.max(5000, Number(timeoutMs) || 25000);
  const timeLeft = () => Math.max(500, deadline - Date.now());
  try {
    const started = await startStaticServer(dir);
    server = started.server;
    const encodedEntry = htmlEntry
      .split("/")
      .map((s) => encodeURIComponent(s))
      .join("/");
    const url = `${started.origin}/${encodedEntry}${safeHash}`;

    chrome = spawn(
      browser,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--disable-extensions",
        "--disable-background-networking",
        "--mute-audio",
        "--hide-scrollbars",
        "--remote-debugging-port=0",
        `--user-data-dir=${profileDir}`,
        "about:blank",
      ],
      { stdio: ["ignore", "ignore", "pipe"], windowsHide: true },
    );
    let stderr = "";
    chrome.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk.toString()).slice(-12000);
    });
    let exited = false;
    chrome.once("exit", () => {
      exited = true;
    });

    let wsUrl = "";
    while (Date.now() < deadline && !exited) {
      const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        const base = match[1].replace(/^ws:\/\//, "http://").replace(/\/devtools\/browser\/.*$/, "");
        try {
          const targets = await (await fetch(`${base}/json/list`, { signal: AbortSignal.timeout(2000) })).json();
          const page = targets.find((t) => t.type === "page");
          if (page?.webSocketDebuggerUrl) {
            wsUrl = page.webSocketDebuggerUrl;
            break;
          }
        } catch {}
      }
      await delay(100);
    }
    if (!wsUrl) throw Error(exited ? `浏览器提前退出（${chrome.signalCode||chrome.exitCode||"启动失败"}）${stderr.slice(-300)}` : "浏览器调试端口启动超时");

    ws = new WebSocket(wsUrl);
    await new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => rejectPromise(Error("CDP 连接超时")), Math.min(5000, timeLeft()));
      ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolvePromise();
      }, { once: true });
      ws.addEventListener("error", (ev) => {
        clearTimeout(timer);
        rejectPromise(Error(ev?.message || "CDP 连接失败"));
      }, { once: true });
    });

    let seq = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener("message", (ev) => {
      let msg;
      try {
        msg = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        const { res, rej, timer } = pending.get(msg.id);
        pending.delete(msg.id);
        clearTimeout(timer);
        if (msg.error) rej(Error(msg.error.message || "CDP error"));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) fn(msg.params || {});
      }
    });
    const on = (method, fn) => {
      if (!listeners.has(method)) listeners.set(method, []);
      listeners.get(method).push(fn);
      return () => {
        const arr = listeners.get(method);
        if (arr) listeners.set(method, arr.filter((x) => x !== fn));
      };
    };
    const cdp = (method, params = {}) =>
      new Promise((resolvePromise, rejectPromise) => {
        const id = ++seq;
        const timer = setTimeout(() => {
          pending.delete(id);
          rejectPromise(Error(`CDP 命令超时：${method}`));
        }, Math.min(10000, timeLeft()));
        pending.set(id, { res: resolvePromise, rej: rejectPromise, timer });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await cdp("Page.enable");
    await cdp("Runtime.enable");
    await cdp("Network.enable");

    const screenshots = [];
    const diagnostics = {};

    for (const vp of viewports) {
      const consoleErrors = [];
      const consoleWarnings = [];
      const networkErrors = [];
      const offs = [
        on("Runtime.exceptionThrown", (params) => {
          const text = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || "Uncaught exception";
          if (consoleErrors.length < 20) consoleErrors.push(String(text).slice(0, 300));
        }),
        on("Runtime.consoleAPICalled", (params) => {
          const msg = (params.args || []).map((a) => a.value ?? a.description ?? a.type ?? "").join(" ").slice(0, 300);
          if (params.type === "error" && consoleErrors.length < 20) consoleErrors.push(msg);
          if (params.type === "warning" && consoleWarnings.length < 20) consoleWarnings.push(msg);
        }),
        on("Network.loadingFailed", (params) => {
          if (params.canceled) return;
          if (networkErrors.length < 20) networkErrors.push(`${params.type || "resource"}: ${params.errorText || "failed"}`.slice(0, 240));
        }),
        on("Network.responseReceived", (params) => {
          const status = params.response?.status || 0;
          if (status >= 400 && networkErrors.length < 20) {
            networkErrors.push(`${status} ${String(params.response?.url || "").slice(0, 180)}`);
          }
        }),
      ];

      let loaded = false;
      const offLoad = on("Page.loadEventFired", () => {
        loaded = true;
      });

      await cdp("Emulation.setDeviceMetricsOverride", {
        width: vp.width,
        height: vp.height,
        deviceScaleFactor: 1,
        mobile: !!vp.mobile,
      });

      await cdp("Page.navigate", { url });
      const waitEnd = Date.now() + Math.min(8000, timeLeft());
      while (!loaded && Date.now() < waitEnd) await delay(80);
      await delay(350);
      offLoad();

      const evalRes = await cdp("Runtime.evaluate", {
        returnByValue: true,
        expression: `(() => {
          const doc = document.documentElement;
          const body = document.body;
          const scrollWidth = Math.max(doc.scrollWidth || 0, body?.scrollWidth || 0);
          const scrollHeight = Math.max(doc.scrollHeight || 0, body?.scrollHeight || 0, window.innerHeight || 0);
          const brokenImages = [...document.images]
            .filter(i => i.complete && i.naturalWidth === 0)
            .slice(0, 20)
            .map(i => i.getAttribute("src") || "(empty)");
          return {
            title: String(document.title || "").slice(0, 160),
            viewportWidth: ${Number(vp.width)},
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
            scrollWidth,
            scrollHeight,
            horizontalOverflow: scrollWidth > ${Number(vp.width)} + 1,
            bodyTextLength: (body?.innerText || "").trim().length,
            brokenImages,
            sectionCount: document.querySelectorAll("section, main, article").length,
          };
        })()`,
      });
      const metrics = evalRes?.result?.value || {};
      const topPath = join(outDir, `${vp.name}-top.png`);
      const topShot = await cdp("Page.captureScreenshot", { format: "png" });
      writeFileSync(topPath, Buffer.from(topShot.data, "base64"));
      screenshots.push({
        name: `${vp.name}-top`,
        viewport: vp.name,
        width: vp.width,
        height: vp.height,
        fullPage: false,
        path: topPath,
      });

      const fullHeight = Math.min(Math.max(vp.height, Number(metrics.scrollHeight) || vp.height), 6000);
      const fullPath = join(outDir, `${vp.name}-full.png`);
      const fullShot = await cdp("Page.captureScreenshot", {
        format: "png",
        captureBeyondViewport: true,
        clip: { x: 0, y: 0, width: vp.width, height: fullHeight, scale: 1 },
      });
      writeFileSync(fullPath, Buffer.from(fullShot.data, "base64"));
      screenshots.push({
        name: `${vp.name}-full`,
        viewport: vp.name,
        width: vp.width,
        height: fullHeight,
        fullPage: true,
        path: fullPath,
      });

      diagnostics[vp.name] = {
        ...metrics,
        consoleErrors,
        consoleWarnings,
        networkErrors,
      };
      for (const off of offs) off();
    }

    const report = {
      ok: true,
      browser,
      entry: htmlEntry,
      hash: safeHash,
      outputDir: outDir,
      time: Date.now(),
      screenshots,
      viewports: diagnostics,
    };
    writeFileSync(join(outDir, "preview-report.json"), JSON.stringify(report, null, 2), { mode: 0o600 });
    return report;
  } catch (error) {
    return {
      ok: false,
      entry: htmlEntry,
      hash: safeHash,
      error: String(error?.message || error).slice(0, 400),
    };
  } finally {
    try { ws?.close(); } catch {}
    killBrowser(chrome);
    try { server?.close(); } catch {}
    try { rmSync(profileDir, { recursive: true, force: true }); } catch {}
  }
}

export function previewImagePaths(preview, max = 3) {
  if (!preview?.ok || !Array.isArray(preview.screenshots)) return [];
  const order = ["desktop-top", "mobile-top", "desktop-full", "mobile-full"];
  const byName = new Map(preview.screenshots.map((s) => [s.name, s.path]));
  const picked = [];
  for (const name of order) {
    const p = byName.get(name);
    if (p && existsSync(p)) picked.push(p);
    if (picked.length >= max) break;
  }
  return picked;
}

export function compactPreview(preview) {
  if (!preview) return null;
  if (!preview.ok) {
    return preview.skipped ? null : { ok: false, entry: preview.entry || "", error: preview.error || "渲染失败" };
  }
  return {
    ok: true,
    entry: preview.entry,
    hash: preview.hash || "",
    outputDir: preview.outputDir,
    time: preview.time,
    screenshots: (preview.screenshots || []).map((s) => ({ name: s.name, viewport: s.viewport, width: s.width, height: s.height, fullPage: !!s.fullPage, path: s.path })),
    viewports: preview.viewports || {},
  };
}

export function pickHtmlDir(files, fallbackDir = "") {
  if (Array.isArray(files)) {
    const html = files.find((f) => typeof f === "string" && /\.html?$/i.test(f) && existsSync(f));
    if (html) return dirname(html);
  }
  return fallbackDir || "";
}

import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { serve } from "../src/server.mjs";

// Windows ships Octo as a browser-hosted app (Edge/Chrome --app) talking to a
// local HTTP backend. Nothing else covered that path, so a broken Windows build
// could pass every test. These exercise the real server end to end.
const dirs = [];
function fresh() {
  const d = mkdtempSync(join(tmpdir(), "octo-serve-"));
  dirs.push(d);
  return d;
}

test("v0.9.57: browser-hosted backend serves the app shell, favicon and API", async (t) => {
  const { server, url } = await serve(fresh());
  t.after(() => server.close());
  const base = url.split("/#")[0];
  const token = url.split("/#")[1];
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/, "origin must have no trailing slash");

  // Every asset the page loads must be reachable, otherwise the app hangs on a spinner.
  for (const [path, type] of [
    ["/", "text/html"],
    ["/style.css", "text/css"],
    ["/app.js", "text/javascript"],
    ["/boot-guard.js", "text/javascript"],
    ["/report.js", "text/javascript"],
    ["/workflow-view.js", "text/javascript"],
    ["/deliverable-view.js", "text/javascript"],
    ["/dispatch-view.js", "text/javascript"],
    ["/octo.svg", "image/svg+xml"],
    ["/favicon.ico", "image/svg+xml"],
  ]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200, `${path} must load, got ${res.status}`);
    assert.ok((res.headers.get("content-type") || "").startsWith(type), `${path} content-type`);
  }

  // The shell must reference the octopus icon, not fall back to the browser globe.
  const html = await (await fetch(base + "/")).text();
  assert.match(html, /<link rel="icon"[^>]+href="\/octo\.svg"/);
  // And it must load the external splash safety net so a broken bundle cannot spin forever.
  assert.match(html, /<script src="\/boot-guard\.js"><\/script>/);
  // Inline scripts are forbidden by CSP, so the guard must not be inlined.
  assert.doesNotMatch(html, /<script>(?!\s*<\/script>)/);

  // API works with the launch token.
  const call = (body, headers = {}) =>
    fetch(base + "/api", {
      method: "POST",
      headers: { "X-Octo": token, "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
  const ok = await call({ action: "runtimePreferences" });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).preferences.maxProjects, 3);

  // Security: wrong token, missing token and cross-origin must all be refused.
  assert.equal((await call({ action: "get" }, { "X-Octo": "bad" })).status, 403);
  assert.equal((await fetch(base + "/api", { method: "POST", body: "{}" })).status, 403);
  assert.equal((await call({ action: "get" }, { origin: "http://evil.example" })).status, 403);
  // Host header must be validated too (fetch() forbids overriding it, so use raw http).
  const port = Number(base.split(":").pop());
  const raw = (host, path) =>
    new Promise((resolve) => {
      const req = http.request({ host: "127.0.0.1", port, path, headers: { host } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.end();
    });
  assert.equal(await raw("evil.example", "/"), 403, "foreign Host must be refused");
  assert.equal(await raw(`127.0.0.1:${port}`, "/"), 200, "loopback Host must work");
});

test("v0.9.57: browser-hosted backend rejects unknown paths instead of serving the shell", async (t) => {
  const { server, url } = await serve(fresh());
  t.after(() => server.close());
  const base = url.split("/#")[0];
  for (const path of ["/api", "/../package.json", "/octo.svg.bak", "/index.html"]) {
    const res = await fetch(base + path);
    assert.equal(res.status, 403, `${path} must not be served`);
  }
});

process.on("exit", () => {
  for (const d of dirs) { try { rmSync(d, { recursive: true, force: true }); } catch {} }
});

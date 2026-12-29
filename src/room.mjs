import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";
import { readFileSync } from "node:fs";

export function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter(
      (x) =>
        x.family === "IPv4" &&
        !x.internal &&
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address),
    )
    .map((x) => x.address);
}
export function roomHandler(token, origin, read, post) {
  const page = readFileSync(new URL("../web/room.html", import.meta.url));
  let bucket = 0,
    last = 0;
  return async (req, res) => {
    const reply = (code, data) => {
      res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(data));
    };
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    if (
      "http://" + req.headers.host !== origin() ||
      (req.headers.origin && req.headers.origin !== origin())
    )
      return reply(403, {});
    if (req.url === "/" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(page);
      return;
    }
    if (req.headers["x-room"] !== token || req.url !== "/room") return reply(403, {});
    try {
      if (req.method === "POST") {
        let raw = "";
        req.setEncoding("utf8");
        for await (const c of req) {
          raw += c;
          if (raw.length > 4096) return reply(413, {});
        }
        if (Date.now() - last > 60000) {
          last = Date.now();
          bucket = 0;
        }
        if (++bucket > 60) return reply(429, {});
        const { name, text, direct } = JSON.parse(raw);
        if (
          typeof name !== "string" ||
          !name.trim() ||
          name.length > 24 ||
          typeof text !== "string" ||
          !text.trim() ||
          text.length > 1000
        )
          return reply(400, {});
        post(name.trim().replace(/[\r\n]/g, ""), text.trim(), direct === true);
      } else if (req.method !== "GET") return reply(405, {});
      const view = read();
      reply(
        200,
        req.method === "GET" && req.headers["x-version"] === String(view.rev) ? null : view,
      );
    } catch {
      reply(400, {});
    }
  };
}
export function openRoom(address, read, post, change) {
  if (!lanAddresses().includes(address)) throw Error("请选择本机的局域网地址");
  const token = randomBytes(32).toString("base64url");
  const room = { status: "正在开启" };
  let base = "";
  const server = createServer(
    { requestTimeout: 10000 },
    roomHandler(token, () => base, read, post),
  );
  server.maxConnections = 50;
  server.on("error", () => {
    room.status = "无法开启，请检查本地网络权限";
    delete room.url;
    change();
  });
  server.listen(0, address, () => {
    base = "http://" + address + ":" + server.address().port;
    room.url = base + "/#" + token;
    room.status = "分享中";
    change();
  });
  room.stop = () => {
    server.close();
    server.closeAllConnections();
  };
  return room;
}

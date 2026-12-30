import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

const STORE_FILE = ".mcp-servers.json";

function storePath(dir) {
  return join(dir, STORE_FILE);
}

function readStore(dir) {
  try {
    const raw = JSON.parse(readFileSync(storePath(dir), "utf8"));
    return {
      disabled: Array.isArray(raw?.disabled) ? raw.disabled : [],
      custom: Array.isArray(raw?.custom) ? raw.custom : [],
    };
  } catch {
    return { disabled: [], custom: [] };
  }
}

function writeStore(dir, data) {
  const p = storePath(dir);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p + ".tmp", JSON.stringify(data, null, 2), { mode: 0o600 });
  renameSync(p + ".tmp", p);
}

function redactServer(raw, source, name, disabledSet) {
  const cmd = typeof raw?.command === "string" ? raw.command : "";
  const url = typeof raw?.url === "string" ? raw.url : "";
  const args = Array.isArray(raw?.args) ? raw.args.slice(0, 8).map((a) => String(a).slice(0, 120)) : [];
  const envKeys = raw?.env && typeof raw.env === "object" ? Object.keys(raw.env).slice(0, 12) : [];
  const id = `${source}:${name}`;
  return {
    id,
    name: String(name).slice(0, 60),
    source,
    transport: url ? "http" : "stdio",
    target: url ? url.replace(/[?#].*$/, "") : [cmd, ...args.slice(0, 2)].filter(Boolean).join(" "),
    envKeys,
    enabled: !disabledSet.has(id),
    custom: source === "octo",
  };
}

function parseTomlMcpNames(toml) {
  const out = [];
  const re = /^\s*\[mcp_servers\.([^\].\s"]+|"[^"]+")\]\s*$/gm;
  let m;
  while ((m = re.exec(toml)) !== null) {
    const name = m[1].replace(/^"|"$/g, "");
    const slice = toml.slice(m.index + m[0].length, m.index + m[0].length + 400);
    const cmdMatch = slice.match(/^\s*command\s*=\s*"([^"]+)"/m);
    const urlMatch = slice.match(/^\s*url\s*=\s*"([^"]+)"/m);
    out.push({ name, command: cmdMatch?.[1] || "", url: urlMatch?.[1] || "" });
  }
  return out;
}

/**
 * Discover read-only MCP tool entries already configured in Claude, Cursor, or Codex.
 * Strictly redacts secret env values — only exposes env key names.
 */
export function listMcpServers(dir, home = homedir()) {
  const store = readStore(dir);
  const disabled = new Set(store.disabled);
  const items = [];

  // Custom Octo entries
  for (const c of store.custom) {
    items.push(redactServer(c, "octo", c.name, disabled));
  }

  // Claude Code (~/.claude.json)
  try {
    const fp = join(home, ".claude.json");
    if (existsSync(fp)) {
      const data = JSON.parse(readFileSync(fp, "utf8"));
      if (data?.mcpServers && typeof data.mcpServers === "object") {
        for (const [name, cfg] of Object.entries(data.mcpServers)) {
          items.push(redactServer(cfg, "claude", name, disabled));
        }
      }
    }
  } catch {}

  // Cursor (~/.cursor/mcp.json)
  try {
    const fp = join(home, ".cursor", "mcp.json");
    if (existsSync(fp)) {
      const data = JSON.parse(readFileSync(fp, "utf8"));
      if (data?.mcpServers && typeof data.mcpServers === "object") {
        for (const [name, cfg] of Object.entries(data.mcpServers)) {
          items.push(redactServer(cfg, "cursor", name, disabled));
        }
      }
    }
  } catch {}

  // Codex (~/.codex/config.toml)
  try {
    const fp = join(home, ".codex", "config.toml");
    if (existsSync(fp)) {
      const text = readFileSync(fp, "utf8");
      for (const s of parseTomlMcpNames(text)) {
        items.push(redactServer(s, "codex", s.name, disabled));
      }
    }
  } catch {}

  return items;
}

export function toggleMcpServer(dir, id, enabled) {
  const store = readStore(dir);
  const set = new Set(store.disabled);
  if (enabled) set.delete(id);
  else set.add(id);
  store.disabled = [...set];
  writeStore(dir, store);
  return { ok: true, servers: listMcpServers(dir) };
}

export function saveMcpServer(dir, input = {}) {
  const name = String(input.name || "").trim().replace(/[^\w-]/g, "-").slice(0, 48);
  if (!name) throw Error("请填写工具名称（仅限字母、数字或短横线）");
  const url = String(input.url || "").trim();
  const command = String(input.command || "").trim();
  if (!url && !command) throw Error("请填写服务地址（HTTPS URL）或本地启动命令");
  if (url) {
    const parsed = new URL(url);
    const isLocal = parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname);
    if (parsed.protocol !== "https:" && !isLocal) throw Error("远程 MCP 地址必须使用 HTTPS");
  }
  const args = typeof input.args === "string"
    ? input.args.split(/\s+/).filter(Boolean).slice(0, 12)
    : Array.isArray(input.args)
      ? input.args.map(String).slice(0, 12)
      : [];
  const store = readStore(dir);
  const existingIdx = store.custom.findIndex((x) => x.name === name);
  const entry = {
    id: existingIdx >= 0 ? store.custom[existingIdx].id : randomUUID().slice(0, 8),
    name,
    url: url || undefined,
    command: !url ? command : undefined,
    args: !url ? args : undefined,
  };
  if (existingIdx >= 0) store.custom[existingIdx] = entry;
  else store.custom.push(entry);
  writeStore(dir, store);
  return { ok: true, servers: listMcpServers(dir) };
}

export function deleteMcpServer(dir, id) {
  const name = String(id || "").replace(/^octo:/, "");
  const store = readStore(dir);
  store.custom = store.custom.filter((x) => x.name !== name && x.id !== name);
  store.disabled = store.disabled.filter((x) => x !== `octo:${name}`);
  writeStore(dir, store);
  return { ok: true, servers: listMcpServers(dir) };
}

export function enabledMcpSummary(dir) {
  return listMcpServers(dir)
    .filter((s) => s.enabled)
    .map((s) => ({ name: s.name, transport: s.transport, source: s.source }));
}

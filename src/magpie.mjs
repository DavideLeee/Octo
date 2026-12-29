import { readFileSync } from "node:fs";
import { join } from "node:path";
import { configure } from "./model.mjs";

export function readGateway(dir) {
  try {
    const data = JSON.parse(readFileSync(join(dir, "..", "magpie.json"), "utf8"));
    const url = new URL(data.base);
    if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) || !data.key?.trim())
      return null;
    return { ...configure(data), source: "magpie" };
  } catch {
    return null;
  }
}

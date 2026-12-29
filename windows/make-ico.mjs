// Generate a multi-size 32-bit RGBA BMP-encoded Windows .ico file for Octo.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

function insideOcto(nx, ny) {
  // Rounded dark badge with clean octopus silhouette inside [0,1]x[0,1]
  const dx = nx - 0.5, dy = ny - 0.44;
  if (dx * dx / 0.085 + dy * dy / 0.085 <= 1 && ny <= 0.54) return true;
  if (nx >= 0.21 && nx <= 0.79 && ny >= 0.42 && ny <= 0.63) return true;
  // Four clean tentacles
  for (const cx of [0.27, 0.42, 0.58, 0.73]) {
    const tx = (nx - cx) / 0.075;
    const ty = (ny - 0.66) / 0.17;
    if (tx * tx + ty * ty <= 1) return true;
  }
  return false;
}

function isEye(nx, ny) {
  for (const cx of [0.40, 0.60]) {
    const ex = (nx - cx) / 0.042;
    const ey = (ny - 0.44) / 0.052;
    if (ex * ex + ey * ey <= 1) return true;
  }
  return false;
}

function renderIcoEntry(size) {
  const headerSize = 40;
  const xorSize = size * size * 4;
  const andStride = Math.ceil(size / 32) * 4;
  const andSize = andStride * size;
  const buf = Buffer.alloc(headerSize + xorSize + andSize);
  buf.writeUInt32LE(40, 0);
  buf.writeInt32LE(size, 4);
  buf.writeInt32LE(size * 2, 8);
  buf.writeUInt16LE(1, 12);
  buf.writeUInt16LE(32, 14);
  buf.writeUInt32LE(0, 16);
  buf.writeUInt32LE(xorSize + andSize, 20);

  const radius = size * 0.22;
  for (let y = 0; y < size; y++) {
    const row = size - 1 - y; // BMP is bottom-up
    for (let x = 0; x < size; x++) {
      const nx = (x + 0.5) / size;
      const ny = (y + 0.5) / size;
      const cx = Math.max(radius, Math.min(size - radius, x + 0.5));
      const cy = Math.max(radius, Math.min(size - radius, y + 0.5));
      const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      let a = dist <= radius ? 255 : 0;
      let r = 0x1f, g = 0x1e, b = 0x1c;
      if (a && insideOcto(nx, ny) && !isEye(nx, ny)) {
        r = 0xf4; g = 0xf0; b = 0xe8;
      }
      const off = headerSize + (row * size + x) * 4;
      buf[off] = b; buf[off + 1] = g; buf[off + 2] = r; buf[off + 3] = a;
    }
  }
  return buf;
}

const sizes = [16, 32, 48];
const entries = sizes.map(renderIcoEntry);
const dirHeader = Buffer.alloc(6 + entries.length * 16);
dirHeader.writeUInt16LE(0, 0);
dirHeader.writeUInt16LE(1, 2);
dirHeader.writeUInt16LE(entries.length, 4);
let offset = dirHeader.length;
for (let i = 0; i < entries.length; i++) {
  const s = sizes[i], p = 6 + i * 16;
  dirHeader[p] = s; dirHeader[p + 1] = s;
  dirHeader.writeUInt16LE(1, p + 4);
  dirHeader.writeUInt16LE(32, p + 6);
  dirHeader.writeUInt32LE(entries[i].length, p + 8);
  dirHeader.writeUInt32LE(offset, p + 12);
  offset += entries[i].length;
}
const out = join(process.cwd(), "windows", "octo.ico");
writeFileSync(out, Buffer.concat([dirHeader, ...entries]));
console.log("Generated", out);

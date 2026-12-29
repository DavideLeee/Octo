import { readFileSync, writeFileSync } from "node:fs";
function chunk(tag, data) {
  const header = Buffer.alloc(8);
  header.write(tag);
  header.writeUInt32BE(8 + data.length, 4);
  return Buffer.concat([header, data]);
}
const tags = ["icp4", "ic11", "icp5", "ic12", "ic07", "ic0D", "ic08", "ic0E", "ic09", "ic10"];
const images = [16, 32, 128, 256, 512].flatMap((n) =>
  ["", "@2x"].map((x) => readFileSync(process.argv[2] + "/icon_" + n + "x" + n + x + ".png")),
);
writeFileSync(
  process.argv[3],
  chunk("icns", Buffer.concat(images.map((image, i) => chunk(tags[i], image)))),
);

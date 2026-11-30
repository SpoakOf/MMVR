import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

const size = 64;
const rowBytes = size * 4;
const pixelBytes = rowBytes * size;
const maskRowBytes = Math.ceil(size / 32) * 4;
const maskBytes = maskRowBytes * size;
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(1, 4);

const entry = Buffer.alloc(16);
entry.writeUInt8(size, 0);
entry.writeUInt8(size, 1);
entry.writeUInt8(0, 2);
entry.writeUInt8(0, 3);
entry.writeUInt16LE(1, 4);
entry.writeUInt16LE(32, 6);
entry.writeUInt32LE(40 + pixelBytes + maskBytes, 8);
entry.writeUInt32LE(22, 12);

const dib = Buffer.alloc(40);
dib.writeUInt32LE(40, 0);
dib.writeInt32LE(size, 4);
dib.writeInt32LE(size * 2, 8);
dib.writeUInt16LE(1, 12);
dib.writeUInt16LE(32, 14);
dib.writeUInt32LE(0, 16);
dib.writeUInt32LE(pixelBytes + maskBytes, 20);

const pixels = Buffer.alloc(pixelBytes);
const mask = Buffer.alloc(maskBytes);
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const inset = x >= 5 && x < 59 && y >= 5 && y < 59;
    const diagonal = (x >= 13 && x <= 22 && y >= 16 && y <= 49) ||
      (x >= 22 && x <= 31 && y >= 16 && y <= 35) ||
      (x >= 31 && x <= 40 && y >= 16 && y <= 49) ||
      (x >= 40 && x <= 50 && y >= 16 && y <= 49);
    const i = ((size - 1 - y) * size + x) * 4;
    if (!inset) continue;
    const color = diagonal ? [248, 244, 255] : [105, 72, 190];
    pixels[i] = color[2];
    pixels[i + 1] = color[1];
    pixels[i + 2] = color[0];
    pixels[i + 3] = 255;
  }
}
const output = Buffer.concat([header, entry, dib, pixels, mask]);
const destination = join("src-tauri", "icons", "icon.ico");
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, output);
console.log("Generated", destination, output.length, "bytes");

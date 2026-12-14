// Generates the PWA icons in public/icons/ (no external deps, hand-rolled PNG encoder).
// Design: rounded-square purple gradient with a yellow "K", matching globals.css.
// Run with: npm run icons
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public", "icons");

const TOP = [59, 29, 110]; // #3b1d6e (--bg3)
const BOTTOM = [15, 12, 36]; // #0f0c24 (--bg1)
const GLYPH = [255, 209, 102]; // #ffd166 (--accent)

// 5x7 bitmap font, just the letters we need.
const FONT = {
  K: [
    "X...X",
    "X..X.",
    "X.X..",
    "XX...",
    "X.X..",
    "X..X.",
    "X...X",
  ],
};

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(size, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function drawIcon(size, glyphScale) {
  const px = Buffer.alloc(size * size * 4);
  const radius = Math.round(size * 0.22);
  const set = (x, y, [r, g, b], a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
    px[i + 3] = a;
  };
  const inside = (x, y) => {
    // rounded-rect mask
    const cx = Math.min(Math.max(x, radius), size - radius);
    const cy = Math.min(Math.max(y, radius), size - radius);
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= radius * radius || (x >= radius && x < size - radius) || (y >= radius && y < size - radius);
  };
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const r = Math.round(TOP[0] + (BOTTOM[0] - TOP[0]) * t);
    const g = Math.round(TOP[1] + (BOTTOM[1] - TOP[1]) * t);
    const b = Math.round(TOP[2] + (BOTTOM[2] - TOP[2]) * t);
    for (let x = 0; x < size; x++) if (inside(x, y)) set(x, y, [r, g, b]);
  }
  // "K" glyph, centered, optionally shrunk for the maskable safe zone
  const rows = FONT.K;
  const cell = Math.max(1, Math.floor((size * glyphScale) / 5));
  const gw = cell * 5;
  const gh = cell * 7;
  const ox = Math.floor((size - gw) / 2);
  const oy = Math.floor((size - gh) / 2);
  for (let gy = 0; gy < 7; gy++) {
    for (let gx = 0; gx < 5; gx++) {
      if (rows[gy][gx] !== "X") continue;
      for (let dy = 0; dy < cell; dy++) {
        for (let dx = 0; dx < cell; dx++) set(ox + gx * cell + dx, oy + gy * cell + dy, GLYPH);
      }
    }
  }
  return encodePNG(size, px);
}

mkdirSync(outDir, { recursive: true });
const jobs = [
  ["icon-192.png", 192, 0.62],
  ["icon-512.png", 512, 0.62],
  ["maskable-192.png", 192, 0.42],
  ["maskable-512.png", 512, 0.42],
];
for (const [name, size, scale] of jobs) {
  writeFileSync(path.join(outDir, name), drawIcon(size, scale));
  console.log(`wrote public/icons/${name} (${size}x${size})`);
}

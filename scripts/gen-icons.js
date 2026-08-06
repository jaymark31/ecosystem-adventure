/* =====================================================================
   gen-icons.js
   Generates the PWA app icons procedurally (no image dependencies) and
   writes them to assets/icons/ as PNG files:

     icon-32.png, icon-192.png, icon-512.png   (purpose: "any")
     icon-maskable-192.png, icon-maskable-512.png (purpose: "maskable")
     apple-touch-icon-180.png                  (iOS home screen)

   The design is a rounded green→blue gradient tile with a white globe,
   green continents and soft clouds — a nod to the game's "save our
   planet" theme. Maskable tiles draw the artwork at 80% so it sits
   inside the platform safe zone.

   Run with:  node scripts/gen-icons.js
   ===================================================================== */

import fs from "fs";
import path from "path";
import zlib from "zlib";
import { fileURLToPath } from "url";

const OUT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "assets", "icons");

/* ---------------------------------------------------------------------
   Minimal PNG encoder (RGBA, 8-bit, filter 0) using Node's built-in zlib.
   --------------------------------------------------------------------- */
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(width, height, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // color type RGBA
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    for (let i = 0; i < stride; i++) {
      raw[y * (stride + 1) + 1 + i] = Math.round(rgba[y * stride + i]);
    }
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

/* ---------------------------------------------------------------------
   Drawing helpers (smooth 1-px edge coverage via distance fields).
   --------------------------------------------------------------------- */
function createCanvas(size) {
  return { size, data: new Float32Array(size * size * 4) };
}

function blend(px, x, y, size, r, g, b, a) {
  if (x < 0 || y < 0 || x >= size || y >= size) return;
  const i = (y * size + x) * 4;
  const srcA = a;
  const dstA = px[i + 3];
  const outA = srcA + dstA * (1 - srcA);
  if (outA <= 0) {
    px[i + 3] = 0;
    return;
  }
  px[i] = (r * srcA + px[i] * dstA * (1 - srcA)) / outA;
  px[i + 1] = (g * srcA + px[i + 1] * dstA * (1 - srcA)) / outA;
  px[i + 2] = (b * srcA + px[i + 2] * dstA * (1 - srcA)) / outA;
  px[i + 3] = outA;
}

function fillCircle(px, size, cx, cy, radius, color) {
  const x0 = Math.max(0, Math.floor(cx - radius - 1));
  const x1 = Math.min(size - 1, Math.ceil(cx + radius + 1));
  const y0 = Math.max(0, Math.floor(cy - radius - 1));
  const y1 = Math.min(size - 1, Math.ceil(cy + radius + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const a = Math.max(0, Math.min(1, radius - d));
      if (a > 0) blend(px, x, y, size, color[0], color[1], color[2], a * color[3]);
    }
  }
}

function fillEllipse(px, size, cx, cy, rx, ry, color) {
  const x0 = Math.max(0, Math.floor(cx - rx - 1));
  const x1 = Math.min(size - 1, Math.ceil(cx + rx + 1));
  const y0 = Math.max(0, Math.floor(cy - ry - 1));
  const y1 = Math.min(size - 1, Math.ceil(cy + ry + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      const d = Math.hypot(dx, dy);
      const a = Math.max(0, Math.min(1, 1 - d));
      if (a > 0) blend(px, x, y, size, color[0], color[1], color[2], a * color[3]);
    }
  }
}

function verticalGradient(size) {
  const top = [0x66, 0xc0, 0x7b]; // fresh green
  const bottom = [0x2e, 0x86, 0xc1]; // ocean blue
  const data = new Float32Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    const r = top[0] + (bottom[0] - top[0]) * t;
    const g = top[1] + (bottom[1] - top[1]) * t;
    const b = top[2] + (bottom[2] - top[2]) * t;
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = 255;
    }
  }
  return data;
}

/* ---------------------------------------------------------------------
   The icon artwork. `scale` shrinks the whole composition towards the
   center so maskable tiles keep everything inside the safe zone.
   --------------------------------------------------------------------- */
function drawIcon(size, scale) {
  const px = verticalGradient(size);
  const c = (v) => v * size * scale + (size * (1 - scale)) / 2; // scaled center/coordinate
  const s = (v) => v * size * scale; // scaled size

  // Globe (white "clean planet" disc).
  fillCircle(px, size, c(0.5), c(0.535), s(0.325), [0xff, 0xff, 0xff, 0.98]);

  // Continents — darker rim then brighter body for a subtle edge.
  const blobs = [
    [0.46, 0.50, 0.105, 0.125],
    [0.575, 0.575, 0.115, 0.095],
    [0.55, 0.415, 0.06, 0.06],
  ];
  for (const [bx, by, rx, ry] of blobs) {
    fillEllipse(px, size, c(bx), c(by), s(rx), s(ry), [0x22, 0x6f, 0x39, 0.95]);
  }
  for (const [bx, by, rx, ry] of blobs) {
    fillEllipse(px, size, c(bx), c(by), s(rx) * 0.82, s(ry) * 0.82, [0x3c, 0xb3, 0x5a, 0.98]);
  }

  // Soft clouds floating off the globe.
  const clouds = [
    [0.255, 0.24, 0.105, 0.05],
    [0.34, 0.20, 0.062, 0.035],
    [0.77, 0.30, 0.09, 0.042],
    [0.70, 0.355, 0.05, 0.028],
  ];
  for (const [bx, by, rx, ry] of clouds) {
    fillEllipse(px, size, c(bx), c(by), s(rx), s(ry), [0xff, 0xff, 0xff, 0.85]);
  }

  // A few faint "seedling stars" in the corners (skipped on tiny icons).
  if (size >= 48) {
    const stars = [
      [0.11, 0.12, 0.012],
      [0.88, 0.13, 0.009],
      [0.13, 0.85, 0.009],
      [0.87, 0.86, 0.012],
    ];
    for (const [sx, sy, r] of stars) {
      fillCircle(px, size, c(sx), c(sy), s(r), [0xff, 0xff, 0xff, 0.7]);
    }
  }

  return px;
}

const TARGETS = [
  { file: "icon-32.png", size: 32, scale: 1 },
  { file: "icon-192.png", size: 192, scale: 1 },
  { file: "icon-512.png", size: 512, scale: 1 },
  { file: "icon-maskable-192.png", size: 192, scale: 0.8 },
  { file: "icon-maskable-512.png", size: 512, scale: 0.8 },
  { file: "apple-touch-icon-180.png", size: 180, scale: 0.94 },
];

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const t of TARGETS) {
  const rgba = drawIcon(t.size, t.scale);
  const png = encodePNG(t.size, t.size, rgba);
  fs.writeFileSync(path.join(OUT_DIR, t.file), png);
  console.log(`Wrote assets/icons/${t.file} (${t.size}x${t.size}, ${(png.length / 1024).toFixed(1)} KB)`);
}
console.log("Icons generated.");

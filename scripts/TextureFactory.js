/* =====================================================================
   TextureFactory
   Generates every sprite / tile texture procedurally with Phaser Graphics,
   so the game ships with zero external image assets. Cartoon-style art is
   drawn with simple shapes (rects, circles, ellipses, triangles).

   `generateAll(scene)` is called once from the Boot scene.
   ===================================================================== */

import { PALETTE as C } from "./Utilities.js";

// ---------------------------------------------------------------------
// Low-level helpers
// ---------------------------------------------------------------------

/** Render a draw callback into a texture of width w x height h. */
function tex(scene, key, w, h, draw) {
  const g = scene.add.graphics();
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

/** Build a horizontal tileset texture: one row of 32x32 tiles. */
function tileset(scene, key, drawFns) {
  const g = scene.add.graphics();
  drawFns.forEach((fn, i) => {
    g.save();
    g.translateCanvas(i * 32, 0);
    fn(g);
    g.restore();
  });
  g.generateTexture(key, drawFns.length * 32, 32);
  g.destroy();
}

/**
 * Locate the face in a photo via skin-tone detection: the biggest cluster
 * of skin pixels in the upper part of the image. Returns a square crop
 * rect {sx, sy, side}, or null if no face is found.
 */
function detectFaceRect(img, w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, w, h).data;
  let minX = Infinity, maxX = -1, minY = Infinity, maxY = -1;
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      if (y >= h * 0.6) break; // faces sit in the upper part of a portrait
      const i = (y * w + x) * 4;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const mn = Math.min(r, g, b);
      if (r > 95 && g > 40 && b > 20 && r > g && r > b && r - mn > 15) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  const bw = maxX - minX;
  const bh = maxY - minY;
  const side = Math.round(Math.max(bw, bh * 0.5, 0.2 * Math.min(w, h)));
  return {
    sx: Math.max(0, Math.min(w - side, Math.round(minX + bw / 2 - side / 2))),
    sy: Math.max(0, Math.round(minY)),
    side,
  };
}

/**
 * Rebuild the player frames from a photo: the cartoon head is replaced by
 * the photo face (clipped to a circle) on top of the procedural walking body.
 * The walk/idle frame keys stay identical, so animations keep working.
 */
function photoPlayerFrames(scene, rect) {
  const side = rect.side;
  const face = scene.textures.createCanvas("player_face", side, side);
  const fctx = face.getContext();
  fctx.drawImage(
    scene.textures.get("player_photo").getSourceImage(),
    rect.sx, rect.sy, side, side, 0, 0, side, side
  );
  face.refresh();
  const faceSrc = scene.textures.get("player_face").getSourceImage();

  const buildFrame = (key, frame, headCY) => {
    const g = scene.add.graphics();
    drawPlayer(g, frame);
    g.generateTexture(`${key}_raw`, 32, 32);
    g.destroy();

    const cv = scene.textures.createCanvas(key, 32, 32);
    const ctx = cv.getContext();
    ctx.drawImage(scene.textures.get(`${key}_raw`).getSourceImage(), 0, 0);
    // Clip the photo to a circle so it reads as a head on the cartoon body.
    ctx.save();
    ctx.beginPath();
    ctx.arc(16, headCY, 7.2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(faceSrc, 16 - 7.5, headCY - 7.5, 15, 15);
    ctx.restore();
    cv.refresh();
    scene.textures.remove(`${key}_raw`);
  };

  for (let f = 0; f < 4; f++) {
    const bob = f % 2 === 0 ? 0 : (f === 1 ? 1 : -1);
    buildFrame(`player_${f}`, f, 8 - Math.abs(bob) * 0.3);
  }
  buildFrame("player_idle_1", 0, 9);
}

function leaf(g, color, alpha, x, y, s) {
  g.fillStyle(color, alpha);
  g.fillEllipse(x, y, 5 * s, 3 * s);
}

// ---------------------------------------------------------------------
// The player (Eco Ranger) - 4 walk frames, 32x32
// ---------------------------------------------------------------------
function drawPlayer(g, frame) {
  g.clear();
  const cx = 16;
  const step = frame % 2 === 0 ? 0 : frame === 1 ? 1 : -1;
  const bob = Math.abs(step);

  g.fillStyle(0x000000, 0.18);
  g.fillEllipse(cx, 30.5, 18, 5);

  // legs + boots
  g.fillStyle(0x4a2f1b);
  g.fillRect(cx - 5 + step, 20 - bob * 0.5, 4, 9);
  g.fillRect(cx + 1 - step, 20 - bob * 0.5, 4, 9);
  g.fillStyle(0x2c1a0e);
  g.fillRect(cx - 5 + step, 26 - bob * 0.5, 4, 3);
  g.fillRect(cx + 1 - step, 26 - bob * 0.5, 4, 3);

  // backpack
  g.fillStyle(0x5b8c2a);
  g.fillRoundedRect(cx - 7, 12, 5, 10, 2);

  // body
  g.fillStyle(0x3a8c3f);
  g.fillRoundedRect(cx - 6, 12, 12, 10, 3);
  g.fillStyle(0x2c6b2e);
  g.fillRect(cx - 6, 20, 12, 2);

  // arms + hands
  g.fillStyle(0x3a8c3f);
  g.fillRect(cx - 8 + (frame === 1 ? 1 : 0), 14, 3, 6);
  g.fillRect(cx + 5 - (frame === 3 ? 1 : 0), 14, 3, 6);
  g.fillStyle(0xf2c894);
  g.fillRect(cx - 8 + (frame === 1 ? 1 : 0), 19, 3, 2);
  g.fillRect(cx + 5 - (frame === 3 ? 1 : 0), 19, 3, 2);

  // head + cap + hair + eyes
  g.fillStyle(0xf2c894);
  g.fillCircle(cx, 8 - bob * 0.3, 6);
  g.fillStyle(0xd94f4f);
  g.fillRect(cx - 6, 3 - bob * 0.3, 12, 4);
  g.fillRoundedRect(cx - 7, 5 - bob * 0.3, 3, 3, 1);
  g.fillStyle(0x5a3a1e);
  g.fillRect(cx - 1, 2 - bob * 0.3, 2, 2);
  g.fillStyle(0x1b1b1b);
  g.fillRect(cx - 4, 9 - bob * 0.3, 2, 2);
  g.fillRect(cx + 2, 9 - bob * 0.3, 2, 2);
}

// ---------------------------------------------------------------------
// Enemies / hazards
// ---------------------------------------------------------------------
function drawLogger(g, swing) {
  g.clear();
  const cx = 16;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(cx, 30, 16, 4);
  g.fillStyle(0x3a3a3a);
  g.fillRect(12, 21, 4, 9);
  g.fillRect(16, 21, 4, 9);
  g.fillStyle(0x8a5a2b);
  g.fillRoundedRect(10, 12, 12, 10, 2);
  g.fillRect(9, 13, 3, 5);
  g.fillStyle(0x6b3f1d);
  g.fillRect(21, 8, 2, 11);
  g.fillStyle(0xcfd6dd);
  g.fillRect(20 + (swing ? 2 : 0), 6, 6, 4);
  g.fillStyle(0xe8b58a);
  g.fillCircle(16, 8, 5);
  g.fillStyle(0xf2d53f);
  g.fillRect(12, 4, 9, 3);
  g.fillRect(12, 4, 3, 4);
  g.fillStyle(0x1b1b1b);
  g.fillRect(13, 7, 2, 1.5);
  g.fillRect(17, 7, 2, 1.5);
  g.fillRect(14, 10, 4, 1);
}

function drawMiner(g, swing) {
  g.clear();
  const cx = 16;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(cx, 30, 16, 4);
  g.fillStyle(0x2f2f2f);
  g.fillRect(12, 21, 4, 9);
  g.fillRect(16, 21, 4, 9);
  g.fillStyle(0xf4a261);
  g.fillRoundedRect(10, 12, 12, 10, 2);
  g.fillStyle(0xc86b2e);
  g.fillRect(10, 19, 12, 3);
  g.fillStyle(0x6b6f76);
  g.fillRect(9, 13, 3, 5);
  // pickaxe
  g.fillStyle(0x7a4a21);
  g.fillRect(22, 9, 2, 11);
  g.fillStyle(0xb9c2ca);
  g.fillTriangle(21, 8, 24, 8, 22.5, 4);
  g.fillStyle(0xe8b58a);
  g.fillCircle(16, 8, 5);
  g.fillStyle(0x2b2b2b);
  g.fillRect(11, 4, 10, 3);
  g.fillRect(11, 4, 3, 5);
  g.fillRect(17, 5, 2, 2);
  g.fillStyle(0x1b1b1b);
  g.fillRect(13, 7, 2, 1.5);
  g.fillRect(17, 7, 2, 1.5);
}

function drawCloud(g) {
  g.clear();
  g.fillStyle(0x5a5f66, 0.85);
  g.fillCircle(11, 20, 7);
  g.fillCircle(20, 17, 8);
  g.fillCircle(27, 20, 6);
  g.fillRect(9, 18, 20, 8);
  g.fillStyle(0x3c4147, 0.7);
  g.fillCircle(15, 19, 4);
  g.fillCircle(23, 18, 4);
  g.fillStyle(0x8fae3f, 0.65);
  g.fillCircle(13, 23, 2);
  g.fillCircle(24, 23, 2);
}

function drawOil(g) {
  g.clear();
  g.fillStyle(0x14161a, 0.9);
  g.fillEllipse(16, 22, 22, 12);
  g.fillStyle(0x2a2f38, 0.8);
  g.fillEllipse(13, 20, 8, 4);
  g.fillStyle(0x41485c, 0.6);
  g.fillEllipse(20, 24, 6, 3);
  g.fillStyle(0x5b7fd4, 0.35);
  g.fillEllipse(12, 25, 4, 2);
  g.fillStyle(0x7fd48f, 0.3);
  g.fillEllipse(19, 26, 3, 1.5);
}

function drawPlasticHeap(g) {
  g.clear();
  g.fillStyle(0xcfd6dc, 0.9);
  g.fillEllipse(16, 23, 22, 10);
  g.fillStyle(0xb9c2ca, 0.9);
  g.fillEllipse(14, 20, 8, 5);
  g.fillStyle(0x9fb6c9);
  g.fillRect(13, 12, 5, 9);
  g.fillStyle(0x748da3);
  g.fillRect(13, 11, 5, 2);
  g.fillStyle(0xcfe8f5);
  g.fillRect(14, 13, 2, 2);
}

function drawFire(g, f) {
  g.clear();
  const lift = f === 1 ? 2 : f === 2 ? -1 : 0;
  g.fillStyle(0xff7b1f, 0.9);
  g.fillTriangle(16, 30, 10, 20, 16, 12 + lift);
  g.fillTriangle(16, 30, 22, 20, 16, 12 + lift);
  g.fillStyle(0xffd23f, 0.95);
  g.fillTriangle(16, 28, 12, 22, 16, 16 + lift);
  g.fillTriangle(16, 28, 20, 22, 16, 16 + lift);
}

function drawToxic(g) {
  g.clear();
  g.fillStyle(0x7fb03a, 0.85);
  g.fillEllipse(16, 23, 20, 12);
  g.fillStyle(0x9bd64f, 0.8);
  g.fillEllipse(13, 20, 7, 5);
  g.fillStyle(0xdfe89a, 0.9);
  g.fillCircle(12, 24, 1.5);
  g.fillCircle(19, 22, 1.5);
  g.fillStyle(0x4c7a1f, 0.8);
  g.fillCircle(21, 26, 2);
}

function drawVine(g) {
  g.clear();
  g.fillStyle(0x3f6d27, 0.9);
  g.fillRoundedRect(8, 18, 16, 8, 4);
  g.fillTriangle(10, 18, 8, 12, 14, 18);
  g.fillTriangle(18, 18, 16, 12, 22, 18);
  g.fillTriangle(24, 18, 26, 24, 20, 26);
  g.fillTriangle(8, 26, 10, 30, 16, 26);
  g.fillStyle(0x6fa83c, 0.9);
  g.fillCircle(14, 21, 2.5);
  g.fillCircle(19, 21, 2.5);
}

function drawInvasive(g) {
  // larger stationary invasive plant with red berries
  g.clear();
  g.fillStyle(0x2f5a1e, 0.95);
  g.fillTriangle(16, 4, 8, 24, 24, 24);
  g.fillTriangle(16, 12, 4, 28, 28, 28);
  g.fillStyle(0x4c7a2c, 0.95);
  g.fillTriangle(16, 8, 12, 22, 20, 22);
  g.fillStyle(0xb13a3a, 0.95);
  g.fillCircle(14, 18, 2);
  g.fillCircle(20, 20, 2);
  g.fillCircle(11, 24, 2);
  g.fillStyle(0x6b8e23);
  g.fillTriangle(10, 26, 6, 30, 14, 30);
  g.fillTriangle(22, 26, 18, 30, 26, 30);
}

// ---------------------------------------------------------------------
// Animals (2 frames each for a little idle hop)
// ---------------------------------------------------------------------
function drawFox(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 18, 4);
  // body
  g.fillStyle(0xe07830);
  g.fillEllipse(16, 22 + dy, 16, 10);
  // tail
  g.fillStyle(0xe07830);
  g.fillTriangle(24, 20 + dy, 30, 14 + dy, 30, 22 + dy);
  g.fillStyle(0xf7f1e3);
  g.fillTriangle(27, 15 + dy, 30, 14 + dy, 30, 18 + dy);
  // legs
  g.fillStyle(0x8a4a1c);
  g.fillRect(11, 25 + dy, 2.5, 4);
  g.fillRect(19, 25 + dy, 2.5, 4);
  // head
  g.fillStyle(0xe07830);
  g.fillCircle(12, 15 + dy, 5.5);
  // ears
  g.fillTriangle(8, 11 + dy, 10, 6 + dy, 12, 11 + dy);
  g.fillTriangle(11, 11 + dy, 13, 6 + dy, 15, 11 + dy);
  // snout
  g.fillStyle(0xf7f1e3);
  g.fillEllipse(12, 17 + dy, 5, 3);
  g.fillStyle(0x2b1a0a);
  g.fillCircle(12, 16 + dy, 1.2);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(9, 14 + dy, 1);
}

function drawTurtle(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 20, 4);
  // flippers
  g.fillStyle(0x5aa04a);
  g.fillEllipse(9, 24 + dy, 7, 4);
  g.fillEllipse(23, 24 + dy, 7, 4);
  // shell
  g.fillStyle(0x2e7d52);
  g.fillEllipse(16, 21 + dy, 16, 11);
  g.fillStyle(0x4fae6d);
  g.fillRoundedRect(12, 16 + dy, 8, 9, 2);
  g.fillStyle(0x2e7d52);
  g.fillRect(12, 19 + dy, 8, 2);
  g.fillRect(15, 16 + dy, 2, 9);
  // head
  g.fillStyle(0x7fc46e);
  g.fillEllipse(10, 19 + dy, 5, 4);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(8, 18 + dy, 1);
}

function drawDeer(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 18, 4);
  // body
  g.fillStyle(0xc58f4d);
  g.fillEllipse(16, 22 + dy, 15, 9);
  // legs
  g.fillStyle(0x8a5a2b);
  g.fillRect(11, 25 + dy, 2.5, 4);
  g.fillRect(19, 25 + dy, 2.5, 4);
  // neck + head
  g.fillStyle(0xc58f4d);
  g.fillRoundedRect(11, 12 + dy, 5, 10, 2);
  g.fillEllipse(13, 12 + dy, 7, 5);
  // antlers
  g.fillStyle(0x8a5a2b);
  g.fillTriangle(10, 11 + dy, 8, 5 + dy, 12, 9 + dy);
  g.fillTriangle(15, 11 + dy, 18, 5 + dy, 16, 9 + dy);
  g.fillTriangle(8, 5 + dy, 5, 3 + dy, 9, 6 + dy);
  g.fillTriangle(18, 5 + dy, 21, 3 + dy, 17, 6 + dy);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(11, 11 + dy, 1);
  g.fillStyle(0xf7f1e3);
  g.fillEllipse(13, 13 + dy, 2, 1.5);
}

function drawBird(g, f) {
  g.clear();
  const dy = f === 1 ? -2 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 12, 3);
  // legs
  g.fillStyle(0xe07830);
  g.fillRect(14, 24 + dy, 1.5, 5);
  g.fillRect(19, 24 + dy, 1.5, 5);
  // body
  g.fillStyle(0x2f7fb5);
  g.fillEllipse(16, 20 + dy, 10, 7);
  // wing
  g.fillStyle(0x1b4f73);
  g.fillEllipse(14, 21 + dy, 6, 4);
  // neck + head
  g.fillStyle(0x2f7fb5);
  g.fillCircle(11, 13 + dy, 4.5);
  g.fillStyle(0xf7f1e3);
  g.fillCircle(11, 13 + dy, 2);
  // beak
  g.fillStyle(0xf4a261);
  g.fillTriangle(7, 13 + dy, 3, 12.5 + dy, 7, 15 + dy);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(12, 12 + dy, 1);
}

function drawLynx(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 18, 4);
  g.fillStyle(0x9aa0a8);
  g.fillEllipse(16, 22 + dy, 15, 9);
  g.fillStyle(0x6f767f);
  g.fillRect(11, 25 + dy, 2.5, 4);
  g.fillRect(19, 25 + dy, 2.5, 4);
  g.fillStyle(0x9aa0a8);
  g.fillRoundedRect(10, 12 + dy, 6, 10, 2);
  g.fillEllipse(12, 12 + dy, 8, 5.5);
  // ear tufts
  g.fillStyle(0x1b1b1b);
  g.fillTriangle(8, 10 + dy, 9, 6 + dy, 11, 10 + dy);
  g.fillTriangle(15, 10 + dy, 17, 6 + dy, 16, 10 + dy);
  g.fillStyle(0xf7f1e3);
  g.fillEllipse(10, 13 + dy, 3.5, 2.5);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(10, 12 + dy, 1.2);
  g.fillCircle(14, 12 + dy, 1.2);
  g.fillRect(9, 15 + dy, 2, 0.8);
  g.fillRect(13, 15 + dy, 2, 0.8);
}

// ---------------------------------------------------------------------
// Cages (box + animal peeking) and trapped variants
// ---------------------------------------------------------------------
function drawCage(g, drawAnimal) {
  g.clear();
  // wooden frame
  g.fillStyle(0x6b3f1d, 0.95);
  g.fillRoundedRect(6, 8, 20, 18, 3);
  g.fillStyle(0x8a5a2b, 0.95);
  g.fillRect(8, 10, 16, 2);
  g.fillRect(8, 14, 16, 2);
  g.fillRect(8, 18, 16, 2);
  g.fillRect(8, 22, 16, 2);
  // bars
  g.fillStyle(0xd8d2c4, 0.9);
  g.fillRect(9, 10, 1.5, 14);
  g.fillRect(13, 10, 1.5, 14);
  g.fillRect(17, 10, 1.5, 14);
  g.fillRect(21, 10, 1.5, 14);
  // lock
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 12, 2);
}

function drawCageAnimal(g, drawAnimal) {
  drawCage(g);
  drawAnimal(g);
}

// ---------------------------------------------------------------------
// Plants, trees and growth stages
// ---------------------------------------------------------------------
function drawSprout(g, leafColor) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRect(15, 18, 2, 8);
  g.fillStyle(leafColor);
  g.fillEllipse(13, 17, 7, 4);
  g.fillEllipse(19, 17, 7, 4);
  g.fillEllipse(16, 15, 6, 3.5);
}

function drawTree(g, tall) {
  g.clear();
  const base = tall ? 14 : 18;
  g.fillStyle(0x6b3f1d);
  g.fillRect(14, base, 4, 14 - base + 8);
  g.fillStyle(0x2e8b57);
  g.fillCircle(16, base - 6, tall ? 12 : 10);
  g.fillStyle(0x4fae6d);
  g.fillCircle(13, base - 8, 5);
  g.fillCircle(20, base - 5, 4);
}

function drawPine(g) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRect(15, 18, 2, 9);
  g.fillStyle(0x2f6d3f);
  g.fillTriangle(16, 3, 8, 16, 24, 16);
  g.fillStyle(0x3d8a52);
  g.fillTriangle(16, 8, 9, 20, 23, 20);
  g.fillStyle(0x4fae6d);
  g.fillTriangle(16, 13, 10, 24, 22, 24);
  g.fillStyle(0xf7f1e3, 0.7);
  g.fillTriangle(14, 10, 13, 13, 16, 12);
}

function drawCoral(g, grown) {
  g.clear();
  const s = grown ? 1 : 0.55;
  g.fillStyle(0x5a2f6b);
  g.fillEllipse(16, 24, 14 * s + 8, 6);
  g.fillStyle(0xff8fab);
  g.fillRoundedRect(12, 18, 3, 8, 1);
  g.fillRoundedRect(17, 16, 3, 10, 1);
  g.fillRoundedRect(20, 19, 3, 7, 1);
  g.fillStyle(0xffc2d1);
  g.fillCircle(13, 18, 2);
  g.fillCircle(18, 15, 2);
  g.fillCircle(21, 18, 2);
  g.fillStyle(0xff6f91);
  g.fillCircle(15, 22, 1.5);
  g.fillCircle(19, 20, 1.5);
}

function drawNativeGrass(g, grown) {
  g.clear();
  g.fillStyle(0x5a7d1e);
  for (let i = 0; i < 5; i++) {
    const x = 9 + i * 4;
    const h = (grown ? 18 : 10) + (i % 2) * 4;
    g.fillRect(x, 26 - h, 2, h);
    g.fillTriangle(x - 1, 26 - h + 3, x + 1, 26 - h, x + 2, 26 - h + 3);
  }
  g.fillStyle(0x8fb33f);
  g.fillTriangle(11, 26 - (grown ? 18 : 10) + 2, 13, 26 - (grown ? 18 : 10), 14, 26 - (grown ? 18 : 10) + 2);
}

function drawLily(g, grown) {
  g.clear();
  g.fillStyle(0x3f7d3a);
  g.fillEllipse(16, 24, 16, 7);
  g.fillTriangle(16, 24, 10, 22, 12, 27);
  if (grown) {
    g.fillStyle(0xff9fd0);
    g.fillCircle(16, 18, 5);
    g.fillStyle(0xffd23f);
    g.fillCircle(16, 18, 2.5);
    g.fillStyle(0xff9fd0);
    g.fillEllipse(16, 13, 5, 3);
  }
}

function drawCattail(g) {
  g.clear();
  g.fillStyle(0x5a7d1e);
  g.fillRect(13, 12, 2, 16);
  g.fillRect(19, 14, 2, 14);
  g.fillStyle(0x7a4a21);
  g.fillRoundedRect(12, 8, 4, 8, 2);
  g.fillRoundedRect(18, 10, 4, 8, 2);
}

// ---------------------------------------------------------------------
// Collectibles
// ---------------------------------------------------------------------
function drawPlasticBottle(g) {
  g.clear();
  g.fillStyle(0x8fc4e8, 0.9);
  g.fillRoundedRect(12, 10, 8, 16, 3);
  g.fillStyle(0x5b8cb8);
  g.fillRect(13, 12, 2.5, 10);
  g.fillStyle(0xd94f4f);
  g.fillRect(12, 8, 8, 3);
  g.fillStyle(0xe8eef3);
  g.fillRect(14, 6, 4, 2);
  g.fillStyle(0xffffff, 0.35);
  g.fillRect(14, 11, 2, 8);
}

function drawPlasticBag(g) {
  g.clear();
  g.fillStyle(0xdfe8ee, 0.95);
  g.fillRoundedRect(9, 13, 14, 12, 3);
  g.fillStyle(0xcfd6dc);
  g.fillRect(12, 8, 2, 6);
  g.fillRect(18, 8, 2, 6);
  g.fillStyle(0xffffff, 0.5);
  g.fillEllipse(16, 19, 8, 5);
  g.fillStyle(0xb9c2ca);
  g.fillRect(9, 21, 14, 1.5);
}

function drawRing(g) {
  g.clear();
  g.fillStyle(0xe8eef3, 0.9);
  for (let i = 0; i < 4; i++) {
    const x = 7 + i * 6;
    g.fillCircle(x + 2, 16, 3.2);
  }
  g.fillStyle(0x9fb0bd, 0.9);
  for (let i = 0; i < 4; i++) {
    const x = 7 + i * 6;
    g.fillCircle(x + 2, 16, 1.6);
  }
}

function drawGlassBottle(g) {
  g.clear();
  g.fillStyle(0x7fb872, 0.85);
  g.fillRoundedRect(13, 12, 6, 14, 2);
  g.fillRect(13, 9, 6, 4);
  g.fillStyle(0x4c7a46);
  g.fillRect(13, 12, 2, 9);
  g.fillStyle(0xd9c57a);
  g.fillRect(13, 6, 6, 3);
  g.fillStyle(0xffffff, 0.3);
  g.fillRect(14, 13, 2, 8);
}

function drawPaper(g) {
  g.clear();
  g.fillStyle(0xf2e9d0);
  g.fillRoundedRect(10, 11, 12, 12, 2);
  g.fillStyle(0xd8c9a3);
  g.fillTriangle(14, 17, 18, 14, 18, 20);
  g.fillRect(12, 20, 8, 1.5);
  g.fillRect(12, 18, 8, 1.5);
  g.fillStyle(0x8a5a2b, 0.4);
  g.fillRect(20, 11, 2, 12);
}

function drawMetalCan(g) {
  g.clear();
  g.fillStyle(0xcfd6dd);
  g.fillRoundedRect(12, 10, 8, 14, 2);
  g.fillStyle(0x9fb0bd);
  g.fillRect(12, 14, 8, 2);
  g.fillStyle(0xd94f4f);
  g.fillRect(12, 10, 8, 3);
  g.fillStyle(0x8a5a2b);
  g.fillRect(14, 24, 4, 2);
  g.fillStyle(0xffffff, 0.4);
  g.fillRect(14, 12, 2, 8);
}

function drawSeed(g) {
  g.clear();
  g.fillStyle(0x8fae3f);
  g.fillRoundedRect(9, 10, 14, 14, 2);
  g.fillStyle(0xffffff, 0.25);
  g.fillRect(11, 12, 3, 3);
  g.fillStyle(0x5a7d1e);
  g.fillCircle(16, 17, 3);
  g.fillRect(15, 17, 2, 5);
  g.fillTriangle(16, 12, 14, 15, 18, 15);
}

function drawDroplet(g) {
  g.clear();
  g.fillStyle(0x4aa8e8, 0.9);
  g.fillTriangle(16, 5, 9, 17, 23, 17);
  g.fillCircle(16, 19, 7);
  g.fillStyle(0xffffff, 0.4);
  g.fillCircle(13, 16, 2);
}

function drawFirstAid(g) {
  g.clear();
  g.fillStyle(0xf7f1e3);
  g.fillRoundedRect(9, 10, 14, 12, 2);
  g.fillStyle(0xd94f4f);
  g.fillRect(14, 12, 4, 8);
  g.fillRect(12, 14, 8, 4);
  g.fillStyle(0xcfc5ad);
  g.fillRect(9, 10, 14, 2);
}

function drawCoin(g) {
  g.clear();
  g.fillStyle(0xe0a32a);
  g.fillCircle(16, 16, 11);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 16, 8);
  g.fillStyle(0xe0a32a);
  g.fillTriangle(16, 10, 14, 17, 18, 17);
  g.fillRect(15.6, 17, 0.8, 6);
  g.fillStyle(0xcfe3d8);
  g.fillCircle(16, 16, 2.5);
}

function drawBook(g) {
  g.clear();
  g.fillStyle(0x2e8b57);
  g.fillRoundedRect(7, 8, 18, 17, 2);
  g.lineStyle(1, 0x1f5c3b, 1);
  g.strokeRoundedRect(7, 8, 18, 17, 2);
  g.fillStyle(0xf7f1e3);
  g.fillRect(15, 8, 2, 17);
  g.fillStyle(0x7cc98a);
  g.fillRect(10, 12, 4, 2);
  g.fillRect(10, 16, 4, 2);
  g.fillRect(19, 12, 4, 2);
  g.fillRect(19, 16, 4, 2);
}

function drawWaterBucket(g) {
  g.clear();
  g.lineStyle(2, 0x8a5a2b, 1);
  g.strokeRect(10, 16, 12, 10);
  g.fillStyle(0x4aa8e8, 0.95);
  g.fillRoundedRect(12, 13, 8, 4, 2);
  g.fillStyle(0x2f7fb5, 0.6);
  g.fillRect(12, 17, 8, 8);
  g.lineStyle(2, 0xc86b2e, 1);
  g.beginPath();
  g.arc(22, 12, 6, -1.35, 0.5);
  g.strokePath();
}


function drawKit(g) {
  g.clear();
  g.fillStyle(0xf2d53f);
  g.fillRoundedRect(9, 11, 14, 11, 2);
  g.fillStyle(0xc9a22c);
  g.fillRect(9, 11, 14, 2);
  // paw print
  g.fillStyle(0x4a3512);
  g.fillEllipse(16, 17, 4, 3);
  g.fillCircle(14, 15, 1.2);
  g.fillCircle(18, 15, 1.2);
  g.fillCircle(16, 14, 1.2);
}

// ---------------------------------------------------------------------
// Interactable props
// ---------------------------------------------------------------------
function drawDrill(g) {
  g.clear();
  g.fillStyle(0x6b6f76);
  g.fillRoundedRect(8, 20, 16, 7, 2);
  g.fillStyle(0x4a4d52);
  g.fillRect(11, 12, 10, 9);
  g.fillStyle(0xcfd6dd);
  g.fillTriangle(14, 12, 10, 5, 18, 5);
  g.fillStyle(0x8fb5c9);
  g.fillRect(13, 5, 6, 2);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 23, 1.5);
  g.fillCircle(22, 23, 1.5);
  g.fillStyle(0xd94f4f, 0.8);
  g.fillTriangle(16, 16, 13, 9, 19, 9);
}

function drawPolluted(g) {
  // murky pollution pool marker
  g.clear();
  g.fillStyle(0x4d6b3a, 0.75);
  g.fillEllipse(16, 20, 20, 12);
  g.fillStyle(0x7fb03a, 0.7);
  g.fillEllipse(13, 18, 9, 5);
  g.fillStyle(0x8fae3f, 0.9);
  g.fillCircle(12, 22, 2);
  g.fillCircle(20, 20, 2);
  g.fillStyle(0xdfe89a, 0.9);
  g.fillCircle(17, 24, 1.5);
}

// ---------------------------------------------------------------------
// Interactable props (Prompt 8: signs, recycle bins, chests)
// ---------------------------------------------------------------------
function drawSign(g) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRect(15, 11, 3, 17); // post
  g.fillStyle(0x8a5a2b);
  g.fillRoundedRect(5, 4, 22, 12, 2); // board
  g.fillStyle(0xf7f1e3, 0.95);
  g.fillRoundedRect(8, 7, 16, 6, 1);
  g.fillStyle(0x3d8a52);
  g.fillTriangle(13, 10, 16, 6, 19, 10);
  g.fillStyle(0x2e8b57);
  g.fillRect(16, 9, 2, 3);
}

function drawBin(g) {
  g.clear();
  g.fillStyle(0x2f7fb5);
  g.fillRoundedRect(9, 10, 14, 18, 3);
  g.fillStyle(0x1b4f73);
  g.fillRect(9, 10, 14, 4); // lid
  g.fillStyle(0x9fd4f0, 0.5);
  g.fillRect(9, 14, 14, 2);
  g.fillStyle(0x7cc98a);
  g.fillTriangle(16, 16, 12, 24, 20, 24);
  g.fillTriangle(16, 23, 12, 20, 12, 26);
  g.fillTriangle(16, 23, 20, 20, 20, 26);
  g.fillStyle(0x2e8b57);
  g.fillCircle(16, 23, 1.5);
}

function drawChest(g, open) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRoundedRect(6, 18, 20, 10, 2); // body
  g.fillStyle(0xf2d53f);
  g.fillRect(15, 20, 2, 3); // lock
  g.fillStyle(0x8a5a2b);
  if (open) {
    // Lid tilted up + glowing reward inside.
    g.fillRoundedRect(6, 8, 20, 7, 2);
    g.fillStyle(0x2e8b57, 0.95);
    g.fillCircle(16, 17, 4.5);
    g.fillStyle(0xf2d53f, 0.95);
    g.fillCircle(16, 17, 2.2);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(15, 16, 1);
  } else {
    g.fillRoundedRect(6, 14, 20, 7, 2);
    g.fillStyle(0x9c7a46, 0.6);
    g.fillRect(7, 15, 18, 1.5);
  }
}

function drawInteractIcon(g) {
  g.clear();
  g.fillStyle(0xf2d53f, 0.95);
  g.fillCircle(16, 13, 11);
  g.fillTriangle(12, 23, 20, 23, 16, 30);
  g.fillStyle(0x15302a);
  g.fillCircle(16, 10, 4);
  g.fillRect(15, 14, 2, 6);
}

// ---------------------------------------------------------------------
// Decor
// ---------------------------------------------------------------------
function drawRock(g) {
  g.clear();
  g.fillStyle(0x9aa0a8);
  g.fillEllipse(16, 21, 16, 10);
  g.fillStyle(0xb9c0c9);
  g.fillEllipse(14, 18, 9, 5);
  g.fillStyle(0x8d8d92);
  g.fillEllipse(19, 24, 5, 3);
}

function drawBush(g) {
  g.clear();
  g.fillStyle(0x3d8a52);
  g.fillCircle(12, 20, 7);
  g.fillCircle(20, 20, 7);
  g.fillCircle(16, 16, 7);
  g.fillStyle(0x5aa86a);
  g.fillCircle(14, 17, 3);
  g.fillCircle(19, 19, 3);
}

function drawFlower(g, color) {
  g.clear();
  g.fillStyle(0x3d8a52);
  g.fillRect(15, 18, 2, 8);
  const petals = color;
  g.fillStyle(petals);
  g.fillCircle(16, 14, 3);
  g.fillCircle(16, 14 - 5, 2.2);
  g.fillCircle(16 + 4.5, 14 - 1.5, 2.2);
  g.fillCircle(16 - 4.5, 14 - 1.5, 2.2);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 14, 1.8);
}

function drawReeds(g) {
  g.clear();
  g.fillStyle(0x2f5a1e);
  g.fillRect(10, 10, 2, 18);
  g.fillRect(16, 8, 2, 20);
  g.fillRect(22, 12, 2, 16);
  g.fillStyle(0x4c7a2c);
  g.fillEllipse(11, 9, 5, 2.5);
  g.fillEllipse(17, 7, 5, 2.5);
  g.fillEllipse(23, 11, 5, 2.5);
}

function drawGrassClump(g) {
  g.clear();
  g.fillStyle(0x6b8e23);
  for (let i = 0; i < 6; i++) {
    const x = 8 + i * 3;
    g.fillRect(x, 20, 2, 10);
    g.fillTriangle(x - 1, 20, x + 1, 16, x + 2, 20);
  }
}

function drawMushroom(g) {
  g.clear();
  g.fillStyle(0xf7f1e3);
  g.fillRect(15, 20, 3, 7);
  g.fillStyle(0xd94f4f);
  g.fillEllipse(16, 19, 10, 6);
  g.fillStyle(0xf7f1e3, 0.9);
  g.fillCircle(12, 18, 1.5);
  g.fillCircle(18, 21, 1.2);
}

function drawShell(g) {
  g.clear();
  g.fillStyle(0xf2d5c9);
  g.fillEllipse(16, 20, 10, 8);
  g.fillStyle(0xe0b49f);
  g.fillRect(16, 13, 1.5, 14);
  g.fillTriangle(16, 20, 10, 15, 16, 12);
  g.fillTriangle(16, 20, 22, 15, 16, 12);
}

function drawStarfish(g) {
  g.clear();
  g.fillStyle(0xf4a261);
  g.fillTriangle(16, 6, 12, 17, 20, 17);
  g.fillTriangle(16, 17, 8, 13, 11, 21);
  g.fillTriangle(16, 17, 22, 14, 20, 22);
  g.fillTriangle(9, 22, 15, 19, 14, 25);
  g.fillTriangle(23, 22, 17, 19, 18, 25);
  g.fillStyle(0xd97b2e);
  g.fillCircle(16, 16, 1.5);
}

// ---------------------------------------------------------------------
// NPCs
// ---------------------------------------------------------------------
function drawNpc(g, { hat, hatColor, shirt, hair, hairColor, face, accessory }) {
  const cx = 16;
  g.clear();
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(cx, 30, 18, 5);
  g.fillStyle(0x3a3a3a);
  g.fillRect(cx - 5, 21, 4, 9);
  g.fillRect(cx + 1, 21, 4, 9);
  g.fillStyle(shirt);
  g.fillRoundedRect(cx - 6, 12, 12, 10, 3);
  g.fillStyle(shirt, 0.85);
  g.fillRect(cx - 8, 14, 3, 6);
  g.fillRect(cx + 5, 14, 3, 6);
  g.fillStyle(face);
  g.fillCircle(cx, 8, 6);
  // hair around back of head
  g.fillStyle(hairColor);
  g.fillRect(cx - 7, 4, 14, 2);
  // hat
  g.fillStyle(hatColor);
  if (hat === "flat") {
    g.fillRect(cx - 6, 3, 12, 4);
    g.fillRoundedRect(cx - 7, 5, 3, 3, 1);
  } else if (hat === "captain") {
    g.fillRect(cx - 7, 3, 14, 3);
    g.fillRect(cx - 4, 5, 8, 2);
    g.fillStyle(0xffffff);
    g.fillCircle(cx, 4, 1.2);
  } else if (hat === "cowboy") {
    g.fillRect(cx - 8, 3, 16, 3);
    g.fillRect(cx - 6, 5, 12, 4);
    g.fillStyle(0x8a5a2b);
    g.fillRect(cx - 6, 6, 12, 1);
  }
  // face details
  g.fillStyle(0x1b1b1b);
  g.fillRect(cx - 4, 9, 2, 2);
  g.fillRect(cx + 2, 9, 2, 2);
  if (accessory === "glasses") {
    g.fillStyle(0x2f7fb5, 0.5);
    g.fillRect(cx - 5, 8, 4, 3);
    g.fillRect(cx + 1, 8, 4, 3);
    g.fillStyle(0x1b1b1b);
    g.fillRect(cx - 1, 9, 2, 1);
  }
  if (hat === "cowboy") {
    g.fillStyle(0x1b1b1b);
    g.fillRect(cx - 6, 8, 3, 1.5);
    g.fillRect(cx + 3, 8, 3, 1.5);
  }
}

function drawWiseTree(g) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRect(14, 14, 4, 14);
  g.fillStyle(0x2e8b57);
  g.fillCircle(16, 8, 9);
  g.fillStyle(0x4fae6d);
  g.fillCircle(12, 5, 4);
  g.fillCircle(21, 7, 3);
  g.fillStyle(0x8a5a2b);
  g.fillCircle(16, 18, 5);
  g.fillStyle(0xf7f1e3);
  g.fillCircle(14, 17, 1.5);
  g.fillCircle(19, 17, 1.5);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(14, 17.5, 0.9);
  g.fillCircle(19, 17.5, 0.9);
  g.fillStyle(0x5a7d1e);
  g.fillTriangle(13, 20, 16, 23, 19, 20);
  g.fillRect(14, 20, 4, 1.5);
}

// ---------------------------------------------------------------------
// Character portraits (bust close-ups for the story dialogue)
// ---------------------------------------------------------------------
function drawPortraitRanger(g, talk) {
  g.clear();
  // shoulders + shirt
  g.fillStyle(0x3a8c3f);
  g.fillRoundedRect(24, 84, 80, 44, 18);
  g.fillStyle(0x2c6b2e);
  g.fillRect(28, 98, 72, 4);
  // Eco Ranger chest badge
  g.fillStyle(0xf2d53f);
  g.fillCircle(64, 104, 8);
  g.fillStyle(0x2e8b57);
  g.fillCircle(64, 104, 6);
  g.fillStyle(0x7cc98a);
  g.fillTriangle(64, 99, 60, 107, 68, 107);
  // neck
  g.fillStyle(0xe8b58a);
  g.fillRect(58, 60, 12, 12);
  // head
  g.fillStyle(0xf2c894);
  g.fillEllipse(64, 46, 40, 46);
  // ears
  g.fillStyle(0xf2c894);
  g.fillCircle(44, 50, 7);
  g.fillCircle(84, 50, 7);
  // hair
  g.fillStyle(0x5a3a1e);
  g.fillRoundedRect(41, 27, 46, 18, 8);
  g.fillRect(39, 30, 10, 16);
  g.fillRect(79, 30, 10, 16);
  // cap
  g.fillStyle(0xd94f4f);
  g.fillRoundedRect(37, 17, 54, 15, 6);
  g.fillStyle(0xb83a3a);
  g.fillRect(37, 17, 54, 4);
  // cap badge
  g.fillStyle(0xf2d53f);
  g.fillCircle(64, 25, 5);
  g.fillStyle(0x2e8b57);
  g.fillCircle(64, 25, 3);
  // eyebrows
  g.fillStyle(0x5a3a1e);
  g.fillRect(50, 43, 8, 3);
  g.fillRect(70, 43, 8, 3);
  // eyes
  g.fillStyle(0x1b1b1b);
  g.fillCircle(53, 51, 3.2);
  g.fillCircle(75, 51, 3.2);
  g.fillStyle(0xffffff);
  g.fillCircle(54, 50, 1.2);
  g.fillCircle(76, 50, 1.2);
  // cheeks
  g.fillStyle(0xd94f4f, 0.35);
  g.fillCircle(47, 59, 4);
  g.fillCircle(81, 59, 4);
  // mouth
  g.fillStyle(0x8a2b2b);
  if (talk) {
    g.fillEllipse(64, 64, 9, 7);
    g.fillStyle(0xf7b3b3, 0.8);
    g.fillEllipse(64, 66, 5, 3);
  } else {
    g.fillRect(60, 62, 8, 2.5);
  }
}

function drawPortraitEarth(g, talk) {
  g.clear();
  // warm halo
  g.fillStyle(0xf2d53f, 0.2);
  g.fillCircle(64, 52, 58);
  g.fillStyle(0xf2d53f, 0.13);
  g.fillCircle(64, 52, 50);
  // flowing green hair
  g.fillStyle(0x2e8b57);
  g.fillCircle(36, 62, 22);
  g.fillCircle(92, 62, 22);
  g.fillEllipse(34, 44, 26, 32);
  g.fillEllipse(94, 44, 26, 32);
  // shoulders
  g.fillStyle(0x1d6b47);
  g.fillRoundedRect(20, 84, 88, 44, 20);
  g.fillStyle(0x4fae6d);
  g.fillEllipse(64, 88, 62, 18);
  g.fillStyle(0x6fae3f, 0.8);
  g.fillCircle(44, 96, 4);
  g.fillCircle(80, 98, 4);
  // neck
  g.fillStyle(0xf2c894);
  g.fillRect(57, 60, 14, 12);
  // head
  g.fillStyle(0xf2c894);
  g.fillEllipse(64, 44, 44, 48);
  // vine crown
  g.fillStyle(0x2e8b57);
  g.fillEllipse(64, 20, 42, 15);
  g.fillStyle(0x4fae6d);
  g.fillCircle(46, 18, 6);
  g.fillCircle(64, 14, 7);
  g.fillCircle(82, 18, 6);
  g.fillStyle(0x6fae3f);
  g.fillCircle(52, 24, 4);
  g.fillCircle(76, 24, 4);
  g.fillStyle(0xff9fd0, 0.95);
  g.fillCircle(58, 14, 2);
  g.fillCircle(70, 14, 2);
  // gentle closed eyes
  g.fillStyle(0x3f6d27);
  g.fillRect(50, 49, 9, 3);
  g.fillRect(69, 49, 9, 3);
  g.fillStyle(0xf7f1e3, 0.9);
  g.fillCircle(53, 49, 1.4);
  g.fillCircle(75, 49, 1.4);
  // cheeks
  g.fillStyle(0x6fae3f, 0.3);
  g.fillCircle(48, 59, 4);
  g.fillCircle(80, 59, 4);
  // mouth
  g.fillStyle(0x5a2b2b);
  if (talk) {
    g.fillEllipse(64, 65, 10, 7);
    g.fillStyle(0xf7b3b3, 0.8);
    g.fillEllipse(64, 67, 5, 3);
  } else {
    g.fillRect(60, 63, 8, 2.5);
  }
  // sparkles
  g.fillStyle(0xffffff, 0.8);
  g.fillCircle(28, 32, 2);
  g.fillCircle(100, 42, 2);
  g.fillCircle(22, 74, 1.5);
  g.fillCircle(104, 74, 1.5);
}

// ---------------------------------------------------------------------
// Ocean tools, props & collectibles (Prompt 11)
// ---------------------------------------------------------------------
function drawCoralKit(g) {
  g.clear();
  g.fillStyle(0xff8fab);
  g.fillRoundedRect(8, 12, 16, 12, 3);
  g.fillStyle(0xff6f91);
  g.fillRect(8, 12, 16, 3);
  g.fillStyle(0xffc2d1);
  g.fillCircle(14, 20, 2.5);
  g.fillCircle(21, 18, 2.5);
  g.fillStyle(0xff6f91);
  g.fillCircle(17, 21, 1.5);
}

function drawMarineKit(g) {
  g.clear();
  g.fillStyle(0x2f9ed6);
  g.fillRoundedRect(8, 12, 16, 12, 3);
  g.fillStyle(0x1e6f9f);
  g.fillRect(8, 12, 16, 3);
  g.fillStyle(0xf7f1e3);
  g.fillEllipse(16, 18, 8, 5);
  g.fillTriangle(21, 18, 25, 15, 25, 21);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(13, 17, 0.8);
}

function drawCommDevice(g) {
  g.clear();
  g.fillStyle(0x8d8d92);
  g.fillRoundedRect(9, 8, 14, 18, 3);
  g.fillStyle(0x2f7fb5);
  g.fillRect(11, 10, 10, 7);
  g.fillStyle(0x9fd4f0);
  g.fillRect(12, 11, 8, 5);
  g.fillStyle(0x5a5f66);
  g.fillRect(15, 4, 2, 4);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 3, 1.5);
  g.fillStyle(0x6b6f76);
  g.fillRect(11, 20, 4, 3);
  g.fillRect(17, 20, 4, 3);
}

function drawRadio(g) {
  g.clear();
  g.fillStyle(0x6b6f76);
  g.fillRoundedRect(10, 20, 12, 8, 2);
  g.fillStyle(0x4a4d52);
  g.fillRect(15, 6, 2, 14);
  g.fillStyle(0xd94f4f);
  g.fillCircle(16, 5, 2.5);
  g.fillStyle(0xff9a9a, 0.6);
  g.fillCircle(16, 5, 4);
  g.fillStyle(0x2f7fb5);
  g.fillRect(11, 8, 10, 8);
  g.fillStyle(0x9fd4f0);
  g.fillCircle(13, 12, 1.2);
  g.fillCircle(16, 12, 1.2);
  g.fillCircle(19, 12, 1.2);
}

function drawJournal(g) {
  g.clear();
  g.fillStyle(0xf2e9d0);
  g.fillRoundedRect(8, 8, 16, 17, 2);
  g.fillStyle(0x9c7a46);
  g.fillRect(8, 8, 16, 2);
  g.lineStyle(1, 0xc9b896, 1);
  g.strokeRoundedRect(8, 8, 16, 17, 2);
  g.fillStyle(0x6b6f76);
  g.fillRect(11, 13, 10, 1.5);
  g.fillRect(11, 16, 8, 1.5);
  g.fillRect(11, 19, 9, 1.5);
  g.fillStyle(0x2f7fb5);
  g.fillCircle(22, 23, 2);
  g.fillStyle(0xf7f1e3);
  g.fillCircle(22, 23, 1);
}

function drawPhoto(g) {
  g.clear();
  g.fillStyle(0xf7f1e3);
  g.fillRoundedRect(7, 7, 18, 19, 2);
  g.fillStyle(0x2f9ed6);
  g.fillRect(9, 9, 14, 12);
  g.fillStyle(0xf2d53f);
  g.fillCircle(12, 11, 2);
  g.fillStyle(0x8fd8f0);
  g.fillEllipse(16, 17, 12, 3);
  g.fillStyle(0x2e7d52);
  g.fillEllipse(18, 15, 4, 3);
  g.fillStyle(0x7fc46e);
  g.fillCircle(15, 14, 1);
  g.fillStyle(0xd94f4f);
  g.fillRect(7, 22, 18, 4);
}

function drawWaveTile(g) {
  g.clear();
  g.fillStyle(0x9fd4f0, 0.25);
  g.fillEllipse(0, 16, 30, 6);
  g.fillStyle(0xffffff, 0.16);
  g.fillEllipse(24, 9, 20, 5);
}

// ---------------------------------------------------------------------
// Ocean ambient life (Prompt 11)
// ---------------------------------------------------------------------
function drawFish(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0xf4a261);
  g.fillTriangle(23, 16 + dy, 29, 12 + dy, 29, 20 + dy);
  g.fillEllipse(16, 16 + dy, 11, 7);
  g.fillStyle(0xd97b2e);
  g.fillTriangle(16, 15 + dy, 14, 10 + dy, 19, 14 + dy);
  g.fillStyle(0xf7f1e3, 0.6);
  g.fillRect(14, 12 + dy, 2, 8);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(12, 15 + dy, 1.3);
}

function drawSeabird(g, f) {
  g.clear();
  const flap = f === 1 ? 3 : 0;
  g.fillStyle(0xffffff, 0.95);
  g.fillEllipse(16, 22, 8, 4);
  g.fillTriangle(12, 20, 6, 14 - flap, 16, 19);
  g.fillTriangle(20, 20, 26, 14 - flap, 16, 19);
  g.fillStyle(0xf7f1e3);
  g.fillCircle(12, 19, 3);
  g.fillStyle(0xf4a261);
  g.fillTriangle(9, 18, 5, 17.5, 9, 20);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(11, 18.5, 0.8);
}

function drawCrab(g, f) {
  g.clear();
  const dx = f === 1 ? 1 : 0;
  g.fillStyle(0xd94f4f);
  g.fillEllipse(16 + dx, 20, 12, 8);
  g.fillEllipse(9 + dx, 16, 5, 4);
  g.fillEllipse(23 + dx, 16, 5, 4);
  g.fillStyle(0xb83a3a);
  g.fillCircle(7 + dx, 15, 2.5);
  g.fillCircle(25 + dx, 15, 2.5);
  g.lineStyle(2, 0xb83a3a, 1);
  g.beginPath();
  g.moveTo(11 + dx, 22); g.lineTo(9 + dx, 26);
  g.moveTo(15 + dx, 23); g.lineTo(14 + dx, 27);
  g.moveTo(21 + dx, 22); g.lineTo(23 + dx, 26);
  g.moveTo(17 + dx, 23); g.lineTo(18 + dx, 27);
  g.strokePath();
  g.fillStyle(0x1b1b1b);
  g.fillCircle(13 + dx, 17, 1.2);
  g.fillCircle(19 + dx, 17, 1.2);
}

// ---------------------------------------------------------------------
// UI icons / misc
// ---------------------------------------------------------------------
function drawSparkle(g) {
  g.clear();
  g.fillStyle(0xffffff, 1);
  g.fillTriangle(16, 3, 13, 13, 19, 13);
  g.fillTriangle(16, 29, 13, 19, 19, 19);
  g.fillTriangle(3, 16, 13, 13, 13, 19);
  g.fillTriangle(29, 16, 19, 13, 19, 19);
  g.fillCircle(16, 16, 3);
}

function drawHeart(g) {
  g.clear();
  g.fillStyle(0xd94f4f);
  g.fillCircle(11, 12, 5);
  g.fillCircle(21, 12, 5);
  g.fillTriangle(7, 14, 25, 14, 16, 27);
}

function drawBolt(g) {
  g.clear();
  g.fillStyle(0xf2d53f);
  g.fillTriangle(18, 4, 9, 18, 15, 18);
  g.fillTriangle(14, 14, 14, 20, 8, 20);
  g.fillTriangle(14, 16, 23, 14, 16, 27);
}

function drawStar(g) {
  g.clear();
  g.fillStyle(0xf4a261);
  const pts = 10;
  const outer = 13;
  const inner = 6;
  const cx = 16, cy = 16;
  g.beginPath();
  for (let i = 0; i < pts; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / pts) * i - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fillPath();
}

function drawBadge(g) {
  g.clear();
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 16, 12);
  g.fillStyle(0xd9b72e);
  g.fillCircle(16, 16, 10);
  g.fillStyle(0x2e8b57);
  g.fillCircle(16, 16, 7);
  g.fillStyle(0x7cc98a);
  g.fillTriangle(16, 9, 12, 20, 20, 20);
  g.fillRect(15, 16, 2, 8);
  g.fillStyle(0xf7f1e3);
  g.fillRect(15, 14, 2, 3);
}

function drawGlow(g) {
  g.clear();
  const cols = [
    [0xffffff, 0.16],
    [0xffffff, 0.12],
    [0xffffff, 0.08],
  ];
  cols.forEach((c, i) => {
    g.fillStyle(c[0], c[1]);
    g.fillCircle(16, 16, 12 - i * 3.5);
  });
}

// ---------------------------------------------------------------------
// Particles
// ---------------------------------------------------------------------
function drawLeafParticle(g) {
  g.clear();
  g.fillStyle(0x4fae6d, 0.95);
  g.fillEllipse(6, 6, 6, 3);
  g.fillStyle(0x7cc98a, 0.8);
  g.fillEllipse(6, 6, 3, 1.5);
}

function drawPetalParticle(g) {
  g.clear();
  g.fillStyle(0xffc2d1, 0.95);
  g.fillEllipse(6, 6, 5, 3);
  g.fillStyle(0xff9fd0, 0.8);
  g.fillEllipse(6, 6, 2.5, 1.5);
}

function drawSnowParticle(g) {
  g.clear();
  g.fillStyle(0xffffff, 0.95);
  g.fillCircle(6, 6, 2.5);
}

function drawRainParticle(g) {
  g.clear();
  g.fillStyle(0x9fd4f0, 0.85);
  g.fillRect(5, 2, 2, 9);
}

function drawBubbleParticle(g) {
  g.clear();
  g.fillStyle(0xffffff, 0.75);
  g.fillCircle(6, 6, 3);
  g.fillStyle(0xbfe0f2, 0.9);
  g.fillCircle(5, 5, 1);
}

function drawConfetti(g, color) {
  g.clear();
  g.fillStyle(color, 1);
  g.fillRect(3, 3, 6, 4);
  g.fillRect(3, 8, 4, 5);
}

// ---------------------------------------------------------------------
// Grassland animals & props (Prompt 12)
// ---------------------------------------------------------------------
function drawRabbit(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 16, 4);
  // ears
  g.fillStyle(0xc8c2b4);
  g.fillRoundedRect(12, 7 + dy, 3, 10, 1.5);
  g.fillRoundedRect(17, 7 + dy, 3, 10, 1.5);
  g.fillStyle(0xffb3c0);
  g.fillRect(12.5, 9 + dy, 1.5, 7);
  g.fillRect(17.5, 9 + dy, 1.5, 7);
  // head
  g.fillStyle(0xc8c2b4);
  g.fillCircle(14, 15 + dy, 4.2);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(13, 15 + dy, 0.8);
  g.fillStyle(0xff9fb0);
  g.fillCircle(15.5, 16.5 + dy, 1.2);
  // body
  g.fillStyle(0xc8c2b4);
  g.fillEllipse(16, 22 + dy, 11, 7);
  // tail
  g.fillStyle(0xf7f1e3);
  g.fillCircle(24, 21 + dy, 2.5);
  // feet
  g.fillStyle(0xb0a896);
  g.fillEllipse(13, 27 + dy, 3, 2);
  g.fillEllipse(19, 27 + dy, 3, 2);
}

function drawBison(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 20, 5);
  // legs
  g.fillStyle(0x5d4222);
  g.fillRect(10, 25 + dy, 3, 5);
  g.fillRect(19, 25 + dy, 3, 5);
  // body
  g.fillStyle(0x7a5a34);
  g.fillEllipse(16, 21 + dy, 18, 11);
  // hump
  g.fillStyle(0x6b4d2b);
  g.fillEllipse(15, 13 + dy, 11, 7);
  // head
  g.fillStyle(0x6b4d2b);
  g.fillEllipse(6, 18 + dy, 7, 6);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(5, 17 + dy, 1.1);
  // horns
  g.fillStyle(0xd8d2c4);
  g.fillTriangle(9, 14 + dy, 12, 10 + dy, 13, 15 + dy);
  g.fillTriangle(3, 15 + dy, 5, 11 + dy, 8, 15 + dy);
  // shaggy beard
  g.fillStyle(0x5d4222);
  g.fillTriangle(8, 21 + dy, 3, 19 + dy, 6, 25 + dy);
}

function drawButterfly(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.12);
  g.fillEllipse(16, 28, 8, 2);
  // wings
  g.fillStyle(0xff9fd0);
  g.fillEllipse(12, 18 + dy, 7, 5);
  g.fillEllipse(20, 18 + dy, 7, 5);
  g.fillStyle(0xff6fb5);
  g.fillEllipse(12, 20 + dy, 4, 3);
  g.fillEllipse(20, 20 + dy, 4, 3);
  // body
  g.fillStyle(0x4a2f1b);
  g.fillEllipse(16, 18 + dy, 2, 7);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(16, 15 + dy, 0.8);
}

function drawTallGrass(g) {
  g.clear();
  g.fillStyle(0x6fae3f);
  g.fillTriangle(16, 31, 9, 8, 12, 2);
  g.fillTriangle(16, 31, 23, 8, 20, 2);
  g.fillStyle(0x4f9e5c);
  g.fillTriangle(16, 31, 14, 12, 15, 5);
  g.fillTriangle(16, 31, 18, 12, 17, 5);
  g.fillStyle(0xf2d53f);
  g.fillCircle(11, 9, 1.6);
  g.fillCircle(21, 10, 1.6);
}

function drawNest(g, broken) {
  g.clear();
  if (broken) {
    g.fillStyle(0x6b4a24);
    g.fillEllipse(16, 25, 16, 7);
    g.fillStyle(0x5a3c1c);
    g.fillEllipse(16, 23, 12, 5);
    // broken pieces
    g.fillStyle(0x8a6a3a);
    g.fillTriangle(11, 18, 8, 13, 13, 16);
    g.fillTriangle(20, 17, 23, 12, 21, 16);
    // cracked egg on the ground
    g.fillStyle(0xf7f1e3);
    g.fillCircle(16, 20, 2.5);
    g.fillStyle(0xd94f4f, 0.6);
    g.fillCircle(16, 20, 1);
  } else {
    g.fillStyle(0x7a5a30);
    g.fillEllipse(16, 25, 16, 7);
    g.fillStyle(0x8a6a3a);
    g.fillEllipse(16, 23, 13, 6);
    // eggs
    g.fillStyle(0xf7f1e3);
    g.fillCircle(13, 20, 2.6);
    g.fillCircle(18, 21, 2.6);
    g.fillStyle(0xff9fd0, 0.5);
    g.fillCircle(13, 20, 1);
  }
}

function drawBurrow(g, collapsed) {
  g.clear();
  if (collapsed) {
    g.fillStyle(0xa58a4a);
    g.fillEllipse(16, 27, 22, 8);
    g.fillStyle(0x8a6a3a);
    g.fillEllipse(16, 25, 16, 6);
    g.fillStyle(0x5d4222);
    g.fillEllipse(16, 25, 9, 4);
    // collapsed dirt
    g.fillStyle(0xa58a4a);
    g.fillTriangle(11, 24, 9, 19, 14, 23);
    g.fillTriangle(21, 24, 23, 19, 18, 23);
  } else {
    g.fillStyle(0xa58a4a);
    g.fillEllipse(16, 27, 22, 8);
    g.fillStyle(0x8a6a3a);
    g.fillEllipse(16, 25, 16, 6);
    // dark cozy entrance
    g.fillStyle(0x3a2a15);
    g.fillEllipse(16, 25, 8, 3);
    g.fillStyle(0x4a2f1b);
    g.fillCircle(13, 25, 1.3);
    g.fillCircle(19, 25, 1.3);
  }
}

function drawTower(g) {
  g.clear();
  // legs
  g.fillStyle(0x6b3f1d);
  g.fillRect(7, 17, 4, 13);
  g.fillRect(21, 17, 4, 13);
  g.fillRect(12, 8, 4, 12);
  g.fillRect(16, 8, 4, 12);
  // platform
  g.fillStyle(0x8a5a2b);
  g.fillRect(5, 14, 22, 3);
  // rails
  g.fillStyle(0x6b3f1d);
  g.fillRect(5, 6, 3, 8);
  g.fillRect(24, 6, 3, 8);
  g.fillRect(4, 4, 24, 2);
  // small flag
  g.fillStyle(0xd94f4f);
  g.fillTriangle(29, 4, 29, 11, 32, 7);
}

function drawFence(g) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRect(2, 11, 28, 3);
  g.fillRect(2, 20, 28, 3);
  g.fillRect(5, 5, 3, 21);
  g.fillRect(14, 5, 3, 21);
  g.fillRect(24, 5, 3, 21);
}

function drawTracks(g) {
  g.clear();
  g.fillStyle(0x3a2a15, 0.75);
  g.fillCircle(11, 14, 2.6);
  g.fillCircle(18, 14, 2.6);
  g.fillCircle(13, 19, 2.2);
  g.fillCircle(16, 19, 2.2);
  g.fillEllipse(14.5, 10, 4, 3);
}

function drawPlantSample(g) {
  g.clear();
  g.fillStyle(0xf7f1e3);
  g.fillRoundedRect(8, 6, 16, 20, 2);
  g.fillStyle(0xd8d2c4);
  g.fillRect(8, 6, 3, 20);
  g.fillStyle(0x4f9e5c);
  g.fillEllipse(17, 16, 6, 9);
  g.fillRect(17, 16, 2, 2);
  g.fillStyle(0x6fae3f);
  g.fillCircle(14, 13, 1.5);
  g.fillCircle(20, 19, 1.5);
}

function drawNativePlantKit(g) {
  g.clear();
  g.fillStyle(0xa58a4a);
  g.fillRoundedRect(7, 17, 18, 12, 3);
  g.fillStyle(0x8a6a3a);
  g.fillRect(7, 17, 18, 3);
  g.fillStyle(0x6b4a24);
  g.fillRoundedRect(14, 11, 4, 7, 2);
  // sprout
  g.fillStyle(0x4f9e5c);
  g.fillEllipse(11, 11, 5, 3);
  g.fillEllipse(21, 11, 5, 3);
}

function drawHabitatRepairKit(g) {
  g.clear();
  g.fillStyle(0x6b3f1d);
  g.fillRoundedRect(6, 17, 20, 12, 3);
  g.fillStyle(0x8a5a2b);
  g.fillRect(6, 17, 20, 3);
  g.fillStyle(0xd94f4f);
  g.fillRect(14, 10, 4, 8);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 9, 2.5);
  g.fillStyle(0xd8d2c4);
  g.fillRect(9, 21, 4, 2);
  g.fillRect(19, 22, 4, 2);
}

function drawBinoculars(g) {
  g.clear();
  g.fillStyle(0x2f7fb5);
  g.fillRoundedRect(4, 12, 11, 8, 2);
  g.fillRoundedRect(17, 12, 11, 8, 2);
  g.fillStyle(0x1b4f73);
  g.fillRoundedRect(6, 14, 7, 4, 1.5);
  g.fillRoundedRect(19, 14, 7, 4, 1.5);
  g.fillStyle(0x2f7fb5);
  g.fillRect(14, 14, 4, 4);
  g.fillStyle(0x2b2b2b);
  g.fillCircle(9.5, 16, 2.5);
  g.fillCircle(22.5, 16, 2.5);
  g.fillStyle(0x8fd8f0, 0.6);
  g.fillCircle(9.5, 16, 1.2);
  g.fillCircle(22.5, 16, 1.2);
}

function drawWindStreak(g) {
  g.clear();
  g.fillStyle(0xffffff, 0.4);
  g.fillRoundedRect(0, 14, 48, 4, 2);
  g.fillStyle(0xffffff, 0.28);
  g.fillRoundedRect(20, 9, 30, 3, 1.5);
}

function drawDustParticle(g) {
  g.clear();
  g.fillStyle(0xd8c9a3, 0.6);
  g.fillCircle(6, 6, 3);
  g.fillStyle(0xcbb77e, 0.5);
  g.fillCircle(3, 3, 2);
  g.fillCircle(9, 8, 1.5);
}

// ---------------------------------------------------------------------
// Wetland wildlife (Prompt 13)
// ---------------------------------------------------------------------
function drawDuck(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 16, 4);
  // webbed feet
  g.fillStyle(0xf4a261);
  g.fillTriangle(11, 27 + dy, 8, 25 + dy, 13, 25 + dy);
  g.fillTriangle(19, 27 + dy, 16, 25 + dy, 21, 25 + dy);
  // body
  g.fillStyle(0x8a7a4c);
  g.fillEllipse(16, 21 + dy, 13, 8);
  // wing
  g.fillStyle(0x6b5d38);
  g.fillEllipse(14, 21 + dy, 6, 4);
  // tail
  g.fillStyle(0x6b5d38);
  g.fillTriangle(25, 19 + dy, 30, 16 + dy, 28, 22 + dy);
  // neck + head
  g.fillStyle(0x1b6b3a);
  g.fillRoundedRect(8, 14 + dy, 4, 8, 2);
  g.fillCircle(7, 13 + dy, 3.6);
  // eye
  g.fillStyle(0xf7f1e3);
  g.fillCircle(6, 12.5 + dy, 1);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(6, 12.5 + dy, 0.5);
  // beak
  g.fillStyle(0xf4a261);
  g.fillTriangle(4, 13.5 + dy, 0, 13 + dy, 4, 15.5 + dy);
}

function drawHeron(g, f) {
  g.clear();
  const dy = f === 1 ? -2 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 10, 3);
  // legs
  g.fillStyle(0xe07830);
  g.fillRect(14, 22 + dy, 1.5, 7);
  g.fillRect(18, 22 + dy, 1.5, 7);
  // body
  g.fillStyle(0x8fa8c8);
  g.fillEllipse(16, 20 + dy, 10, 7);
  // wing
  g.fillStyle(0x6f88a8);
  g.fillEllipse(15, 21 + dy, 6, 4);
  // long neck
  g.fillStyle(0x8fa8c8);
  g.fillRoundedRect(10, 10 + dy, 3, 10, 1.5);
  // head
  g.fillCircle(11, 9 + dy, 2.8);
  // eye
  g.fillStyle(0x1b1b1b);
  g.fillCircle(10, 9 + dy, 0.7);
  // crest
  g.fillStyle(0x4a5a6a);
  g.fillRect(10, 7 + dy, 1.5, 2);
  // long beak
  g.fillStyle(0xf4a261);
  g.fillTriangle(9, 9.5 + dy, 1, 8.8 + dy, 9, 11 + dy);
}

function drawFrog(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 14, 4);
  // back legs
  g.fillStyle(0x3f8f4a);
  g.fillEllipse(9, 24 + dy, 6, 5);
  g.fillEllipse(23, 24 + dy, 6, 5);
  // body
  g.fillStyle(0x4fae5c);
  g.fillEllipse(16, 21 + dy, 13, 10);
  // belly
  g.fillStyle(0xbfe8c0);
  g.fillEllipse(16, 23 + dy, 8, 6);
  // head
  g.fillStyle(0x4fae5c);
  g.fillEllipse(16, 13 + dy, 12, 8);
  // eyes on top
  g.fillStyle(0x4fae5c);
  g.fillCircle(12, 10 + dy, 2.6);
  g.fillCircle(20, 10 + dy, 2.6);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(12, 10 + dy, 1.2);
  g.fillCircle(20, 10 + dy, 1.2);
  // nostrils
  g.fillStyle(0x2f7d3a);
  g.fillCircle(14, 13 + dy, 0.6);
  g.fillCircle(18, 13 + dy, 0.6);
}

function drawDragonfly(g, f) {
  g.clear();
  const dy = f === 1 ? -2 : 0;
  // wings
  g.fillStyle(0x9fd4f0, 0.5);
  g.fillEllipse(12, 13 + dy, 9, 3);
  g.fillEllipse(20, 13 + dy, 9, 3);
  g.fillEllipse(12, 18 + dy, 8, 3);
  g.fillEllipse(20, 18 + dy, 8, 3);
  // tail
  g.fillStyle(0x2f7fb5);
  g.fillRect(15, 18 + dy, 1.5, 9);
  // thorax
  g.fillStyle(0x2f7fb5);
  g.fillEllipse(16, 14 + dy, 2.5, 6);
  // head + eyes
  g.fillStyle(0x4fae6d);
  g.fillCircle(16, 10 + dy, 2.2);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(15, 10 + dy, 0.8);
  g.fillCircle(17, 10 + dy, 0.8);
}

function drawMigratoryBird(g, f) {
  g.clear();
  const flap = f === 1 ? 4 : 0;
  // wings (V shape)
  g.fillStyle(0xd8d2c4);
  g.fillTriangle(8, 20 - flap, 1, 12 - flap, 12, 17);
  g.fillTriangle(24, 20 - flap, 31, 12 - flap, 20, 17);
  g.fillStyle(0x2b2b2b);
  g.fillTriangle(3, 13 - flap, 1, 12 - flap, 6, 16);
  g.fillTriangle(29, 13 - flap, 31, 12 - flap, 26, 16);
  // body
  g.fillStyle(0xf7f1e3);
  g.fillEllipse(16, 22, 8, 4);
  // head + neck
  g.fillStyle(0xf7f1e3);
  g.fillEllipse(13, 18, 3, 5);
  g.fillCircle(12, 16, 2.5);
  // beak
  g.fillStyle(0xf4a261);
  g.fillTriangle(10, 15.5, 6, 15, 10, 17);
  // eye
  g.fillStyle(0x1b1b1b);
  g.fillCircle(11, 15.5, 0.7);
}

// ---------------------------------------------------------------------
// Wetland props & tools (Prompt 13)
// ---------------------------------------------------------------------
function drawFeather(g) {
  g.clear();
  g.fillStyle(0x6f88a8);
  g.fillEllipse(16, 14, 5, 12);
  g.fillEllipse(14, 11, 6, 4);
  g.fillStyle(0x8fa8c8);
  g.fillEllipse(16, 9, 3, 4);
  g.lineStyle(2, 0xf7f1e3, 1);
  g.beginPath();
  g.moveTo(16, 5);
  g.lineTo(16, 25);
  g.strokePath();
}

function drawWaterPurificationKit(g) {
  g.clear();
  g.fillStyle(0x2f7fb5);
  g.fillRoundedRect(12, 5, 8, 14, 3);
  g.fillStyle(0x9fd4f0);
  g.fillRect(14, 8, 4, 8);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 12, 1.5);
  g.fillStyle(0xf7f1e3);
  g.fillRect(13, 3, 6, 2);
  g.fillStyle(0x9fd4f0);
  g.fillEllipse(16, 24, 6, 5);
  g.fillStyle(0xffffff);
  g.fillCircle(16, 24, 2);
}

function drawAquaticPlantKit(g) {
  g.clear();
  g.fillStyle(0x8a5a2b);
  g.fillRoundedRect(11, 20, 10, 8, 2);
  g.fillStyle(0x6b3f1d);
  g.fillRect(11, 24, 10, 2);
  g.fillStyle(0x4a2f1b);
  g.fillRect(12, 20, 8, 3);
  g.fillStyle(0x3f8f4a);
  g.fillEllipse(16, 16, 7, 3);
  g.fillEllipse(16, 14, 5, 3);
  g.fillStyle(0xff9fd0);
  g.fillCircle(16, 12, 2.2);
  g.fillStyle(0xf2d53f);
  g.fillCircle(16, 12, 1);
}

function drawWildlifeCamera(g) {
  g.clear();
  g.fillStyle(0x2b2b2b);
  g.fillRoundedRect(6, 13, 16, 10, 3);
  g.fillStyle(0x4a4a4a);
  g.fillRoundedRect(20, 16, 10, 4, 2);
  g.fillStyle(0x2f7fb5);
  g.fillCircle(30, 18, 1.8);
  g.fillStyle(0x4a4a4a);
  g.fillRoundedRect(10, 10, 7, 4, 2);
  g.fillStyle(0xd94f4f);
  g.fillCircle(9, 11, 1.2);
  g.fillStyle(0x9fd4f0, 0.7);
  g.fillCircle(24, 18, 2.4);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(24, 18, 1.4);
}

function drawBoardwalk(g) {
  g.clear();
  g.fillStyle(0x8a5a2b);
  g.fillRect(2, 10, 28, 5);
  g.fillRect(2, 18, 28, 5);
  g.fillStyle(0x6b3f1d);
  g.fillRect(2, 10, 28, 1.5);
  g.fillRect(2, 18, 28, 1.5);
  g.fillStyle(0x7a4d25);
  g.fillRect(6, 10, 2, 13);
  g.fillRect(15, 10, 2, 13);
  g.fillRect(24, 10, 2, 13);
  g.fillStyle(0x5a3418);
  g.fillRect(4, 25, 3, 6);
  g.fillRect(25, 25, 3, 6);
}

// ---------------------------------------------------------------------
// Mountain wildlife (Prompt 14)
// ---------------------------------------------------------------------
function drawEagle(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 16, 3.5);
  // spread wings
  g.fillStyle(0x6b4a2a);
  g.fillTriangle(16, 16 + dy, 2, 9 + dy, 8, 18 + dy);
  g.fillTriangle(16, 16 + dy, 30, 9 + dy, 24, 18 + dy);
  g.fillStyle(0x8a5a2b);
  g.fillTriangle(14, 17 + dy, 5, 13 + dy, 10, 18 + dy);
  g.fillTriangle(18, 17 + dy, 27, 13 + dy, 22, 18 + dy);
  // body
  g.fillStyle(0x7a4a2a);
  g.fillEllipse(16, 18 + dy, 7, 6);
  // tail
  g.fillStyle(0x5a3a1c);
  g.fillTriangle(16, 24 + dy, 13, 28 + dy, 19, 28 + dy);
  // white head
  g.fillStyle(0xf7f1e3);
  g.fillCircle(16, 11 + dy, 3.6);
  // golden beak
  g.fillStyle(0xf2d53f);
  g.fillTriangle(16, 9 + dy, 19, 10 + dy, 16, 11.5 + dy);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(15, 10.5 + dy, 0.8);
}

function drawMountainGoat(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 18, 4);
  // body
  g.fillStyle(0xd8d2c4);
  g.fillEllipse(16, 22 + dy, 15, 9);
  // legs
  g.fillStyle(0xa9a294);
  g.fillRect(11, 25 + dy, 2.5, 4);
  g.fillRect(19, 25 + dy, 2.5, 4);
  // neck + head
  g.fillStyle(0xd8d2c4);
  g.fillRoundedRect(11, 12 + dy, 5, 10, 2);
  g.fillEllipse(13, 12 + dy, 6, 5);
  // back-curving horns
  g.fillStyle(0x5a5a5a);
  g.fillTriangle(10, 11 + dy, 7, 5 + dy, 12, 9 + dy);
  g.fillTriangle(15, 11 + dy, 18, 5 + dy, 14, 9 + dy);
  // beard
  g.fillStyle(0xb0a897);
  g.fillTriangle(13, 15 + dy, 15, 15 + dy, 14, 19 + dy);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(11, 11 + dy, 1);
  g.fillStyle(0xf7f1e3);
  g.fillCircle(10, 11 + dy, 0.5);
}

function drawOwl(g, f) {
  g.clear();
  const dy = f === 1 ? -1 : 0;
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(16, 29, 16, 4);
  // body
  g.fillStyle(0x8a6a4a);
  g.fillEllipse(16, 20 + dy, 12, 10);
  // wings
  g.fillStyle(0x6b4a2a);
  g.fillEllipse(11, 21 + dy, 5, 8);
  g.fillEllipse(21, 21 + dy, 5, 8);
  // belly
  g.fillStyle(0xd8cbb0);
  g.fillEllipse(16, 23 + dy, 7, 6);
  // feet
  g.fillStyle(0xf2a13f);
  g.fillRect(13, 27 + dy, 2, 2);
  g.fillRect(18, 27 + dy, 2, 2);
  // head
  g.fillStyle(0x8a6a4a);
  g.fillCircle(16, 11 + dy, 7);
  // ear tufts
  g.fillTriangle(11, 8 + dy, 10, 3 + dy, 14, 7 + dy);
  g.fillTriangle(21, 8 + dy, 22, 3 + dy, 18, 7 + dy);
  // pale face discs
  g.fillStyle(0xd8cbb0);
  g.fillEllipse(13, 12 + dy, 4.5, 4);
  g.fillEllipse(19, 12 + dy, 4.5, 4);
  // big golden eyes
  g.fillStyle(0xf2d53f);
  g.fillCircle(13, 12 + dy, 2.2);
  g.fillCircle(19, 12 + dy, 2.2);
  g.fillStyle(0x1b1b1b);
  g.fillCircle(13, 12 + dy, 1.1);
  g.fillCircle(19, 12 + dy, 1.1);
  // beak
  g.fillStyle(0xf2a13f);
  g.fillTriangle(15, 14 + dy, 17, 14 + dy, 16, 16 + dy);
}

// ---------------------------------------------------------------------
// Mountain props (Prompt 14)
// ---------------------------------------------------------------------
function drawWaterfall(g) {
  g.clear();
  // rock cap
  g.fillStyle(0x8b8f96);
  g.fillRoundedRect(2, 10, 44, 6, 3);
  g.fillStyle(0x6b6f76);
  g.fillRect(2, 14, 44, 10);
  g.fillStyle(0x5a5e64);
  g.fillRect(0, 22, 8, 42);
  g.fillRect(40, 22, 8, 42);
  // falling water
  g.fillStyle(0x9fd4f0, 0.9);
  g.fillRect(10, 20, 8, 40);
  g.fillRect(26, 22, 8, 38);
  g.fillStyle(0xffffff, 0.85);
  g.fillRect(13, 24, 2, 36);
  g.fillRect(28, 26, 2, 34);
  // splash pools
  g.fillStyle(0x5b8fc9, 0.7);
  g.fillEllipse(16, 60, 14, 4);
  g.fillEllipse(32, 60, 14, 4);
}

function drawCave(g) {
  g.clear();
  g.fillStyle(0x6b6f76);
  g.fillRoundedRect(2, 6, 44, 34, 6);
  g.fillStyle(0x7a7e85);
  g.fillEllipse(8, 8, 10, 6);
  g.fillEllipse(40, 10, 10, 6);
  // dark entrance arch
  g.fillStyle(0x1b1b1b);
  g.fillEllipse(24, 34, 14, 18);
  g.fillRect(10, 30, 28, 10);
  // stalactites
  g.fillStyle(0x4a4e55);
  g.fillTriangle(17, 18, 20, 28, 24, 18);
  g.fillTriangle(28, 19, 30, 26, 33, 19);
  // warm glow inside
  g.fillStyle(0xf4a261, 0.6);
  g.fillCircle(24, 34, 6);
}

function drawBridge(g) {
  g.clear();
  // rope rails (slight sag) - approximate the quadratic curve with segments,
  // since the bundled Phaser build has no quadraticCurveTo.
  const sagRail = (y0, cy) => {
    g.beginPath();
    g.moveTo(4, y0);
    for (let t = 0.1; t <= 1.0001; t += 0.1) {
      const u = 1 - t;
      const x = u * u * 4 + 2 * u * t * 32 + t * t * 60;
      const y = u * u * y0 + 2 * u * t * cy + t * t * y0;
      g.lineTo(x, y);
    }
    g.strokePath();
  };
  g.lineStyle(2, 0x8a5a2b, 1);
  sagRail(8, 4);
  sagRail(24, 20);
  // planks
  g.fillStyle(0x8a5a2b);
  for (let x = 8; x < 60; x += 8) {
    g.fillRect(x, 12, 5, 10);
  }
  g.fillStyle(0xa06a35);
  g.fillRect(10, 13, 3, 8);
  g.fillRect(18, 12.5, 3, 9);
  g.fillRect(26, 13, 3, 8);
  // posts
  g.fillStyle(0x6b3f1d);
  g.fillRect(5, 6, 3, 20);
  g.fillRect(56, 6, 3, 20);
}

function drawEroded(g) {
  g.clear();
  // bare earth slope
  g.fillStyle(0x9a6a3a);
  g.fillEllipse(16, 26, 20, 12);
  g.fillStyle(0xb07d47);
  g.fillEllipse(14, 22, 10, 6);
  g.fillStyle(0x8a5a2b);
  g.fillTriangle(10, 22, 5, 12, 16, 20);
  g.fillTriangle(22, 23, 27, 14, 16, 20);
  // cracks
  g.lineStyle(1.5, 0x6b3f1d, 1);
  g.beginPath();
  g.moveTo(12, 18);
  g.lineTo(14, 24);
  g.lineTo(12, 28);
  g.strokePath();
  g.beginPath();
  g.moveTo(20, 18);
  g.lineTo(19, 23);
  g.lineTo(22, 28);
  g.strokePath();
  // warning triangle
  g.fillStyle(0xd94f4f, 0.9);
  g.fillTriangle(16, 7, 12, 14, 20, 14);
  g.fillStyle(0xf7f1e3);
  g.fillRect(15, 9, 2, 3);
  g.fillRect(15, 13, 2, 1);
}

function drawSlopeRestored(g) {
  g.clear();
  // green slope
  g.fillStyle(0x6fae3f);
  g.fillEllipse(16, 26, 20, 12);
  g.fillStyle(0x8fbf5f);
  g.fillEllipse(12, 22, 8, 5);
  g.fillEllipse(20, 23, 8, 5);
  // sapling
  g.fillStyle(0x6b3f1d);
  g.fillRect(15, 14, 2, 7);
  g.fillStyle(0x2e8b57);
  g.fillEllipse(13, 12, 6, 3.5);
  g.fillEllipse(19, 12, 6, 3.5);
  g.fillStyle(0x4fae6d);
  g.fillCircle(16, 11, 3);
  // health sparkle
  g.fillStyle(0xff9fd0, 0.9);
  g.fillCircle(26, 26, 2);
}

function drawErosionControlKit(g) {
  g.clear();
  // rolled erosion mat
  g.fillStyle(0x9a6a3a);
  g.fillEllipse(16, 22, 16, 6);
  g.fillStyle(0xb07d47);
  g.fillEllipse(16, 20, 12, 4);
  g.fillStyle(0x8a5a2b);
  g.fillRect(16, 20, 1.5, 4);
  // stakes
  g.fillStyle(0x6b3f1d);
  g.fillRect(9, 8, 2, 8);
  g.fillRect(21, 8, 2, 8);
  g.fillStyle(0x8a5a2b);
  g.fillRect(8, 7, 4, 2);
  g.fillRect(20, 7, 4, 2);
  // seed sprout on top
  g.fillStyle(0x6fae3f);
  g.fillEllipse(16, 9, 4, 2);
  g.fillStyle(0x8fbf5f);
  g.fillCircle(16, 8, 1.5);
}

function drawMountainRescueKit(g) {
  g.clear();
  // backpack body
  g.fillStyle(0x4a7d3a);
  g.fillRoundedRect(9, 14, 14, 12, 3);
  g.fillStyle(0x3a6b2e);
  g.fillRect(9, 14, 14, 3);
  // first-aid cross
  g.fillStyle(0xf7f1e3);
  g.fillRect(13, 16, 2, 5);
  g.fillRect(12, 17.5, 4, 2);
  // rope coil
  g.fillStyle(0xd8cbb0);
  g.fillCircle(24, 12, 3);
  g.fillStyle(0xb8a888);
  g.fillCircle(24, 12, 1.5);
  // warm blanket roll
  g.fillStyle(0xd94f4f);
  g.fillRoundedRect(8, 26, 16, 3, 1);
  // climbing pick
  g.fillStyle(0x7a7e85);
  g.fillTriangle(16, 6, 20, 2, 21, 6);
  g.fillStyle(0x5a5e64);
  g.fillRect(18, 5, 2, 4);
}

function drawSurveyDrone(g) {
  g.clear();
  // body
  g.fillStyle(0x2b2b2b);
  g.fillRoundedRect(10, 13, 12, 7, 2);
  // camera lens
  g.fillStyle(0x2f7fb5);
  g.fillCircle(16, 16, 2);
  g.fillStyle(0x9fd4f0);
  g.fillCircle(16, 16, 1);
  // green status light
  g.fillStyle(0x7cc98a);
  g.fillCircle(16, 12, 1);
  // legs
  g.fillStyle(0x4a4a4a);
  g.fillRect(9, 11, 3, 4);
  g.fillRect(20, 11, 3, 4);
  // arms
  g.fillStyle(0x6b6f76);
  g.fillRect(5, 8, 3, 4);
  g.fillRect(24, 8, 3, 4);
  g.fillRect(12, 7, 3, 3);
  g.fillRect(17, 7, 3, 3);
  // rotors
  g.fillStyle(0x2f7fb5, 0.7);
  g.fillEllipse(7, 6, 6, 2.5);
  g.fillEllipse(25, 6, 6, 2.5);
  g.fillStyle(0x8fb5c9, 0.6);
  g.fillEllipse(7, 5.5, 3, 1.5);
  g.fillEllipse(25, 5.5, 3, 1.5);
}

function drawOverlook(g) {
  g.clear();
  // rock outcrop
  g.fillStyle(0x6b6f76);
  g.fillEllipse(16, 24, 18, 8);
  g.fillStyle(0x8b8f96);
  g.fillRoundedRect(4, 16, 24, 8, 3);
  g.fillStyle(0x5a5e64);
  g.fillTriangle(6, 20, 2, 12, 12, 16);
  g.fillTriangle(26, 20, 30, 12, 20, 16);
  // flag post + green banner
  g.fillStyle(0x6b3f1d);
  g.fillRect(23, 5, 2.5, 12);
  g.fillStyle(0x7cc98a);
  g.fillTriangle(25, 5, 25, 10, 30, 7.5);
}

function drawMineral(g) {
  g.clear();
  // grey rock
  g.fillStyle(0x6b6f76);
  g.fillEllipse(16, 22, 12, 8);
  g.fillStyle(0x8b8f96);
  g.fillTriangle(10, 22, 16, 10, 22, 22);
  // sparkly crystals
  g.fillStyle(0x9bd64f, 0.9);
  g.fillTriangle(14, 18, 16, 14, 18, 18);
  g.fillStyle(0xf2d53f, 0.9);
  g.fillCircle(17, 16, 1.5);
  g.fillStyle(0xffffff, 0.8);
  g.fillCircle(14, 20, 1);
}

function drawMist(g) {
  g.clear();
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(0, 12, 56, 8, 4);
  g.fillStyle(0xffffff, 0.22);
  g.fillRoundedRect(14, 6, 40, 6, 3);
  g.fillRoundedRect(8, 22, 44, 5, 2.5);
}

function drawBlockedChannel(g) {
  g.clear();
  g.fillStyle(0x4a8f9c, 0.7);
  g.fillEllipse(16, 22, 20, 7);
  g.fillStyle(0x6b3f1d);
  g.fillEllipse(16, 14, 16, 5);
  g.fillStyle(0x8a5a2b);
  g.fillEllipse(12, 18, 9, 3.5);
  g.fillEllipse(20, 18, 9, 3.5);
  g.fillStyle(0x5a3418);
  g.fillCircle(13, 13, 2);
  g.fillCircle(22, 13, 2);
  g.fillStyle(0xffffff, 0.5);
  g.fillEllipse(16, 24, 10, 2);
}

// ---------------------------------------------------------------------
// Ground tiles (one draw function per theme per index)
// ---------------------------------------------------------------------
function tileBase(g, color, color2) {
  g.fillStyle(color);
  g.fillRect(0, 0, 32, 32);
  g.fillStyle(color2, 0.5);
  g.fillRect(6, 9, 3, 2);
  g.fillRect(20, 4, 2, 2);
  g.fillRect(13, 22, 4, 2);
  g.fillRect(27, 18, 2, 3);
}

function tileWater(g, color, color2) {
  g.fillStyle(color);
  g.fillRect(0, 0, 32, 32);
  g.fillStyle(color2, 0.6);
  g.fillEllipse(10, 10, 12, 3);
  g.fillEllipse(22, 20, 14, 3);
  g.fillEllipse(8, 27, 9, 2);
}

function tileBank(g, soil, rim) {
  g.fillStyle(soil);
  g.fillRect(0, 18, 32, 14);
  g.fillStyle(rim);
  g.fillRect(0, 18, 32, 3);
  // few pebbles
  g.fillStyle(0xffffff, 0.25);
  g.fillCircle(8, 24, 1.5);
  g.fillCircle(22, 27, 1.5);
}

function tilePath(g, soil, soil2) {
  g.fillStyle(soil);
  g.fillRect(0, 0, 32, 32);
  g.fillStyle(soil2, 0.5);
  g.fillEllipse(8, 8, 6, 2);
  g.fillEllipse(20, 20, 8, 2);
  g.fillEllipse(14, 28, 5, 2);
}

function tileSolid(g, color1, color2) {
  g.fillStyle(color1);
  g.fillRect(0, 0, 32, 32);
  g.fillStyle(color2, 0.9);
  g.fillCircle(8, 20, 7);
  g.fillCircle(22, 18, 8);
  g.fillCircle(16, 12, 7);
}

const THEMES = {
  forest: {
    tiles: [
      (g) => tileBase(g, 0x4f9e5c, 0x3d7d49),
      (g) => tileBase(g, 0x57a864, 0x3d7d49),
      (g) => tileWater(g, 0x3f9fd0, 0x7fd0ec),
      (g) => tileBank(g, 0x9c7a46, 0xb99a63),
      (g) => tilePath(g, 0x9c7a46, 0x7d5e34),
      (g) => tileSolid(g, 0x2e6b3a, 0x3d8a52),
      (g) => { tileBase(g, 0x57a864, 0x3d7d49); g.fillStyle(0xf4a261); g.fillCircle(8, 20, 2); g.fillStyle(0xf2d53f); g.fillCircle(22, 12, 2); g.fillStyle(0xd94f4f); g.fillCircle(18, 26, 2); },
    ],
  },
  ocean: {
    tiles: [
      (g) => tileBase(g, 0xe7d7a1, 0xd4c287),
      (g) => tileBase(g, 0xedddaa, 0xd4c287),
      (g) => tileWater(g, 0x2f9ed6, 0x8fd8f0),
      (g) => tileBank(g, 0xcbb77e, 0xddc996),
      (g) => tilePath(g, 0xcdb27c, 0xb2945f),
      (g) => tileSolid(g, 0x9aa0a8, 0xb9c0c9),
      (g) => { tileBase(g, 0xedddaa, 0xd4c287); g.fillStyle(0xf4a261); g.fillTriangle(16, 8, 12, 19, 20, 19); g.fillStyle(0xd97b2e); g.fillCircle(16, 16, 1.5); },
    ],
  },
  grassland: {
    tiles: [
      (g) => tileBase(g, 0xa8c763, 0x8cab48),
      (g) => tileBase(g, 0xb2d16c, 0x8cab48),
      (g) => tileWater(g, 0x58a8c9, 0xa8dcf0),
      (g) => tileBank(g, 0xa58a4a, 0xbfa45e),
      (g) => tilePath(g, 0xb09552, 0x8f7438),
      (g) => tileSolid(g, 0x8d8d92, 0xaaaab0),
      (g) => { tileBase(g, 0xb2d16c, 0x8cab48); g.fillStyle(0xffffff); g.fillCircle(10, 18, 2); g.fillStyle(0xf2d53f); g.fillCircle(10, 18, 1); g.fillStyle(0xffffff); g.fillCircle(22, 12, 2); g.fillStyle(0xf2d53f); g.fillCircle(22, 12, 1); },
    ],
  },
  wetland: {
    tiles: [
      (g) => tileBase(g, 0x8a9a55, 0x6f7f42),
      (g) => tileBase(g, 0x96a85e, 0x6f7f42),
      (g) => tileWater(g, 0x4a8f9c, 0x8cc9d4),
      (g) => tileBank(g, 0x7a6744, 0x96815a),
      (g) => tilePath(g, 0x8a7a4c, 0x6f6038),
      (g) => tileSolid(g, 0x3f6d27, 0x4c7a2c),
      (g) => { tileBase(g, 0x96a85e, 0x6f7f42); g.fillStyle(0x3f7d3a); g.fillEllipse(16, 20, 12, 5); g.fillStyle(0xff9fd0); g.fillCircle(16, 18, 2); },
    ],
  },
  mountain: {
    tiles: [
      (g) => tileBase(g, 0x9aa5a0, 0x828d88),
      (g) => tileBase(g, 0xa6b1ac, 0x828d88),
      (g) => tileWater(g, 0x6fb0d4, 0xc8e6f5),
      (g) => tileBank(g, 0x8d8d92, 0xa8a8ae),
      (g) => tilePath(g, 0x7f8387, 0x666b70),
      (g) => tileSolid(g, 0x70747a, 0x8d9196),
      (g) => { tileBase(g, 0xa6b1ac, 0x828d88); g.fillStyle(0xffffff, 0.8); g.fillCircle(8, 12, 3); g.fillCircle(20, 24, 3); g.fillStyle(0xd94f4f); g.fillCircle(14, 20, 1.5); },
    ],
  },
};

// ---------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------
export default class TextureFactory {
  /**
   * Generate every texture used by the game.
   * Call once from the Boot scene before starting the menu.
   */
  static generateAll(scene) {
    // ----- Tilesets ----------------------------------------------------
    for (const [theme, conf] of Object.entries(THEMES)) {
      tileset(scene, `tiles_${theme}`, conf.tiles);
    }

    // ----- Player ------------------------------------------------------
    if (scene.textures.exists("player_photo")) {
      const img = scene.textures.get("player_photo").getSourceImage();
      const rect = detectFaceRect(img, img.width, img.height);
      if (rect) {
        photoPlayerFrames(scene, rect);
      } else {
        console.warn("[Ecosystem Adventure] No face found in character.jpg — using the procedural player.");
        tex(scene, "player_0", 32, 32, (g) => drawPlayer(g, 0));
        tex(scene, "player_1", 32, 32, (g) => drawPlayer(g, 1));
        tex(scene, "player_2", 32, 32, (g) => drawPlayer(g, 2));
        tex(scene, "player_3", 32, 32, (g) => drawPlayer(g, 3));
        tex(scene, "player_idle_1", 32, 32, (g) => {
          g.translateCanvas(0, 1);
          drawPlayer(g, 0);
        });
      }
    } else {
      for (let f = 0; f < 4; f++) {
        tex(scene, `player_${f}`, 32, 32, (g) => drawPlayer(g, f));
      }
      // Idle frame variant: the standing pose shifted 1px down for a subtle bob.
      tex(scene, "player_idle_1", 32, 32, (g) => {
        g.translateCanvas(0, 1);
        drawPlayer(g, 0);
      });
    }

    // ----- Enemies / hazards ------------------------------------------
    for (let f = 0; f < 2; f++) {
      tex(scene, `logger_${f}`, 32, 32, (g) => drawLogger(g, f === 1));
      tex(scene, `miner_${f}`, 32, 32, (g) => drawMiner(g, f === 1));
    }
    tex(scene, "cloud", 32, 32, drawCloud);
    tex(scene, "oilspill", 32, 32, drawOil);
    tex(scene, "plasticheap", 32, 32, drawPlasticHeap);
    for (let f = 0; f < 3; f++) tex(scene, `fire_${f}`, 32, 32, (g) => drawFire(g, f));
    tex(scene, "toxic", 32, 32, drawToxic);
    tex(scene, "vine_enemy", 32, 32, drawVine);
    tex(scene, "invasive", 32, 32, drawInvasive);
    // Icon aliases used by HUD / achievements
    tex(scene, "vine", 32, 32, drawVine);
    tex(scene, "grass", 32, 32, (g) => drawNativeGrass(g, true));
    tex(scene, "sapling", 32, 32, (g) => {
      g.clear();
      g.fillStyle(0x6b3f1d);
      g.fillRect(15, 18, 2, 9);
      g.fillStyle(0x4fae6d);
      g.fillEllipse(13, 16, 8, 5);
      g.fillEllipse(19, 16, 8, 5);
      g.fillEllipse(16, 13, 7, 5);
    });
    tex(scene, "quiz", 32, 32, (g) => {
      g.clear();
      g.fillStyle(0x2f7fb5);
      g.fillRoundedRect(9, 6, 14, 20, 2);
      g.fillStyle(0xf7f1e3);
      g.fillRect(11, 8, 10, 3);
      g.fillRect(11, 13, 10, 2);
      g.fillRect(11, 17, 10, 2);
      g.fillStyle(0xf2d53f);
      g.fillCircle(16, 21, 1.5);
    });

    // ----- Animals -----------------------------------------------------
    const animals = { fox: drawFox, turtle: drawTurtle, deer: drawDeer, bird: drawBird, lynx: drawLynx, rabbit: drawRabbit, bison: drawBison };
    for (const [name, fn] of Object.entries(animals)) {
      for (let f = 0; f < 2; f++) tex(scene, `${name}_${f}`, 32, 32, (g) => fn(g, f));
    }
    // Ocean ambient life
    for (const [name, fn] of Object.entries({ fish: drawFish, seabird: drawSeabird, crab: drawCrab })) {
      for (let f = 0; f < 2; f++) tex(scene, `${name}_${f}`, 32, 32, (g) => fn(g, f));
    }
    // Grassland ambient life (butterflies flutter, single frame + flips via scale)
    tex(scene, "butterfly", 32, 32, (g) => drawButterfly(g, 0));
    // Single-frame aliases used when an animal is freed from a cage
    // (the rescue system references these keys directly).
    for (const name of Object.keys(animals)) tex(scene, name, 32, 32, (g) => animals[name](g, 0));
    tex(scene, "fish", 32, 32, (g) => drawFish(g, 0));
    tex(scene, "seabird", 32, 32, (g) => drawSeabird(g, 0));
    tex(scene, "crab", 32, 32, (g) => drawCrab(g, 0));

    // ----- Cages -------------------------------------------------------
    const cageAnimals = {
      cage_fox: (g) => drawCageAnimal(g, (gg) => { drawFox(gg, 0); }),
      cage_turtle: (g) => drawCageAnimal(g, (gg) => { drawTurtle(gg, 0); }),
      cage_deer: (g) => drawCageAnimal(g, (gg) => { drawDeer(gg, 0); }),
      cage_bird: (g) => drawCageAnimal(g, (gg) => { drawBird(gg, 0); }),
      cage_lynx: (g) => drawCageAnimal(g, (gg) => { drawLynx(gg, 0); }),
      cage_rabbit: (g) => drawCageAnimal(g, (gg) => { drawRabbit(gg, 0); }),
      cage_fish: (g) => drawCageAnimal(g, (gg) => { drawFish(gg, 0); }),
      cage_seabird: (g) => drawCageAnimal(g, (gg) => { drawSeabird(gg, 0); }),
    };
    for (const [name, fn] of Object.entries(cageAnimals)) {
      tex(scene, name, 32, 32, fn);
    }

    // ----- Plants ------------------------------------------------------
    tex(scene, "sprout", 32, 32, (g) => drawSprout(g, 0x6fae3f));
    tex(scene, "tree", 32, 32, (g) => drawTree(g, false));
    tex(scene, "tree_tall", 32, 32, (g) => drawTree(g, true));
    tex(scene, "pine", 32, 32, drawPine);
    tex(scene, "coral", 32, 32, (g) => drawCoral(g, true));
    tex(scene, "coral_sprout", 32, 32, (g) => drawCoral(g, false));
    tex(scene, "grass_plant", 32, 32, (g) => drawNativeGrass(g, true));
    tex(scene, "grass_sprout", 32, 32, (g) => drawNativeGrass(g, false));
    tex(scene, "lily", 32, 32, (g) => drawLily(g, true));
    tex(scene, "lily_sprout", 32, 32, (g) => drawLily(g, false));
    tex(scene, "cattail", 32, 32, drawCattail);
    tex(scene, "drill", 32, 32, drawDrill);
    tex(scene, "polluted", 32, 32, drawPolluted);

    // ----- Collectibles ------------------------------------------------
    tex(scene, "plastic", 32, 32, drawPlasticBottle);
    tex(scene, "bag", 32, 32, drawPlasticBag);
    tex(scene, "ring", 32, 32, drawRing);
    tex(scene, "glass", 32, 32, drawGlassBottle);
    tex(scene, "paper", 32, 32, drawPaper);
    tex(scene, "metal", 32, 32, drawMetalCan);
    tex(scene, "seed", 32, 32, drawSeed);
    tex(scene, "droplet", 32, 32, drawDroplet);
    tex(scene, "firstaid", 32, 32, drawFirstAid);
    tex(scene, "kit", 32, 32, drawKit);
    tex(scene, "eco_coin", 32, 32, drawCoin);
    tex(scene, "eco_book", 32, 32, drawBook);
    tex(scene, "water_bucket", 32, 32, drawWaterBucket);

    // ----- Ocean tools & collectibles (Prompt 11) ----------------------
    tex(scene, "coral_kit", 32, 32, drawCoralKit);
    tex(scene, "marine_kit", 32, 32, drawMarineKit);
    tex(scene, "comm_device", 32, 32, drawCommDevice);
    tex(scene, "radio", 32, 32, drawRadio);
    tex(scene, "journal", 32, 32, drawJournal);
    tex(scene, "photo", 32, 32, drawPhoto);

    // ----- Grassland tools & props (Prompt 12) -------------------------
    tex(scene, "native_plant_kit", 32, 32, drawNativePlantKit);
    tex(scene, "habitat_repair_kit", 32, 32, drawHabitatRepairKit);
    tex(scene, "binoculars", 32, 32, drawBinoculars);
    tex(scene, "tallgrass", 32, 32, drawTallGrass);
    tex(scene, "nest", 32, 32, (g) => drawNest(g, false));
    tex(scene, "nest_broken", 32, 32, (g) => drawNest(g, true));
    tex(scene, "burrow", 32, 32, (g) => drawBurrow(g, false));
    tex(scene, "burrow_collapsed", 32, 32, (g) => drawBurrow(g, true));
    tex(scene, "tower", 32, 32, drawTower);
    tex(scene, "fence", 32, 32, drawFence);
    tex(scene, "tracks", 32, 32, drawTracks);
    tex(scene, "plant_sample", 32, 32, drawPlantSample);

    // ----- Wetland wildlife & props (Prompt 13) -----------------------
    const wetlandAnimals = { duck: drawDuck, heron: drawHeron, frog: drawFrog, dragonfly: drawDragonfly, migratory_bird: drawMigratoryBird };
    for (const [name, fn] of Object.entries(wetlandAnimals)) {
      for (let f = 0; f < 2; f++) tex(scene, `${name}_${f}`, 32, 32, (g) => fn(g, f));
    }
    // Single-frame aliases used when an animal is freed from a cage.
    for (const name of Object.keys(wetlandAnimals)) tex(scene, name, 32, 32, (g) => wetlandAnimals[name](g, 0));
    tex(scene, "cage_frog", 32, 32, (g) => drawCageAnimal(g, (gg) => { drawFrog(gg, 0); }));
    tex(scene, "water_purification_kit", 32, 32, drawWaterPurificationKit);
    tex(scene, "aquatic_plant_kit", 32, 32, drawAquaticPlantKit);
    tex(scene, "wildlife_observation_camera", 32, 32, drawWildlifeCamera);
    tex(scene, "feather", 32, 32, drawFeather);
    tex(scene, "boardwalk", 32, 32, drawBoardwalk);
    tex(scene, "mist", 64, 32, drawMist);
    tex(scene, "blocked_channel", 32, 32, drawBlockedChannel);

    // ----- Mountain wildlife & props (Prompt 14) -----------------------
    const mountainAnimals = { eagle: drawEagle, mountain_goat: drawMountainGoat, owl: drawOwl };
    for (const [name, fn] of Object.entries(mountainAnimals)) {
      for (let f = 0; f < 2; f++) tex(scene, `${name}_${f}`, 32, 32, (g) => fn(g, f));
    }
    // Single-frame aliases used when an animal is freed from a cage.
    for (const name of Object.keys(mountainAnimals)) tex(scene, name, 32, 32, (g) => mountainAnimals[name](g, 0));
    tex(scene, "cage_eagle", 32, 32, (g) => drawCageAnimal(g, (gg) => { drawEagle(gg, 0); }));
    tex(scene, "cage_goat", 32, 32, (g) => drawCageAnimal(g, (gg) => { drawMountainGoat(gg, 0); }));
    tex(scene, "cage_owl", 32, 32, (g) => drawCageAnimal(g, (gg) => { drawOwl(gg, 0); }));
    tex(scene, "waterfall", 48, 64, drawWaterfall);
    tex(scene, "cave", 48, 40, drawCave);
    tex(scene, "bridge", 64, 32, drawBridge);
    tex(scene, "eroded", 32, 32, drawEroded);
    tex(scene, "slope_restored", 32, 32, drawSlopeRestored);
    tex(scene, "overlook", 32, 32, drawOverlook);
    tex(scene, "mineral", 32, 32, drawMineral);
    tex(scene, "erosion_control_kit", 32, 32, drawErosionControlKit);
    tex(scene, "mountain_rescue_kit", 32, 32, drawMountainRescueKit);
    tex(scene, "environmental_survey_drone", 32, 32, drawSurveyDrone);

    // ----- Interactable props (Prompt 8) --------------------------------
    tex(scene, "sign", 32, 32, drawSign);
    tex(scene, "bin", 32, 32, drawBin);
    tex(scene, "chest", 32, 32, (g) => drawChest(g, false));
    tex(scene, "chest_open", 32, 32, (g) => drawChest(g, true));
    tex(scene, "interact_icon", 32, 32, drawInteractIcon);

    // ----- Decor -------------------------------------------------------
    tex(scene, "rock", 32, 32, drawRock);
    tex(scene, "bush", 32, 32, drawBush);
    tex(scene, "flower1", 32, 32, (g) => drawFlower(g, 0xd94f4f));
    tex(scene, "flower2", 32, 32, (g) => drawFlower(g, 0xf2d53f));
    tex(scene, "reeds", 32, 32, drawReeds);
    tex(scene, "grass_clump", 32, 32, drawGrassClump);
    tex(scene, "mushroom", 32, 32, drawMushroom);
    tex(scene, "shell", 32, 32, drawShell);
    tex(scene, "starfish", 32, 32, drawStarfish);

    // ----- NPCs --------------------------------------------------------
    tex(scene, "npc_rosa", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0x2e8b57, shirt: 0x3a8c3f, hair: 0x5a3a1e, hairColor: 0x5a3a1e, face: 0xf2c894 }));
    tex(scene, "npc_coral", 32, 32, (g) => drawNpc(g, { hat: "captain", hatColor: 0x2f7fb5, shirt: 0x2f7fb5, hair: 0x2b2b2b, hairColor: 0x2b2b2b, face: 0xf2c894, accessory: "glasses" }));
    tex(scene, "npc_sam", 32, 32, (g) => drawNpc(g, { hat: "cowboy", hatColor: 0x8a5a2b, shirt: 0xf4a261, hair: 0x2b2b2b, hairColor: 0x2b2b2b, face: 0xe8b58a }));
    tex(scene, "npc_wren", 32, 32, (g) => { drawBird(g, 0); });
    tex(scene, "npc_oak", 32, 32, drawWiseTree);
    tex(scene, "npc_farmer", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0xd9b45c, shirt: 0x3a8c3f, hair: 0x5a3a1e, hairColor: 0x5a3a1e, face: 0xe8b58a }));
    tex(scene, "npc_guide", 32, 32, (g) => drawNpc(g, { hat: "cowboy", hatColor: 0x4a7d3a, shirt: 0xf2d53f, hair: 0x4a2f1b, hairColor: 0x4a2f1b, face: 0xf2c894 }));
    tex(scene, "npc_biologist", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0x2f7fb5, shirt: 0xf7f1e3, hair: 0x8a5a2b, hairColor: 0x8a5a2b, face: 0xf2c894, accessory: "glasses" }));
    tex(scene, "npc_researcher", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0x4a7d3a, shirt: 0xf7f1e3, hair: 0x2b2b2b, hairColor: 0x2b2b2b, face: 0xf2c894, accessory: "glasses" }));
    tex(scene, "npc_lifeguard", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0xd94f4f, shirt: 0xd94f4f, hair: 0x2b2b2b, hairColor: 0x2b2b2b, face: 0xe8b58a }));
    tex(scene, "npc_fisher", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0x2e7d52, shirt: 0x2f7fb5, hair: 0x5a3a1e, hairColor: 0x5a3a1e, face: 0xe8b58a }));
    tex(scene, "npc_volunteer", 32, 32, (g) => drawNpc(g, { hat: "flat", hatColor: 0x3a8c3f, shirt: 0x7cc98a, hair: 0x4a2f1b, hairColor: 0x4a2f1b, face: 0xf2c894 }));

    // ----- Story portraits (2 talk frames each) -------------------------
    for (const talk of [false, true]) {
      tex(scene, `portrait_ranger_${talk ? 1 : 0}`, 128, 128, (g) => drawPortraitRanger(g, talk));
      tex(scene, `portrait_earth_${talk ? 1 : 0}`, 128, 128, (g) => drawPortraitEarth(g, talk));
    }

    // ----- UI / misc ---------------------------------------------------
    tex(scene, "sparkle", 32, 32, drawSparkle);
    tex(scene, "heart", 32, 32, drawHeart);
    tex(scene, "bolt", 32, 32, drawBolt);
    tex(scene, "star", 32, 32, drawStar);
    tex(scene, "badge", 32, 32, drawBadge);
    tex(scene, "glow", 32, 32, drawGlow);
    tex(scene, "cloud_deco", 64, 32, (g) => {
      g.fillStyle(0xffffff, 0.85);
      g.fillCircle(20, 20, 10);
      g.fillCircle(36, 16, 13);
      g.fillCircle(52, 20, 9);
      g.fillRect(18, 20, 36, 10);
      g.fillStyle(0xdfe8ee, 0.6);
      g.fillCircle(28, 16, 6);
      g.fillCircle(44, 14, 6);
    });
    tex(scene, "clock", 32, 32, (g) => {
      g.clear();
      g.fillStyle(0xf7f1e3);
      g.fillCircle(16, 16, 12);
      g.fillStyle(0x15302a);
      g.fillCircle(16, 16, 9);
      g.fillStyle(0xf7f1e3);
      g.fillRect(15, 10, 2, 7);
      g.fillRect(15, 15, 6, 2);
    });

    // ----- Particles ---------------------------------------------------
    tex(scene, "leaf_particle", 12, 12, drawLeafParticle);
    tex(scene, "petal_particle", 12, 12, drawPetalParticle);
    tex(scene, "snow_particle", 12, 12, drawSnowParticle);
    tex(scene, "rain_particle", 12, 12, drawRainParticle);
    tex(scene, "bubble_particle", 12, 12, drawBubbleParticle);
    tex(scene, "dust_particle", 12, 12, drawDustParticle);
    tex(scene, "wind_streak", 64, 24, drawWindStreak);
    tex(scene, "water_wave", 64, 32, drawWaveTile);
    const confettiColors = [0xf2d53f, 0x2e8b57, 0x2f7fb5, 0xd94f4f, 0xf4a261, 0x7cc98a];
    confettiColors.forEach((c, i) => tex(scene, `confetti_${i}`, 12, 12, (g) => drawConfetti(g, c)));

    // ----- Create animations -------------------------------------------
    scene.anims.create({
      key: "walk",
      frames: [
        { key: "player_0" },
        { key: "player_1" },
        { key: "player_2" },
        { key: "player_3" },
      ],
      frameRate: 9,
      repeat: -1,
    });

    // Idle breathing cycle (structure ready for directional idle art later).
    scene.anims.create({
      key: "idle",
      frames: [{ key: "player_0" }, { key: "player_idle_1" }],
      frameRate: 2,
      repeat: -1,
    });

    const animated = {
      logger: { keys: ["logger_0", "logger_1"], rate: 4 },
      miner: { keys: ["miner_0", "miner_1"], rate: 4 },
      fire: { keys: ["fire_0", "fire_1", "fire_2"], rate: 8 },
      talk_ranger: { keys: ["portrait_ranger_0", "portrait_ranger_1"], rate: 4 },
      talk_earth: { keys: ["portrait_earth_0", "portrait_earth_1"], rate: 4 },
    };
    for (const [name, conf] of Object.entries(animated)) {
      scene.anims.create({
        key: name,
        frames: conf.keys.map((k) => ({ key: k })),
        frameRate: conf.rate,
        repeat: -1,
      });
    }
  }
}

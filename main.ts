// news-image-20261206
// Draws a newspaper front page summing up the world news of Sunday
// 6 December 2026, as reported that day. Pure Node stdlib: own PNG
// encoder, own 5x7 bitmap font, own vector pictograms. Deterministic:
// two runs write byte-identical entry.png.
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---- palette ----
const PAPER = [246, 238, 220];
const PANEL = [255, 253, 245];
const INK = [20, 33, 61];
const RED = [180, 35, 24];
const GRAY = [74, 85, 104];
const GOLD = [212, 160, 23];

// ---- canvas ----
const px = new Uint8Array(W * H * 3);
function fillAll(c: number[]): void {
  for (let i = 0; i < W * H; i++) {
    px[i * 3] = c[0];
    px[i * 3 + 1] = c[1];
    px[i * 3 + 2] = c[2];
  }
}
function setPx(x: number, y: number, c: number[]): void {
  x = Math.floor(x);
  y = Math.floor(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: number[]): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}
function rectBorder(x: number, y: number, w: number, h: number, c: number[], t: number): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}
function circle(cx: number, cy: number, r: number, c: number[]): void {
  for (let yy = cy - r; yy <= cy + r; yy++)
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      if (dx * dx + dy * dy <= r * r) setPx(xx, yy, c);
    }
}
function circleRing(cx: number, cy: number, r: number, t: number, c: number[]): void {
  for (let yy = cy - r - t; yy <= cy + r + t; yy++)
    for (let xx = cx - r - t; xx <= cx + r + t; xx++) {
      const dx = xx - cx;
      const dy = yy - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 <= (r + t) * (r + t) && d2 >= (r - t) * (r - t)) setPx(xx, yy, c);
    }
}
function line(x0: number, y0: number, x1: number, y1: number, c: number[], t: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + (dx * i) / steps);
    const y = Math.round(y0 + (dy * i) / steps);
    for (let a = -t; a <= t; a++)
      for (let b = -t; b <= t; b++) setPx(x + a, y + b, c);
  }
}
function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: number[]): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const d = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  for (let y = minY; y <= maxY; y++)
    for (let x = minX; x <= maxX; x++) {
      const a = ((x1 - x) * (y2 - y) - (y1 - y) * (x2 - x)) / d;
      const b = ((x2 - x) * (y0 - y) - (y2 - y) * (x0 - x)) / d;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
}

// ---- 5x7 bitmap font (glyphs drawn by hand, 7 rows of 5) ----
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};
function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}
function drawText(x: number, y: number, text: string, scale: number, c: number[]): void {
  let cx = x;
  for (const ch of text) {
    const g = FONT[ch] || FONT[" "];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "1") rect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}
function drawTextCenter(x: number, y: number, w: number, text: string, scale: number, c: number[]): void {
  drawText(x + Math.floor((w - textWidth(text, scale)) / 2), y, text, scale, c);
}

// ---- pictograms (all vector shapes) ----
function picScales(cx: number, cy: number, s: number): void {
  // scales of justice, centred at cx,cy, size s
  const u = s / 100;
  line(cx, cy - 42 * u, cx, cy + 40 * u, INK, 2);
  line(cx - 38 * u, cy - 42 * u, cx + 38 * u, cy - 42 * u, INK, 2);
  circle(cx, cy - 48 * u, 5 * u, RED);
  line(cx - 38 * u, cy - 42 * u, cx - 38 * u, cy - 18 * u, INK, 1);
  line(cx + 38 * u, cy - 42 * u, cx + 38 * u, cy - 18 * u, INK, 1);
  triangle(cx - 52 * u, cy - 18 * u, cx - 24 * u, cy - 18 * u, cx - 38 * u, cy + 2 * u, RED);
  triangle(cx + 24 * u, cy - 18 * u, cx + 52 * u, cy - 18 * u, cx + 38 * u, cy + 2 * u, RED);
  rect(cx - 30 * u, cy + 40 * u, 60 * u, 7 * u, INK);
}
function picMine(cx: number, cy: number, s: number): void {
  // mountain with a mine entrance
  const u = s / 100;
  triangle(cx - 52 * u, cy + 42 * u, cx, cy - 42 * u, cx + 52 * u, cy + 42 * u, INK);
  circle(cx, cy - 8 * u, 16 * u, PAPER);
  rect(cx - 16 * u, cy - 8 * u, 32 * u, 50 * u, PAPER);
  rect(cx - 16 * u, cy + 42 * u, 32 * u, 4 * u, RED);
  rect(cx - 6 * u, cy + 12 * u, 12 * u, 30 * u, INK);
  circle(cx - 34 * u, cy + 20 * u, 4 * u, GOLD);
  circle(cx + 34 * u, cy + 28 * u, 4 * u, GOLD);
}
function picFlame(cx: number, cy: number, s: number): void {
  // tunnel arch with a flame inside
  const u = s / 100;
  rect(cx - 44 * u, cy - 10 * u, 88 * u, 52 * u, INK);
  circle(cx, cy - 10 * u, 44 * u, INK);
  rect(cx - 44 * u, cy - 10 * u, 88 * u, 6 * u, INK);
  circle(cx, cy - 10 * u, 44 * u, INK);
  // inner arch opening
  circle(cx, cy - 4 * u, 30 * u, PAPER);
  rect(cx - 30 * u, cy - 4 * u, 60 * u, 46 * u, PAPER);
  // flame
  triangle(cx - 16 * u, cy + 36 * u, cx, cy - 26 * u, cx + 16 * u, cy + 36 * u, RED);
  circle(cx, cy + 14 * u, 10 * u, GOLD);
}
function picChart(cx: number, cy: number, s: number): void {
  // falling bar chart with a down arrow
  const u = s / 100;
  rect(cx - 46 * u, cy - 20 * u, 20 * u, 62 * u, INK);
  rect(cx - 16 * u, cy - 2 * u, 20 * u, 44 * u, RED);
  rect(cx + 14 * u, cy + 16 * u, 20 * u, 26 * u, GRAY);
  line(cx - 52 * u, cy - 34 * u, cx + 44 * u, cy + 30 * u, RED, 2);
  triangle(cx + 30 * u, cy + 16 * u, cx + 52 * u, cy + 16 * u, cx + 41 * u, cy + 38 * u, RED);
  line(cx - 52 * u, cy + 42 * u, cx + 52 * u, cy + 42 * u, INK, 2);
}
function picGlobe(cx: number, cy: number, s: number): void {
  const u = s / 100;
  circle(cx, cy, 44 * u, INK);
  circle(cx, cy, 38 * u, PAPER);
  line(cx - 38 * u, cy, cx + 38 * u, cy, INK, 1);
  line(cx, cy - 38 * u, cx, cy + 38 * u, INK, 1);
  // meridians (approx arcs via small circles)
  for (let a = -60; a <= 60; a += 20) {
    const yy = cy + Math.round(Math.sin((a * Math.PI) / 180) * 38 * u);
    const half = Math.round(Math.cos((a * Math.PI) / 180) * 38 * u);
    line(cx - half, yy, cx + half, yy, INK, 1);
  }
  circle(cx + 12 * u, cy - 12 * u, 7 * u, RED);
}
function picFlag(cx: number, cy: number, s: number): void {
  // checkered racing flag on a pole
  const u = s / 100;
  line(cx - 40 * u, cy - 44 * u, cx - 40 * u, cy + 44 * u, INK, 2);
  const cell = 11 * u;
  for (let r = 0; r < 4; r++)
    for (let cI = 0; cI < 6; cI++) {
      if ((r + cI) % 2 === 0)
        rect(cx - 38 * u + cI * cell, cy - 40 * u + r * cell, cell, cell, INK);
      else
        rect(cx - 38 * u + cI * cell, cy - 40 * u + r * cell, cell, cell, PAPER);
    }
  rectBorder(cx - 40 * u, cy - 42 * u, 68 * u, 46 * u, INK, 2);
  circle(cx - 40 * u, cy - 46 * u, 4 * u, RED);
}

// ---- layout ----
function panel(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, PANEL);
  rectBorder(x, y, w, h, INK, 3);
  rect(x + 3, y + 3, w - 6, 8, RED);
}

function draw(): void {
  fillAll(PAPER);

  // Masthead band
  rect(0, 0, W, 150, INK);
  drawTextCenter(0, 28, W, "SUNDAY 6 DECEMBER 2026", 6, PANEL);
  drawTextCenter(0, 96, W, "WORLD NEWS IN ONE IMAGE", 3, GOLD);
  rect(0, 150, W, 8, RED);

  // ---- LEAD story ----
  panel(24, 170, 976, 250);
  rect(24, 170, 14, 250, RED);
  picScales(150, 300, 130);
  drawText(250, 196, "FORT HOOD SHOOTER", 4, INK);
  drawText(250, 240, "EXECUTED BY FIRING SQUAD", 4, RED);
  drawText(250, 308, "NIDAL HASAN DIED AT 1:17 P.M. IN TEXAS", 2, GRAY);
  drawText(250, 340, "SUPREME COURT DENIED LAST APPEAL", 2, GRAY);
  drawText(250, 372, "ARMY CONFIRMS EXECUTION AT FORT HOOD", 2, INK);

  // ---- Row 2: three panels ----
  // Pakistan mine attack
  panel(24, 440, 312, 250);
  picMine(180, 520, 100);
  drawTextCenter(24, 584, 312, "MINE ATTACK", 3, INK);
  drawTextCenter(24, 614, 312, "KILLS 8 HOSTAGES", 3, RED);
  drawTextCenter(24, 646, 312, "REKO DIQ, PAKISTAN", 2, GRAY);
  drawTextCenter(24, 668, 312, "ALL 7 GUNMEN KILLED", 2, GRAY);
  // China tunnel fire
  panel(356, 440, 312, 250);
  picFlame(512, 520, 100);
  drawTextCenter(356, 584, 312, "TUNNEL FIRE", 3, INK);
  drawTextCenter(356, 614, 312, "KILLS 26", 3, RED);
  drawTextCenter(356, 646, 312, "EXPRESSWAY BLAZE IN CHINA", 2, GRAY);
  drawTextCenter(356, 668, 312, "STATE MEDIA REPORTS", 2, GRAY);
  // US jobs
  panel(688, 440, 312, 250);
  picChart(844, 520, 100);
  drawTextCenter(688, 584, 312, "US SHEDS JOBS", 3, INK);
  drawTextCenter(688, 614, 312, "6,000 LOST", 3, RED);
  drawTextCenter(688, 646, 312, "IN NOVEMBER", 2, GRAY);
  drawTextCenter(688, 668, 312, "UNEMPLOYMENT AT 4 PCT", 2, GRAY);

  // ---- Row 3: two panels ----
  // Ukraine war toll
  panel(24, 710, 478, 236);
  picGlobe(110, 828, 110);
  drawText(200, 760, "UK SPY CHIEF:", 3, INK);
  drawText(200, 790, "600,000 RUSSIAN", 3, INK);
  drawText(200, 820, "TROOPS KILLED", 3, RED);
  drawText(200, 868, "TOLL GIVEN AS WAR", 2, GRAY);
  drawText(200, 892, "GRINDS ON IN UKRAINE", 2, GRAY);
  // F1 Abu Dhabi
  panel(522, 710, 478, 236);
  picFlag(620, 828, 110);
  drawText(716, 760, "HADJAR TAKES", 3, INK);
  drawText(716, 790, "FIRST F1 POLE", 3, RED);
  drawText(716, 820, "IN ABU DHABI", 3, INK);
  drawText(716, 868, "RED BULL 1, ANTONELLI 2", 2, GRAY);
  drawText(716, 892, "POLE TIME 1:23.956", 2, GRAY);

  // Footer
  drawTextCenter(0, 972, W, "6 DECEMBER 2026 - AS REPORTED TODAY", 2, INK);
}

// ---- minimal PNG encoder (8-bit RGB, filter 0) ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function main(): void {
  draw();
  const png = encodePNG();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "entry.png"), png);
}

main();

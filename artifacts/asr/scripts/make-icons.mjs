// Generates the app icons locally with no dependencies: node scripts/make-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x / size, y / size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const BG = [17, 18, 16], UMBER = [48, 42, 33], CANDLE = [216, 183, 125], CHAMP = [232, 210, 165];

function pixel(u, v) {
  // directional light from the upper right
  const d = Math.hypot(u - 1.0, v - 0.0);
  let c = mix(UMBER, BG, Math.min(1, d / 1.1));
  const glow = Math.max(0, 1 - d / 0.75) ** 2 * 0.45;
  c = mix(c, CANDLE, glow);
  // a luminous ring with a small opening: an instrument, not a fitness ring
  const dx = u - 0.5, dy = v - 0.5;
  const r = Math.hypot(dx, dy);
  let ang = Math.atan2(dy, dx) + Math.PI / 2; // 0 at top
  ang = (ang + Math.PI * 2) % (Math.PI * 2);
  const inGap = ang > 5.55 && ang < 5.95;
  const ring = Math.max(0, 1 - Math.abs(r - 0.29) / 0.026);
  if (ring > 0 && !inGap) {
    const lit = 0.55 + 0.45 * Math.max(0, Math.cos(ang - Math.PI / 4));
    c = mix(c, CHAMP, Math.min(1, ring * lit));
  }
  const inner = Math.max(0, 1 - Math.abs(r - 0.205) / 0.008);
  if (inner > 0) c = mix(c, CHAMP, inner * 0.35);
  return [...c, 255];
}

mkdirSync("public", { recursive: true });
writeFileSync("public/icon-512.png", png(512, pixel));
writeFileSync("public/icon-192.png", png(192, pixel));
writeFileSync("public/apple-touch-icon.png", png(180, pixel));
console.log("icons written");

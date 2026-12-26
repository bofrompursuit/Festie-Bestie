// Generates: public/brand/venmo-qr.svg, public/favicon.ico, public/icon.png, public/apple-touch-icon.png,
// public/brand/icon-maskable-512.png. Run: node scripts/make-brand-assets.mjs
import QRCode from "qrcode";
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const PINK = { r: 251, g: 41, b: 117, alpha: 1 };
const SRC = "public/brand/icon-512.png"; // full-bleed brand icon (white corners already filled)

// 1) Venmo QR (crisp vector, quiet zone included)
const svg = await QRCode.toString("https://venmo.com/u/beau_moldenhauer", {
  type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#000000", light: "#ffffff" },
});
writeFileSync("public/brand/venmo-qr.svg", svg);

// 2) iOS home screen: opaque, full-bleed 180px (iOS applies its own rounding)
await sharp(SRC).resize(180, 180).flatten({ background: PINK }).png().toFile("public/apple-touch-icon.png");

// 3) icon.png 512 with rounded corners (transparent) for browsers / Android "any"
const rounded = (size, r) => Buffer.from(`<svg width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${r}" ry="${r}"/></svg>`);
const roundedIcon = (size) => sharp(SRC).resize(size, size).composite([{ input: rounded(size, Math.round(size * 0.22)), blend: "dest-in" }]).png();
await roundedIcon(512).toFile("public/icon.png");

// 4) Android maskable: art scaled into the 80% safe zone on a pink field
const inner = await sharp(SRC).resize(400, 400).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: PINK } })
  .composite([{ input: inner, left: 56, top: 56 }]).png().toFile("public/brand/icon-maskable-512.png");

// 5) favicon.ico with PNG-encoded 16/32/48 frames
const sizes = [16, 32, 48];
const pngs = await Promise.all(sizes.map((s) => roundedIcon(s).toBuffer()));
const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
let offset = 6 + 16 * sizes.length;
const entries = sizes.map((s, i) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(s, 0); e.writeUInt8(s, 1); e.writeUInt8(0, 2); e.writeUInt8(0, 3);
  e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(pngs[i].length, 8); e.writeUInt32LE(offset, 12);
  offset += pngs[i].length;
  return e;
});
writeFileSync("public/favicon.ico", Buffer.concat([header, ...entries, ...pngs]));
console.log("brand assets written");

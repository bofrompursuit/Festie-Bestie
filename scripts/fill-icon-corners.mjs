// One-off: replace the white corners around the octagon icon with the brand pink (full-bleed app icon).
import sharp from "sharp";
import { renameSync } from "node:fs";
const PINK = [251, 41, 117];
(async () => {
  for (const f of process.argv.slice(2)) {
    const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;
    const seen = new Uint8Array(w * h);
    const whiteish = (i) => data[i] > 235 && data[i + 1] > 55 && data[i + 2] > 125; // white + white→pink antialias
    const stack = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]];
    let n = 0;
    while (stack.length) {
      const [x, y] = stack.pop();
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const k = y * w + x;
      if (seen[k]) continue;
      seen[k] = 1;
      const i = k * 4;
      if (!whiteish(i)) continue;
      data[i] = PINK[0]; data[i + 1] = PINK[1]; data[i + 2] = PINK[2]; data[i + 3] = 255; n++;
      stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    await sharp(data, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toFile(f + ".tmp");
    renameSync(f + ".tmp", f);
    console.log(f, "filled", n, "px");
  }
})();

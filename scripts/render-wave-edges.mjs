// Reuse the hero contours at landscape proportions. Feather the inner and
// lower edges once, instead of compositing a moving mask during scroll.
import sharp from "sharp";

const scale = 2;
const width = 420 * scale;
const height = 880 * scale;
const [back, middle, front] = await Promise.all(
  ["sunrise", "sunrise-middle", "sunrise-front"].map((name) =>
    sharp(`public/skylight/${name}.svg`, { density: 72 * scale }).png().toBuffer(),
  ),
);
const banks = await sharp(back).composite([{ input: middle }, { input: front }]).png().toBuffer();
function fade(t) {
  const x = Math.min(1, Math.max(0, t));
  return 1 - x * x * (3 - 2 * x);
}
for (const side of ["left", "right"]) {
  const pixels = await sharp(banks)
    .extract({ left: side === "left" ? 0 : 1440 * scale - width, top: 0, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer();
  for (let y = 0; y < height; y++) {
    const bottom = fade((y / height - 0.52) / 0.3);
    for (let x = 0; x < width; x++) {
      const t = (side === "left" ? x : width - 1 - x) / (width - 1);
      const alpha = (y * width + x) * 4 + 3;
      pixels[alpha] = Math.round(pixels[alpha] * bottom * fade((t - 0.24) / 0.76));
    }
  }
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ quality: 91, alphaQuality: 90, effort: 6 })
    .toFile(`public/skylight/ice-${side}.webp`);
}

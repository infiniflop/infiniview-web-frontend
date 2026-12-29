// Bake the two visible banks of the vector artwork once. Avoid rasterizing
// hundreds of overlapping gradients under a full-width animated mask.
import sharp from "sharp";

const scale = 2;
const width = 150 * scale;
const height = 900 * scale;
for (const side of ["left", "right"]) {
  const pixels = await sharp("public/skylight/ice.svg", { density: 72 * scale })
    .extract({ left: side === "left" ? 0 : 1452 * scale - width, top: 0, width, height })
    .ensureAlpha()
    .raw()
    .toBuffer();
  for (let x = 0; x < width; x++) {
    const t = (side === "left" ? x : width - 1 - x) / (width - 1);
    const fade = 1 - t * t * (3 - 2 * t);
    for (let i = x * 4 + 3; i < pixels.length; i += width * 4) {
      pixels[i] = Math.round(pixels[i] * fade);
    }
  }
  await sharp(pixels, { raw: { width, height, channels: 4 } })
    .webp({ quality: 91, alphaQuality: 85, effort: 6 })
    .toFile(`public/skylight/ice-${side}.webp`);
}

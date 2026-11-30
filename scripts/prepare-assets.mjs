import sharp from "sharp";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "apps/web/public/images");
await mkdir(output, { recursive: true });
const assets = [
  "hero",
  "product-navy",
  "product-ivory",
  "product-dress",
  "product-trousers",
];
const manifest = {};
for (const id of assets) {
  const input = join(root, "assets/source-images", id + ".png");
  const meta = await sharp(input).metadata();
  const requested = id === "hero" ? [960, 1600, 2400] : [480, 960, 1440];
  const widths = [
    ...new Set(requested.map((width) => Math.min(width, meta.width))),
  ].sort((a, b) => a - b);
  for (const width of widths) {
    await sharp(input)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .toColourspace("srgb")
      .webp({ quality: 88, effort: 5 })
      .toFile(join(output, id + "-" + width + ".webp"));
  }
  manifest["/images/" + id] = {
    width: meta.width,
    height: meta.height,
    widths,
  };
  console.log(id + ": " + widths.join(", ") + " px");
}
const manifestPath = join(
  root,
  "apps/web/src/features/media/data/image-manifest.json",
);
await mkdir(dirname(manifestPath), { recursive: true });
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");

// Crop only the SVG viewBox. The supplied vector paths and brand colour stay intact.
const original = await readFile(
  join(root, "assets/brand/scarlet-rose-original.svg"),
  "utf8",
);
const { data, info } = await sharp(Buffer.from(original))
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
let minX = info.width,
  minY = info.height,
  maxX = 0,
  maxY = 0;
for (let y = 0; y < info.height; y++)
  for (let x = 0; x < info.width; x++) {
    if (data[(y * info.width + x) * info.channels + 3] > 16) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
const originalViewBox = original
  .match(/viewBox="([^"]+)"/)[1]
  .split(/[ ,]+/)
  .map(Number);
const [vx, vy, vw, vh] = originalViewBox;
const box = [
  vx + (Math.max(0, minX - 5) * vw) / info.width,
  vy + (Math.max(0, minY - 5) * vh) / info.height,
  (Math.min(info.width, maxX - minX + 11) * vw) / info.width,
  (Math.min(info.height, maxY - minY + 11) * vh) / info.height,
];
const cropped = original.replace(
  /<svg\b([^>]*)>/,
  (_, attrs) =>
    "<svg" +
    attrs.replace(/\s(?:width|height|viewBox)="[^"]*"/g, "") +
    ' viewBox="' +
    box.map((n) => n.toFixed(2)).join(" ") +
    '" width="' +
    box[2].toFixed(2) +
    '" height="' +
    box[3].toFixed(2) +
    '">',
);
await writeFile(join(root, "apps/web/public/brand/scarlet-rose.svg"), cropped);
console.log("Logo viewBox: " + box.map((n) => n.toFixed(2)).join(" "));

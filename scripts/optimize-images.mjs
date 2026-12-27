import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Use an installed sharp, or the existing bundled package via IMAGE_TOOLS_MODULES.
const require = createRequire(import.meta.url);
const sharp = require(process.env.IMAGE_TOOLS_MODULES ? path.join(process.env.IMAGE_TOOLS_MODULES, "sharp") : "sharp");
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = {};
let originalBytes = 0;
let largestBytes = 0;
let largestAvifBytes = 0;
async function encode(bytes, name, width, profile, format, options) {
  const hash = createHash("sha256").update(bytes).update(profile).digest("hex").slice(0, 12);
  const url = `/images/optimized/${name}-${hash}-${width}.${format}`;
  const target = path.join(root, "public", url);
  // Content-addressed files are immutable; keep existing encodings and URLs.
  try { await stat(target); } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await sharp(bytes).resize({ width, withoutEnlargement: true })[format](options).toFile(target);
  }
  const [info, file] = await Promise.all([sharp(target).metadata(), stat(target)]);
  return { src: url, width: info.width, height: info.height, bytes: file.size };
}
async function visit(directory) {
  for (const item of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
    const file = path.join(directory, item.name);
    if (item.isDirectory()) {
      if (directory !== path.join(root, "public/images") || ["plant-designs", "canviva-duo", "scenes"].includes(item.name)) await visit(file);
      continue;
    }
    const logo = item.name === "hk-minijungle-logo.png";
    if (!/\.(png|jpe?g)$/i.test(item.name) || (/logo/i.test(item.name) && !logo)) continue;
    const bytes = await readFile(file);
    const meta = await sharp(bytes).metadata();
    const src = `/${path.relative(path.join(root, "public"), file).split(path.sep).join("/")}`;
    const name = path.parse(item.name).name;
    const variants = [];
    const avifVariants = [];
    const widths = [...new Set((logo ? [320, 640] : [480, 768, 960, 1200, 1600, 2048]).map(w => Math.min(w, meta.width)))];
    const diagram = /exploded/.test(name);
    for (const width of widths) {
      variants.push(await encode(bytes, name, width, logo ? "webp-lossless-v1" : "webp-82-v1", "webp", logo ? { lossless: true, effort: 5 } : { quality: 82, effort: 5 }));
      if (!logo) avifVariants.push(await encode(bytes, name, width, diagram ? "avif-72-444-v1" : "avif-60-444-v1", "avif", { quality: diagram ? 72 : 60, effort: 4, chromaSubsampling: "4:4:4" }));
    }
    manifest[src] = { width: meta.width, height: meta.height, originalBytes: bytes.length, variants, ...(avifVariants.length ? { avifVariants } : {}) };
    originalBytes += bytes.length;
    largestBytes += variants.at(-1).bytes;
    largestAvifBytes += avifVariants.at(-1)?.bytes || variants.at(-1).bytes;
  }
}
await mkdir(path.join(root, "public/images/optimized"), { recursive: true });
await visit(path.join(root, "public/images"));
await writeFile(path.join(root, "src/imageManifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ images: Object.keys(manifest).length, originalBytes, largestVariantBytes: largestBytes, largestAvifBytes, reduction: 1 - largestAvifBytes / originalBytes }));

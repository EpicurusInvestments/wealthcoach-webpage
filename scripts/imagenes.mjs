// Pipeline de imágenes: convierte cada fuente de src/assets/imagenes/ a AVIF, WEBP y JPG (respaldo)
// en los anchos del srcset, y escribe el manifiesto que lee el componente <Imagen>.
//
//   npm run imagenes            (también corre solo antes de dev, build y check)
//   npm run imagenes -- --force (regenera todo aunque nada haya cambiado)
//
// Salida (ignorada por git, se regenera en cada máquina y en el deploy):
//   public/img/<slot>-<ancho>.{avif,webp,jpg}
//   src/data/imagenes.json  → { slot: { width, height, widths, lqip } }
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SRC = fileURLToPath(new URL('../src/assets/imagenes/', import.meta.url));
const OUT = fileURLToPath(new URL('../public/img/', import.meta.url));
const MANIFEST = fileURLToPath(new URL('../src/data/imagenes.json', import.meta.url));

// Anchos del srcset (px). Cubren de móvil 1x a escritorio 2x; los mayores que la fuente se omiten.
const WIDTHS = [480, 768, 1080, 1440, 1920, 2400];
const FORMATS = {
  avif: { quality: 50, effort: 4 },
  webp: { quality: 74, effort: 4 },
  jpg: { quality: 78, mozjpeg: true },
};
// LQIP: miniatura de 24 px, en línea como data URI; el componente la desenfoca y la tiñe.
const LQIP_WIDTH = 24;
const VERSION = JSON.stringify({ WIDTHS, FORMATS, LQIP_WIDTH });

const force = process.argv.includes('--force');
const SOURCE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.tif', '.tiff', '.avif']);

const previous = existsSync(MANIFEST) ? JSON.parse(await readFile(MANIFEST, 'utf8')) : {};
const manifest = {};

await mkdir(OUT, { recursive: true });
await mkdir(fileURLToPath(new URL('../src/data/', import.meta.url)), { recursive: true });

const sources = (await readdir(SRC)).filter((file) => SOURCE_EXT.has(extname(file).toLowerCase())).sort();
if (!sources.length) throw new Error(`No hay fuentes en ${SRC}`);

// Una fuente por slot: hero.png y hero.jpg a la vez sería ambiguo.
const slots = sources.map((file) => basename(file, extname(file)));
const repetido = slots.find((slot, i) => slots.indexOf(slot) !== i);
if (repetido) throw new Error(`El slot «${repetido}» tiene más de una fuente en ${SRC}: deja solo una.`);
const vigentes = new Set();

for (const file of sources) {
  const slot = basename(file, extname(file));
  if (!/^[a-z0-9-]+$/.test(slot)) throw new Error(`Nombre de fuente inválido «${file}»: usa minúsculas, números y guiones.`);

  const input = await readFile(`${SRC}${file}`);
  const hash = createHash('sha1').update(input).update(VERSION).digest('hex').slice(0, 12);
  const { width, height } = await sharp(input).metadata();
  const widths = WIDTHS.filter((w) => w < width).concat(width).filter((w, i, all) => all.indexOf(w) === i);
  const outputs = widths.flatMap((w) => Object.keys(FORMATS).map((ext) => `${OUT}${slot}-${w}.${ext}`));
  for (const path of outputs) vigentes.add(basename(path));

  if (!force && previous[slot]?.hash === hash && outputs.every((path) => existsSync(path))) {
    manifest[slot] = previous[slot];
    console.log(`imagenes · ${slot}: sin cambios`);
    continue;
  }

  const started = Date.now();
  for (const w of widths) {
    const resized = sharp(input).resize({ width: w, withoutEnlargement: true });
    await Promise.all([
      resized.clone().avif(FORMATS.avif).toFile(`${OUT}${slot}-${w}.avif`),
      resized.clone().webp(FORMATS.webp).toFile(`${OUT}${slot}-${w}.webp`),
      resized.clone().flatten({ background: '#F4F3EE' }).jpeg(FORMATS.jpg).toFile(`${OUT}${slot}-${w}.jpg`),
    ]);
  }
  const lqip = await sharp(input).resize({ width: LQIP_WIDTH }).webp({ quality: 40 }).toBuffer();

  manifest[slot] = { hash, width, height, widths, lqip: `data:image/webp;base64,${lqip.toString('base64')}` };
  console.log(`imagenes · ${slot}: ${widths.length} anchos × ${Object.keys(FORMATS).length} formatos en ${Date.now() - started} ms`);
}

// Limpieza: borra variantes que ya no corresponden a ninguna fuente (otro ancho, slot retirado).
const sobrantes = (await readdir(OUT)).filter((file) => !vigentes.has(file));
await Promise.all(sobrantes.map((file) => rm(`${OUT}${file}`)));
if (sobrantes.length) console.log(`imagenes · ${sobrantes.length} archivos sobrantes borrados de public/img/`);

await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`imagenes · manifiesto → src/data/imagenes.json (${Object.keys(manifest).length} slots)`);

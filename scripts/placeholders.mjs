// Genera las imágenes temporales de los cuatro slots: composiciones abstractas con los colores del arco
// (#84D6B9 → #0F6E56 → #022B1A) y el marfil. No se descarga nada: todo sale de SVG local rasterizado con sharp.
// Uso: npm run imagenes:placeholders  (después, npm run imagenes para generar AVIF/WEBP y el srcset)
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = fileURLToPath(new URL('../src/assets/imagenes/', import.meta.url));

const C = { soft: '#84D6B9', primary: '#0F6E56', contrast: '#022B1A', marfil: '#F4F3EE' };

const label = (w, h, text) => `
  <text x="${w * 0.04}" y="${h - w * 0.04}" font-family="Consolas, 'Courier New', monospace" font-size="${w * 0.018}"
        fill="${C.marfil}" fill-opacity="0.85" letter-spacing="2">${text}</text>`;

const bg = (id, angle = 35) => `
  <linearGradient id="${id}" gradientTransform="rotate(${angle} 0.5 0.5)">
    <stop offset="0" stop-color="${C.soft}"/>
    <stop offset="0.55" stop-color="${C.primary}"/>
    <stop offset="1" stop-color="${C.contrast}"/>
  </linearGradient>`;

const slots = {
  // Hero, 3:2: horizonte bajo arcos concéntricos y un disco claro que sube.
  hero: (w = 2400, h = 1600) => `
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>${bg('g', 20)}
        <radialGradient id="sol" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stop-color="${C.marfil}"/><stop offset="1" stop-color="${C.soft}"/>
        </radialGradient>
      </defs>
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      <circle cx="${w * 0.68}" cy="${h * 0.58}" r="${h * 0.24}" fill="url(#sol)" fill-opacity="0.9"/>
      ${[0.95, 0.8, 0.65].map((s, i) => `<ellipse cx="${w * 0.5}" cy="${h * 1.25}" rx="${w * s}" ry="${h * (0.62 - i * 0.08)}" fill="${C.contrast}" fill-opacity="${0.35 + i * 0.2}"/>`).join('')}
      <rect x="${w * 0.08}" y="${h * 0.7}" width="${w * 0.22}" height="${h * 0.3}" rx="${w * 0.01}" fill="${C.contrast}" fill-opacity="0.55"/>
      ${label(w, h, 'IMAGEN TEMPORAL · HERO · 3:2')}
    </svg>`,

  // Metas, 4:3: bloques que suben como escalones hacia un disco claro.
  metas: (w = 2000, h = 1500) => `
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>${bg('g', 60)}</defs>
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      <circle cx="${w * 0.78}" cy="${h * 0.24}" r="${h * 0.12}" fill="${C.marfil}" fill-opacity="0.9"/>
      ${[0.28, 0.42, 0.58, 0.76].map((v, i) => `<rect x="${w * (0.1 + i * 0.2)}" y="${h * (1 - v)}" width="${w * 0.16}" height="${h * v}" rx="${w * 0.012}" fill="${i % 2 ? C.contrast : C.primary}" fill-opacity="${0.7 + i * 0.07}"/>`).join('')}
      ${label(w, h, 'IMAGEN TEMPORAL · METAS · 4:3')}
    </svg>`,

  // Acompañamiento, 4:3: dos figuras (círculos) que se acompañan sobre el mismo horizonte.
  acompanamiento: (w = 2000, h = 1500) => `
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>${bg('g', 120)}</defs>
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      <ellipse cx="${w * 0.5}" cy="${h * 1.1}" rx="${w * 0.9}" ry="${h * 0.42}" fill="${C.contrast}" fill-opacity="0.7"/>
      <circle cx="${w * 0.4}" cy="${h * 0.32}" r="${h * 0.11}" fill="${C.marfil}" fill-opacity="0.92"/>
      <rect x="${w * 0.29}" y="${h * 0.46}" width="${w * 0.22}" height="${h * 0.6}" rx="${w * 0.11}" fill="${C.marfil}" fill-opacity="0.8"/>
      <circle cx="${w * 0.63}" cy="${h * 0.38}" r="${h * 0.1}" fill="${C.soft}" fill-opacity="0.95"/>
      <rect x="${w * 0.53}" y="${h * 0.51}" width="${w * 0.2}" height="${h * 0.55}" rx="${w * 0.1}" fill="${C.soft}" fill-opacity="0.85"/>
      ${label(w, h, 'IMAGEN TEMPORAL · ACOMPAÑAMIENTO · 4:3')}
    </svg>`,

  // Orden, 16:9: hileras de bloques alineados, del desorden claro al orden oscuro.
  orden: (w = 2400, h = 1350) => {
    const cols = 12;
    const rows = 5;
    const gap = w * 0.012;
    const cw = (w * 0.84 - gap * (cols - 1)) / cols;
    const rh = (h * 0.62 - gap * (rows - 1)) / rows;
    const tones = [C.marfil, C.soft, C.primary, C.contrast];
    let blocks = '';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tone = tones[Math.min(3, Math.floor((c / cols) * 3 + r * 0.25))];
        blocks += `<rect x="${w * 0.08 + c * (cw + gap)}" y="${h * 0.22 + r * (rh + gap)}" width="${cw}" height="${rh}" rx="${cw * 0.12}" fill="${tone}" fill-opacity="0.85"/>`;
      }
    }
    return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <defs>${bg('g', 0)}</defs>
      <rect width="${w}" height="${h}" fill="url(#g)"/>
      ${blocks}
      ${label(w, h, 'IMAGEN TEMPORAL · ORDEN · 16:9')}
    </svg>`;
  },
};

await mkdir(OUT, { recursive: true });
for (const [name, svg] of Object.entries(slots)) {
  const file = `${OUT}${name}.png`;
  await sharp(Buffer.from(svg())).png({ compressionLevel: 9, palette: false }).toFile(file);
  console.log(`placeholder → src/assets/imagenes/${name}.png`);
}

import { expect, type Locator, type Page } from '@playwright/test';
import sharp from 'sharp';

export const SHOTS = 'tests/screenshots';
export const FORBIDDEN = ['gratis', 'seguro', 'garantizado', 'sin riesgo', 'crear cuenta'];

// Recorre la sección de arriba abajo y espera a que termine su revelado (o a que se marque sin animación).
export async function revealSection(page: Page, selector: string) {
  const section = page.locator(selector);
  await section.scrollIntoViewIfNeeded();
  await section.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await expect(section).toHaveAttribute('data-revealed', 'done', { timeout: 10_000 });
  await page.evaluate(() => document.fonts.ready);
  await waitForImages(section);
  return section;
}

// Espera a que las imágenes del bloque estén cargadas y decodificadas (y su fundido terminado).
export async function waitForImages(scope: Locator) {
  await scope.evaluate(async (root) => {
    const images = [...root.querySelectorAll('img')];
    for (const img of images) img.loading = 'eager';
    await Promise.all(images.map((img) => img.decode().catch(() => undefined)));
  });
  await expect(scope.locator('.imagen__marco[data-cargando]')).toHaveCount(0);
}

export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

export async function expectNoForbiddenTerms(page: Page, selector: string) {
  const text = (await page.locator(selector).innerText()).toLowerCase();
  for (const word of FORBIDDEN) {
    expect(text, `no debe aparecer «${word}» en ${selector}`).not.toContain(word);
  }
}

// Contraste WCAG entre dos colores RGB.
export function contrast(a: number[], b: number[]) {
  const luminance = ([r, g, bl]: number[]) => {
    const channel = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(bl);
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Peor contraste de cada texto contra lo que de verdad hay detrás (foto, velo, papel translúcido):
// toma el color del texto, oculta el texto con `hide` y mide cada píxel del fondo dentro de su caja.
export async function worstContrast(page: Page, scope: string, selectors: string[], hide: string) {
  const items = await page.locator(scope).evaluate((root, sels) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    return sels.map((sel) => {
      const el = root.querySelector(sel)!;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = getComputedStyle(el).color;
      ctx.fillRect(0, 0, 1, 1);
      const r = el.getBoundingClientRect();
      return { sel, color: [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3), box: [r.x, r.y + scrollY, r.width, r.height] };
    });
  }, selectors);
  await page.addStyleTag({ content: hide });
  const out: Record<string, number> = {};
  for (const { sel, color, box } of items) {
    const [x, y, width, height] = box;
    // A un tercio de la pantalla: lejos de la cabecera fija y de su sombra.
    await page.evaluate((top) => window.scrollTo(0, top - innerHeight / 3), y);
    const scroll = await page.evaluate(() => scrollY);
    const png = await page.screenshot({ clip: { x, y: y - scroll, width, height } });
    const { data } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let worst = Infinity;
    for (let i = 0; i < data.length; i += 3) worst = Math.min(worst, contrast(color, [data[i], data[i + 1], data[i + 2]]));
    out[sel] = worst;
  }
  return out;
}

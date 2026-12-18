import { expect, type Locator, type Page } from '@playwright/test';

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

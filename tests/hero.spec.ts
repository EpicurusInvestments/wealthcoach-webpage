import { test, expect, type Page } from '@playwright/test';

const HEADLINE = 'Todo tu patrimonio en orden. Tu inversión, acompañada.';
const SHOTS = 'tests/screenshots';

async function waitForIntro(page: Page) {
  await page.waitForFunction(() => document.documentElement.dataset.intro === 'done');
  await page.evaluate(() => document.fonts.ready);
}

test.describe('Hero', () => {
  test('carga la página con el titular y los CTA de prerregistro', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.ok()).toBe(true);

    await expect(page).toHaveTitle(/WealthCoach by Epicurus/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'es-MX');

    const headline = page.getByRole('heading', { level: 1 });
    await expect(headline).toHaveText(HEADLINE);
    await expect(headline).toBeVisible();

    await expect(page.getByRole('link', { name: 'Quiero mi lugar' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ver cómo funciona' })).toBeVisible();
    // El mismo aviso se repite en el cierre y en el footer: aquí se comprueba el del Hero.
    await expect(page.locator('[data-hero]').getByText('El prerregistro no implica la apertura de una cuenta')).toBeVisible();
    await expect(page.locator('[data-hero]').getByText('Ilustrativo: datos ficticios')).toBeAttached();
  });

  test('genera la URL canónica y la og:image con el dominio de la landing', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.mywealthcoach.io/');
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', 'https://www.mywealthcoach.io/');
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      'content',
      'https://www.mywealthcoach.io/iconos/WC_app_oscuro_1024px.png',
    );
  });

  test('usa las fuentes de marca autohospedadas', async ({ page }) => {
    await page.goto('/');
    await waitForIntro(page);
    const loaded = await page.evaluate(() => ({
      serif: document.fonts.check('400 48px "Instrument Serif"'),
      sans: document.fonts.check('400 16px "Inter"'),
      mono: document.fonts.check('400 16px "JetBrains Mono"'),
    }));
    expect(loaded).toEqual({ serif: true, sans: true, mono: true });
  });

  test('no hay desbordamiento horizontal', async ({ page }) => {
    await page.goto('/');
    await waitForIntro(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('evita términos prohibidos por cumplimiento', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const word of ['gratis', 'seguro', 'garantizado', 'sin riesgo', 'crear cuenta']) {
      expect(text, `no debe aparecer «${word}»`).not.toContain(word);
    }
  });

  test('captura de pantalla: primera pantalla con animación', async ({ page }, testInfo) => {
    await page.goto('/');
    await waitForIntro(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/hero-${testInfo.project.name}.png` });
  });

  test('captura de pantalla: página completa con movimiento reducido', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await waitForIntro(page);
    await expect(page.locator('.panel')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/hero-${testInfo.project.name}-full.png`, fullPage: true });
  });
});

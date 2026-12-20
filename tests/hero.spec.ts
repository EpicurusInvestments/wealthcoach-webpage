import { test, expect, type Page } from '@playwright/test';
import { contrast, waitForImages, worstContrast } from './helpers';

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

    // El de la cabecera se comprueba en header.spec.ts: aquí, los CTA del Hero.
    await expect(page.locator('[data-hero]').getByRole('link', { name: 'Quiero mi lugar' })).toBeVisible();
    await expect(page.locator('[data-hero]').getByRole('link', { name: 'Ver cómo funciona' })).toBeVisible();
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

test.describe('Hero a sangre', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await waitForImages(page.locator('[data-hero]'));
  });

  // ¿El punto (x, y) de la página muestra la foto del Hero (y no el texto ni el panel)?
  const showsPhoto = (page: Page, x: number, y: number) =>
    page.evaluate(
      ([px, py]) => {
        window.scrollTo(0, Math.max(0, py - innerHeight / 2));
        // La pila completa: ni el texto ni el panel encima, y la foto debajo.
        const stack = document.elementsFromPoint(px, py - scrollY);
        return !stack.some((el) => el.closest('.hero__texto, .panel')) && stack.some((el) => el.closest('[data-imagen="hero"]'));
      },
      [x, y],
    );

  test('texto a la izquierda, persona al centro y panel a la derecha (en móvil, apilados)', async ({ page }) => {
    const box = async (sel: string) => {
      const b = (await page.locator(sel).boundingBox())!;
      const scroll = await page.evaluate(() => scrollY);
      return { ...b, y: b.y + scroll };
    };
    await page.evaluate(() => window.scrollTo(0, 0));
    const hero = await box('[data-hero]');
    const texto = await box('.hero__texto');
    const panel = await box('.panel');
    const foto = await box('[data-imagen="hero"]');
    const { width: vw, height: vh } = page.viewportSize()!;

    if (vw >= 960) {
      // Tres en una fila: el texto en la mitad izquierda, el panel en la derecha y la persona entre ambos.
      expect(texto.x + texto.width / 2).toBeLessThan(vw / 2);
      expect(panel.x + panel.width / 2).toBeGreaterThan(vw / 2);
      expect(panel.x + panel.width).toBeLessThanOrEqual(vw);
      expect(panel.x - (texto.x + texto.width), 'hueco para la persona').toBeGreaterThanOrEqual(vw * 0.2);
      // La persona está al centro de la foto: entre el texto y el panel se ve la foto, no otra cosa.
      const centro = texto.x + texto.width + (panel.x - texto.x - texto.width) / 2;
      expect(await showsPhoto(page, centro, texto.y + texto.height / 2)).toBe(true);
      // Una sola pantalla a 1440 x 900 (Hallmark 44c queda dispensado por el hueco de la persona).
      if (vh === 900) expect(hero.y + hero.height).toBeLessThanOrEqual(vh);
    } else {
      // Móvil: el texto arriba, la foto a sangre debajo y el panel sobre su parte baja.
      expect(texto.y + texto.height).toBeLessThanOrEqual(foto.y);
      expect(panel.y).toBeGreaterThan(foto.y);
      expect(panel.y + panel.height).toBeLessThan(foto.y + foto.height);
      // Entre la cúpula y el panel se ve a la persona, al centro.
      expect(await showsPhoto(page, vw / 2, foto.y + (panel.y - foto.y) * 0.6)).toBe(true);
      // Panel condensado bajo 640 px: solo la celda Patrimonio.
      if (vw < 640) {
        await expect(page.locator('.panel .cell--total')).toBeVisible();
        await expect(page.locator('.panel .cell--ledger')).toBeHidden();
        await expect(page.locator('.panel .cell--goals')).toBeHidden();
      }
    }
  });

  test('el texto va sobre papel marfil translúcido, con desenfoque y esquinas redondeadas', async ({ page }) => {
    const papel = await page.locator('.hero__texto').evaluate((el) => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const rgba = (value: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data];
      };
      const cs = getComputedStyle(el);
      const probe = document.createElement('div');
      probe.style.borderRadius = 'var(--wc-radius-panel)';
      document.body.append(probe);
      const radius = getComputedStyle(probe).borderTopLeftRadius;
      probe.remove();
      return {
        fondo: rgba(cs.backgroundColor),
        marfil: rgba(getComputedStyle(document.documentElement).getPropertyValue('--wc-background')),
        filtro: cs.backdropFilter,
        radio: cs.borderTopLeftRadius,
        radioPanel: radius,
      };
    });
    const alfa = papel.fondo[3] / 255;
    expect(alfa, 'opacidad del papel').toBeGreaterThanOrEqual(0.75);
    expect(alfa, 'opacidad del papel').toBeLessThanOrEqual(0.85);
    for (let i = 0; i < 3; i++) expect(Math.abs(papel.fondo[i] - papel.marfil[i]), 'el papel es marfil').toBeLessThanOrEqual(3);
    expect(papel.filtro).toMatch(/blur\(/);
    expect(papel.radio).toBe(papel.radioPanel);
  });

  test('contraste AA: el texto sobre su papel translúcido y el panel', async ({ page }) => {
    // Panel (papel opaco): cada texto visible contra el fondo de su celda.
    const pares = await page.locator('.panel').evaluate((panel) => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      const rgb = (value: string) => {
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = value;
        ctx.fillRect(0, 0, 1, 1);
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const sels = ['.panel__title', '.panel__tag', '.figure', '.figure__unit', '.cell__meta', '.legend__item', '.cell__label', '.row__name', '.row__detail', '.row .data', '.goal__name', '.goal__detail'];
      return sels.flatMap((sel) =>
        [...panel.querySelectorAll<HTMLElement>(sel)]
          .filter((el) => el.offsetParent !== null)
          .slice(0, 1)
          .map((el) => ({ sel, color: rgb(getComputedStyle(el).color), fondo: rgb(getComputedStyle(el.closest('.cell')!).backgroundColor) })),
      );
    });
    expect(pares.length).toBeGreaterThan(4);
    for (const { sel, color, fondo } of pares) expect(contrast(color, fondo), `panel ${sel}`).toBeGreaterThanOrEqual(4.5);

    // Texto: el píxel más desfavorable de lo que hay detrás (papel translúcido sobre la foto).
    const peores = await worstContrast(
      page,
      '[data-hero]',
      ['.hero__eyebrow', '.hero__title', '.hero__lede', '.hero__note', '.btn--secondary'],
      '[data-hero] .hero__texto, [data-hero] .hero__texto * { color: transparent !important; } [data-hero] .btn--secondary { border-color: transparent !important; }',
    );
    for (const [sel, peor] of Object.entries(peores)) expect(peor, `${sel} sobre su papel`).toBeGreaterThanOrEqual(4.5);
  });
});

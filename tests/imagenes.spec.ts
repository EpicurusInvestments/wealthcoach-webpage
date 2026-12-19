import { test, expect, type Page } from '@playwright/test';
import { SHOTS, waitForImages, expectNoHorizontalOverflow } from './helpers';

// Los cuatro slots del pipeline, la sección donde vive cada uno y su texto alternativo final.
// Ningún otro componente lleva imágenes.
const SLOTS = [
  {
    nombre: 'hero',
    seccion: '[data-hero]',
    ratio: 3 / 2,
    alt: 'Persona de pie frente a un ventanal revisando con calma sus finanzas en el teléfono, con la ciudad al fondo al atardecer.',
  },
  {
    nombre: 'metas',
    seccion: '#diferenciadores',
    ratio: 4 / 3,
    alt: 'Familia planeando junta en una mesa, con un cuaderno y documentos.',
  },
  {
    nombre: 'acompanamiento',
    seccion: '#confianza',
    ratio: 4 / 3,
    alt: 'Asesora y cliente conversando con calma en una oficina.',
  },
  {
    nombre: 'orden',
    seccion: '#prerregistro',
    ratio: 16 / 9,
    alt: 'Composición abstracta de formas curvas que evoca orden y calma.',
  },
] as const;

// Las fotos finales no tienen la proporción exacta del slot (p. ej. 2528×1696 ≈ 3:2): tolerancia del 2%.
const RATIO_TOLERANCE = 0.02;

const slot = (page: Page, nombre: string) => page.locator(`[data-imagen="${nombre}"]`);

// Fuerza la carga de todas las imágenes perezosas y espera a que estén decodificadas.
async function loadAll(page: Page) {
  await waitForImages(page.locator('body'));
}

test.describe('Pipeline de imágenes', () => {
  test('hay exactamente cuatro slots, cada uno en su sección', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-imagen]')).toHaveCount(SLOTS.length);
    for (const { nombre, seccion } of SLOTS) {
      await expect(page.locator(seccion).locator(`[data-imagen="${nombre}"]`)).toHaveCount(1);
    }
  });

  test('cada <img> de la página tiene alt y dimensiones explícitas', async ({ page }) => {
    await page.goto('/');
    const images = await page.locator('img').evaluateAll((nodes) =>
      nodes.map((img) => ({
        src: img.getAttribute('src'),
        hasAlt: img.hasAttribute('alt'),
        width: Number(img.getAttribute('width')),
        height: Number(img.getAttribute('height')),
      })),
    );
    expect(images.length).toBeGreaterThan(SLOTS.length);
    for (const img of images) {
      expect(img.hasAlt, `${img.src} sin alt`).toBe(true);
      expect(img.width, `${img.src} sin width`).toBeGreaterThan(0);
      expect(img.height, `${img.src} sin height`).toBeGreaterThan(0);
    }
    // Las del pipeline llevan su texto alternativo final, descriptivo y sin rastro de los placeholders.
    for (const { nombre, alt } of SLOTS) {
      const actual = await slot(page, nombre).locator('img').getAttribute('alt');
      expect(actual, `alt de «${nombre}»`).toBe(alt);
      expect(actual, `alt de «${nombre}»`).not.toMatch(/temporal|muestra|placeholder/i);
    }
  });

  test('<picture> con AVIF + WEBP + JPG de respaldo, srcset, sizes y dimensiones en cada variante', async ({ page }) => {
    await page.goto('/');
    for (const { nombre, ratio } of SLOTS) {
      const picture = slot(page, nombre).locator('picture');
      const img = picture.locator('img');
      const width = Number(await img.getAttribute('width'));
      const height = Number(await img.getAttribute('height'));
      expect(Math.abs(width / height / ratio - 1), `${nombre}: relación del slot`).toBeLessThan(RATIO_TOLERANCE);
      expect(await img.getAttribute('src')).toMatch(new RegExp(`^/img/${nombre}-\\d+\\.jpg$`));

      const variants = [
        { el: picture.locator('source[type="image/avif"]'), ext: 'avif' },
        { el: picture.locator('source[type="image/webp"]'), ext: 'webp' },
        { el: img, ext: 'jpg' },
      ];
      for (const { el, ext } of variants) {
        await expect(el).toHaveCount(1);
        const srcset = (await el.getAttribute('srcset')) ?? '';
        const candidates = srcset.split(',').map((c) => c.trim());
        expect(candidates.length, `${nombre} ${ext}: anchos del srcset`).toBeGreaterThanOrEqual(4);
        for (const c of candidates) expect(c).toMatch(new RegExp(`^/img/${nombre}-\\d+\\.${ext} \\d+w$`));
        expect((await el.getAttribute('sizes'))?.length, `${nombre} ${ext}: sizes`).toBeGreaterThan(0);
        expect(Number(await el.getAttribute('width'))).toBe(width);
        expect(Number(await el.getAttribute('height'))).toBe(height);
      }
    }
  });

  test('el Hero carga eager con prioridad alta; los demás, lazy y async', async ({ page }) => {
    await page.goto('/');
    const hero = slot(page, 'hero').locator('img');
    await expect(hero).toHaveAttribute('loading', 'eager');
    await expect(hero).toHaveAttribute('fetchpriority', 'high');
    await expect(hero).toHaveAttribute('decoding', 'async');
    for (const { nombre } of SLOTS.filter((s) => s.nombre !== 'hero')) {
      const img = slot(page, nombre).locator('img');
      await expect(img).toHaveAttribute('loading', 'lazy');
      await expect(img).toHaveAttribute('decoding', 'async');
      await expect(img).not.toHaveAttribute('fetchpriority', 'high');
    }
  });

  test('el navegador recibe AVIF; WEBP y JPG también se sirven', async ({ page }) => {
    const served = new Map<string, string>();
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.pathname.startsWith('/img/')) served.set(url.pathname, response.headers()['content-type'] ?? '');
    });
    await page.goto('/');
    await loadAll(page);

    for (const { nombre } of SLOTS) {
      const current = await slot(page, nombre).locator('img').evaluate((img: HTMLImageElement) => img.currentSrc);
      expect(new URL(current).pathname, `«${nombre}» debe servirse en AVIF`).toMatch(/\.avif$/);
    }
    expect([...served.values()].every((type) => type === 'image/avif')).toBe(true);
    expect(served.size).toBeGreaterThanOrEqual(SLOTS.length);

    // Las otras variantes existen y responden con su tipo (respaldo de navegadores sin AVIF o sin WEBP).
    for (const { nombre } of SLOTS) {
      const sources = { webp: 'image/webp', jpg: 'image/jpeg' } as const;
      for (const [ext, type] of Object.entries(sources)) {
        const srcset = await slot(page, nombre)
          .locator(ext === 'jpg' ? 'img' : `source[type="${type}"]`)
          .getAttribute('srcset');
        const first = srcset!.split(',')[0].trim().split(' ')[0];
        const response = await page.request.get(first);
        expect(response.status(), first).toBe(200);
        expect(response.headers()['content-type'], first).toBe(type);
      }
    }
  });

  test('sin layout shift: la caja de cada imagen no cambia al llegar el archivo', async ({ page }) => {
    // Retiene los archivos de imagen hasta medir la página con solo el LQIP en cada caja.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/img/**', async (route) => {
      await gate;
      await route.continue();
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      (window as unknown as { __shifts: unknown[] }).__shifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as Array<{ value: number; sources?: Array<{ node?: Node }> }>) {
          const fromImage = (entry.sources ?? []).some((s) => s.node instanceof Element && s.node.closest('[data-imagen]'));
          if (fromImage) (window as unknown as { __shifts: number[] }).__shifts.push(entry.value);
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    // Primero las fuentes: su cambio (font swap) mueve el texto y no es lo que mide esta prueba.
    await page.evaluate(() =>
      Promise.all([
        document.fonts.load('400 48px "Instrument Serif"'),
        document.fonts.load('400 16px "Inter"'),
        document.fonts.load('400 16px "JetBrains Mono"'),
      ]),
    );
    await page.evaluate(() => ((window as unknown as { __shifts: number[] }).__shifts = []));

    const measure = () =>
      page.evaluate(() => ({
        page: document.documentElement.scrollHeight,
        boxes: [...document.querySelectorAll('[data-imagen]')].map((el) => {
          const r = el.getBoundingClientRect();
          return [Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)];
        }),
      }));

    const before = await measure();
    // Mientras tanto se ve el LQIP: miniatura en línea, desenfocada, sobre color de marca.
    for (const { nombre } of SLOTS) {
      const lqip = slot(page, nombre).locator('.imagen__lqip');
      expect(await lqip.evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('data:image/webp;base64');
      expect(await lqip.evaluate((el) => getComputedStyle(el).filter)).toContain('blur');
      // El archivo aún no llega: el <img> no tiene píxeles todavía.
      expect(await slot(page, nombre).locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(0);
    }

    release();
    await loadAll(page);
    const after = await measure();
    expect(after).toEqual(before);

    // La proporción del archivo coincide con width/height declarados.
    for (const { nombre } of SLOTS) {
      const [natural, declared] = await slot(page, nombre)
        .locator('img')
        .evaluate((img: HTMLImageElement) => [
          img.naturalWidth / img.naturalHeight,
          Number(img.getAttribute('width')) / Number(img.getAttribute('height')),
        ]);
      expect(natural, `${nombre}: proporción del archivo`).toBeCloseTo(declared, 2);
    }
    expect(await page.evaluate(() => (window as unknown as { __shifts: number[] }).__shifts)).toEqual([]);
  });

  test('duotono con los tokens de marca, re-teñible por CSS sin regenerar la imagen', async ({ page }) => {
    await page.goto('/');
    const tokens = await page.evaluate(() => {
      const probe = document.createElement('div');
      document.body.append(probe);
      const resolve = (value: string) => {
        probe.style.backgroundColor = value;
        return getComputedStyle(probe).backgroundColor;
      };
      const out = {
        contrast: resolve('var(--wc-contrast)'),
        background: resolve('var(--wc-background)'),
        // Tonos de la familia: «verde» (marfil con un toque de verde suave) y «bosque» (verde apagado).
        verde: resolve('color-mix(in oklab, var(--wc-background) 85%, var(--wc-soft-green))'),
        bosque: resolve('color-mix(in oklab, var(--wc-soft-green) 40%, var(--wc-primary))'),
      };
      probe.remove();
      return out;
    });

    const layers = (nombre: string) =>
      slot(page, nombre)
        .locator('.imagen__marco')
        .evaluate((el) => {
          const before = getComputedStyle(el, '::before');
          const after = getComputedStyle(el, '::after');
          return {
            luz: before.backgroundColor,
            luzBlend: before.mixBlendMode,
            sombra: after.backgroundColor,
            sombraBlend: after.mixBlendMode,
            isolation: getComputedStyle(el).isolation,
            filter: getComputedStyle(el.querySelector('img')!).filter,
          };
        });

    // Un sistema: todas comparten sombra y capas; las fotos sobre fondo claro comparten luz y la del
    // cierre (sobre el verde de contraste) va en bosque.
    const luz = { hero: tokens.verde, metas: tokens.verde, acompanamiento: tokens.verde, orden: tokens.bosque };
    for (const { nombre } of SLOTS) {
      const capas = await layers(nombre);
      expect(capas, nombre).toMatchObject({ luzBlend: 'multiply', sombraBlend: 'screen', isolation: 'isolate' });
      expect(capas.sombra, `${nombre}: sombra`).toBe(tokens.contrast);
      expect(capas.luz, `${nombre}: luz`).toBe(luz[nombre]);
      expect(capas.filter, nombre).toContain('grayscale(1)');
    }

    // Re-teñir: solo cambian las variables; la imagen es la misma.
    const src = await slot(page, 'hero').locator('img').getAttribute('src');
    await slot(page, 'hero').evaluate((el: HTMLElement) => el.style.setProperty('--imagen-luz', 'var(--wc-background)'));
    expect((await layers('hero')).luz).toBe(tokens.background);
    expect(await slot(page, 'hero').locator('img').getAttribute('src')).toBe(src);

    // El duotono cubre también el LQIP (las capas están por encima de él).
    const order = await slot(page, 'hero')
      .locator('.imagen__marco')
      .evaluate((el) => ({
        lqip: Number(getComputedStyle(el.querySelector('.imagen__lqip')!).zIndex),
        tinte: Number(getComputedStyle(el, '::before').zIndex),
      }));
    expect(order.tinte).toBeGreaterThan(order.lqip);
  });

  test('las imágenes conviven con el arco: curva en Hero y Cierre, nunca a sangre', async ({ page }) => {
    await page.goto('/');
    await expect(slot(page, 'hero').locator('.imagen__arco')).toHaveCount(1);
    for (const nombre of ['hero', 'orden']) {
      const mask = await slot(page, nombre)
        .locator('.imagen__marco')
        .evaluate((el) => getComputedStyle(el).maskImage);
      expect(mask, `${nombre}: máscara con la curva`).toContain('svg');
    }
    // Ninguna ocupa todo el ancho de la ventana.
    const viewport = page.viewportSize()!.width;
    for (const { nombre } of SLOTS) {
      const box = await slot(page, nombre).boundingBox();
      expect(box!.width, `${nombre} no va a sangre`).toBeLessThan(viewport);
    }
    await expectNoHorizontalOverflow(page);
  });

  test('Hero: la persona de la foto queda a la vista; el panel la traslapa sin taparla', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const foto = (await slot(page, 'hero').boundingBox())!;
    const panel = (await page.locator('.panel').boundingBox())!;
    // En la foto la persona ocupa el tercio izquierdo y el muro liso la derecha.
    if (page.viewportSize()!.width >= 960) {
      // Escritorio: el panel se alinea a la derecha del visual, sobre el muro, y deja libre el 35% izquierdo.
      expect(Math.round(panel.x + panel.width)).toBe(Math.round(foto.x + foto.width));
      expect(panel.x - foto.x).toBeGreaterThanOrEqual(foto.width * 0.35);
      expect(panel.y).toBeLessThan(foto.y + foto.height);
    } else {
      // Móvil: el panel solo traslapa la franja inferior (escritorio y alfombra).
      expect(panel.y).toBeGreaterThanOrEqual(foto.y + foto.height * 0.75);
      expect(panel.y).toBeLessThan(foto.y + foto.height);
    }
  });

  test('movimiento reducido: sin fundido de carga', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const { nombre } of SLOTS) {
      const duration = await slot(page, nombre)
        .locator('img')
        .evaluate((img) => parseFloat(getComputedStyle(img).transitionDuration));
      expect(duration).toBeLessThanOrEqual(0.001);
    }
  });

  test('capturas de cada slot', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    for (const { nombre, seccion } of SLOTS) {
      const section = page.locator(seccion);
      await section.scrollIntoViewIfNeeded();
      await waitForImages(section);
      await slot(page, nombre).screenshot({ path: `${SHOTS}/imagen-${nombre}-${testInfo.project.name}.png` });
    }
  });
});

test.describe('Imágenes sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('se ven tal cual, sin estado de carga', async ({ page }) => {
    await page.goto('/');
    for (const { nombre } of SLOTS) {
      const img = slot(page, nombre).locator('img');
      await img.scrollIntoViewIfNeeded();
      await expect(img).toBeVisible();
      expect(await img.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    }
    await expect(page.locator('.imagen__marco[data-cargando]')).toHaveCount(0);
    expect(await slot(page, 'hero').locator('.imagen__arco').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  });
});

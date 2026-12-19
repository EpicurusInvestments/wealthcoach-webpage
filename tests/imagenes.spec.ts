import { test, expect, type Page } from '@playwright/test';
import sharp from 'sharp';
import { SHOTS, waitForImages, expectNoHorizontalOverflow } from './helpers';

// Los cuatro slots del pipeline, la sección donde vive cada uno y su texto alternativo final.
// «orden» es el fondo decorativo del cierre: alt vacío y aria-hidden. Ningún otro componente lleva imágenes.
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
    alt: 'Una asesora conversa con dos clientes alrededor de una mesa en una oficina.',
  },
  {
    nombre: 'orden',
    seccion: '#prerregistro',
    ratio: 16 / 9,
    alt: '',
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
    // Las del pipeline llevan su texto alternativo final, descriptivo y sin rastro de los placeholders;
    // la decorativa, alt vacío y oculta a los lectores de pantalla.
    for (const { nombre, alt } of SLOTS) {
      const actual = await slot(page, nombre).locator('img').getAttribute('alt');
      expect(actual, `alt de «${nombre}»`).toBe(alt);
      expect(actual, `alt de «${nombre}»`).not.toMatch(/temporal|muestra|placeholder/i);
      if (alt) await expect(slot(page, nombre), nombre).not.toHaveAttribute('aria-hidden');
      else await expect(slot(page, nombre), nombre).toHaveAttribute('aria-hidden', 'true');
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

  test('las imágenes conviven con el arco: curva en el Hero; en el Cierre, el arco sobre la foto', async ({ page }) => {
    await page.goto('/');
    await expect(slot(page, 'hero').locator('.imagen__arco')).toHaveCount(1);
    const mask = await slot(page, 'hero')
      .locator('.imagen__marco')
      .evaluate((el) => getComputedStyle(el).maskImage);
    expect(mask, 'hero: máscara con la curva').toContain('svg');

    // Solo «orden» va a sangre; las del contenido no ocupan todo el ancho de la ventana.
    const viewport = page.viewportSize()!.width;
    for (const { nombre } of SLOTS.filter((s) => s.nombre !== 'orden')) {
      const box = await slot(page, nombre).boundingBox();
      expect(box!.width, `${nombre} no va a sangre`).toBeLessThan(viewport);
    }

    // En el Cierre, el arco de marca se dibuja encima de la foto, en su parte superior.
    const cierre = page.locator('#prerregistro');
    await cierre.scrollIntoViewIfNeeded();
    const encima = await cierre.evaluate((section) => {
      const arc = section.querySelector('.cierre__horizon svg')!.getBoundingClientRect();
      const sec = section.getBoundingClientRect();
      const x = arc.x + arc.width / 2;
      const y = arc.y + arc.height / 2;
      const stack = document.elementsFromPoint(x, y);
      const idx = (el: Element | null) => stack.findIndex((n) => el?.contains(n));
      return {
        arriba: arc.y - sec.y < sec.height * 0.2,
        arcoSobreFoto: idx(section.querySelector('.cierre__horizon')) < idx(section.querySelector('[data-imagen="orden"]')),
        fotoBajoElArco: idx(section.querySelector('[data-imagen="orden"]')) >= 0,
      };
    });
    expect(encima).toEqual({ arriba: true, arcoSobreFoto: true, fotoBajoElArco: true });
    await expectNoHorizontalOverflow(page);
  });

  test('Cierre: «orden» cubre toda la sección a sangre, detrás del contenido', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const cierre = page.locator('#prerregistro');
    await cierre.scrollIntoViewIfNeeded();
    await waitForImages(cierre);

    // Sin banda centrada: la caja de la foto es la de la sección, de borde a borde y de arriba abajo.
    const seccion = (await cierre.boundingBox())!;
    const foto = (await slot(page, 'orden').boundingBox())!;
    const img = (await slot(page, 'orden').locator('img').boundingBox())!;
    for (const box of [foto, img]) {
      expect(Math.round(box.x)).toBe(0);
      expect(Math.round(box.width)).toBe(page.viewportSize()!.width);
      expect(Math.round(box.y)).toBe(Math.round(seccion.y));
      expect(Math.round(box.height)).toBe(Math.round(seccion.height));
    }
    const estilo = await slot(page, 'orden')
      .locator('img')
      .evaluate((el) => ({ fit: getComputedStyle(el).objectFit, mask: getComputedStyle(el.parentElement!.parentElement!).maskImage }));
    expect(estilo).toEqual({ fit: 'cover', mask: 'none' });

    // Detrás del contenido: el formulario, el titular y el disclaimer quedan por encima de la foto.
    for (const sel of ['.cierre__title', '.cierre__panel', '.cierre__disclaimer']) {
      const arriba = await cierre.locator(sel).evaluate((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!top && el.contains(top);
      });
      expect(arriba, `${sel} sobre la foto`).toBe(true);
    }

    // El formulario flota centrado, con la foto asomando arriba y abajo de él.
    const panel = (await cierre.locator('.cierre__panel').boundingBox())!;
    expect(Math.abs(panel.x + panel.width / 2 - seccion.width / 2)).toBeLessThanOrEqual(1);
    expect(panel.y).toBeGreaterThan(seccion.y);
    expect(panel.y + panel.height).toBeLessThan(seccion.y + seccion.height);
  });

  test('Cierre: el velo deja el titular, el subtítulo y el disclaimer en contraste AA sobre la foto', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const cierre = page.locator('#prerregistro');
    await cierre.scrollIntoViewIfNeeded();
    await waitForImages(cierre);

    const textos = ['.cierre__title', '.cierre__lead', '.cierre__disclaimer'];
    // Color del texto (resuelto a RGB) y su caja, antes de ocultarlo para medir solo el fondo.
    const medidas = await cierre.evaluate((section, selectors) => {
      const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      return selectors.map((sel) => {
        const el = section.querySelector(sel)!;
        ctx.fillStyle = getComputedStyle(el).color;
        ctx.fillRect(0, 0, 1, 1);
        const r = el.getBoundingClientRect();
        return { sel, color: [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3), box: [r.x, r.y + scrollY, r.width, r.height] };
      });
    }, textos);
    await page.addStyleTag({
      content: '#prerregistro .cierre__head, #prerregistro .cierre__head *, #prerregistro .cierre__disclaimer { color: transparent !important; } #prerregistro .cierre__horizon { visibility: hidden; }',
    });

    const luminancia = ([r, g, b]: number[]) => {
      const canal = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
      return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
    };
    const contraste = (a: number[], b: number[]) => {
      const [hi, lo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };

    for (const { sel, color, box } of medidas) {
      const [x, y, width, height] = box;
      await page.evaluate((top) => window.scrollTo(0, top - 80), y);
      const scroll = await page.evaluate(() => scrollY);
      const png = await page.screenshot({ clip: { x, y: y - scroll, width, height } });
      const { data } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      // El píxel más desfavorable del fondo detrás del texto.
      let peor = Infinity;
      for (let i = 0; i < data.length; i += 3) peor = Math.min(peor, contraste(color, [data[i], data[i + 1], data[i + 2]]));
      expect(peor, `${sel}: contraste mínimo sobre la foto`).toBeGreaterThanOrEqual(4.5);
    }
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

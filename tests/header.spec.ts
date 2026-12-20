import { test, expect, type Page } from '@playwright/test';
import { SHOTS, FORBIDDEN } from './helpers';

const LINKS = [
  { label: 'Cómo funciona', href: '#como-funciona' },
  { label: 'La app', href: '#la-app' },
  { label: 'Confianza', href: '#confianza' },
  { label: 'Precios', href: '#precios' },
  { label: 'Preguntas', href: '#preguntas' },
];

const isDesktop = (page: Page) => page.viewportSize()!.width >= 1080;
const header = (page: Page) => page.locator('[data-header]');
// La navegación visible en cada ancho: la barra en escritorio, el panel en móvil.
const navLinks = (page: Page) =>
  isDesktop(page) ? page.locator('.site-header__nav a') : page.locator('#menu-movil a');

// Abre el menú móvil si hace falta para ver los enlaces. Se toca en sus coordenadas, como un dedo:
// el click de Playwright desplaza antes la página porque el botón cae en la franja de scroll-padding-top.
async function showLinks(page: Page) {
  const toggle = page.locator('[data-menu-toggle]');
  if (!isDesktop(page) && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    const box = (await toggle.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  }
}

const headerHeight = (page: Page) => header(page).evaluate((el) => el.getBoundingClientRect().height);
const sectionTop = (page: Page, href: string) =>
  page.locator(href).evaluate((el) => Math.round(el.getBoundingClientRect().top));

test.describe('Cabecera', () => {
  test('existe, es sticky arriba y ocupa su alto en el flujo', async ({ page }) => {
    await page.goto('/');
    const el = header(page);
    await expect(el).toBeVisible();
    await expect(page.getByRole('banner')).toHaveCount(1);
    const styles = await el.evaluate((node) => {
      const cs = getComputedStyle(node);
      return { position: cs.position, top: cs.top, height: cs.height, token: getComputedStyle(document.documentElement).getPropertyValue('--wc-header-h').trim() };
    });
    expect(styles).toMatchObject({ position: 'sticky', top: '0px' });
    expect(styles.height).toBe(styles.token);

    // En el flujo: el Hero empieza justo debajo; al bajar, la cabecera se queda pegada arriba.
    const alto = await headerHeight(page);
    expect(Math.round(await page.locator('[data-hero]').evaluate((h) => h.getBoundingClientRect().top))).toBe(Math.round(alto));
    await page.evaluate(() => window.scrollTo(0, 1600));
    await expect.poll(() => header(page).evaluate((h) => Math.round(h.getBoundingClientRect().top))).toBe(0);
    expect(await headerHeight(page)).toBe(alto);
  });

  test('transparente sobre el Hero; sólida, con sombra y enlaces en verde de marca al hacer scroll', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    // Colores normalizados a RGBA con canvas (los tokens pueden venir en hex o en color-mix).
    const estado = () =>
      header(page).evaluate((el) => {
        const cs = getComputedStyle(el);
        const root = getComputedStyle(document.documentElement);
        const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
        const rgba = (value: string) => {
          ctx.clearRect(0, 0, 1, 1);
          ctx.fillStyle = value;
          ctx.fillRect(0, 0, 1, 1);
          return [...ctx.getImageData(0, 0, 1, 1).data].join(',');
        };
        return {
          top: el.hasAttribute('data-top'),
          fondo: rgba(cs.backgroundColor),
          sombra: cs.boxShadow,
          texto: rgba(cs.color),
          marfil: rgba(root.getPropertyValue('--wc-background')),
          primario: rgba(root.getPropertyValue('--wc-primary')),
          contraste: rgba(root.getPropertyValue('--wc-contrast')),
        };
      });

    const arriba = await estado();
    expect(arriba.top).toBe(true);
    expect(arriba.fondo).toBe('0,0,0,0');
    expect(arriba.sombra).not.toMatch(/rgb\((?!0, 0, 0\))|rgba\([^)]*, (?!0\))[\d.]+\)/);
    expect(arriba.texto).toBe(arriba.contraste);

    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(header(page)).not.toHaveAttribute('data-top');
    const abajo = await estado();
    expect(abajo.fondo).toBe(abajo.marfil);
    expect(abajo.sombra).not.toBe('none');
    expect(abajo.texto).toBe(abajo.primario);

    // De vuelta arriba, transparente otra vez.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(header(page)).toHaveAttribute('data-top', '');
  });

  test('los enlaces y el CTA resuelven a su sección y aterrizan bajo la cabecera', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await showLinks(page);
    const links = navLinks(page);
    await expect(links).toHaveText(LINKS.map((l) => l.label));
    for (let i = 0; i < LINKS.length; i++) {
      await expect(links.nth(i)).toHaveAttribute('href', LINKS[i].href);
      await expect(page.locator(LINKS[i].href)).toHaveCount(1);
    }
    const cta = header(page).getByRole('link', { name: 'Quiero mi lugar' });
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute('href', '#prerregistro');

    // Sin animación (movimiento reducido): cada clic deja la sección justo bajo la cabecera.
    const alto = await headerHeight(page);
    for (const { label, href } of [...LINKS, { label: 'Quiero mi lugar', href: '#prerregistro' }]) {
      if (label === 'Quiero mi lugar') await cta.click();
      else {
        await showLinks(page);
        await navLinks(page).filter({ hasText: label }).click();
      }
      await expect.poll(() => sectionTop(page, href), { message: href }).toBe(Math.round(alto));
    }
  });

  test('con movimiento, Lenis lleva a la sección con scroll suave', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.documentElement.dataset.motion === 'on');
    await showLinks(page);
    await navLinks(page).filter({ hasText: 'Precios' }).click();
    // A mitad del recorrido la sección aún no llega (scroll animado, no un salto)…
    await page.waitForTimeout(150);
    expect(await sectionTop(page, '#precios')).toBeGreaterThan(Math.round(await headerHeight(page)) + 50);
    // …y al terminar queda bajo la cabecera.
    const alto = Math.round(await headerHeight(page));
    await expect.poll(() => sectionTop(page, '#precios'), { timeout: 5_000 }).toBeLessThanOrEqual(alto + 1);
    expect(await sectionTop(page, '#precios')).toBeGreaterThanOrEqual(alto - 1);
  });

  test('resalta la sección activa al hacer scroll', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.locator('#precios').evaluate((el) => el.scrollIntoView());
    await showLinks(page);
    const actual = navLinks(page).and(page.locator('[aria-current="true"]'));
    await expect(actual).toHaveText('Precios');
    // Fuera de las secciones de la navegación (el Hero), ninguno está activo.
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('[data-nav-link][aria-current]')).toHaveCount(0);
  });

  test('accesible: banner, navegación con nombre, logo con nombre de inicio y foco visible', async ({ page }) => {
    await page.goto('/');
    const banner = page.getByRole('banner');
    const home = banner.getByRole('link', { name: 'WealthCoach, inicio' });
    await expect(home).toBeVisible();
    await expect(home).toHaveAttribute('href', '/');
    // Las imágenes del logo son decorativas: el nombre lo da el enlace.
    for (const img of await home.locator('img').all()) await expect(img).toHaveAttribute('alt', '');

    // Foco visible con teclado: tras el enlace para saltar al contenido, el logo y luego un enlace o el CTA.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(home).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await page.locator(':focus').evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');

    await showLinks(page);
    await expect(banner.getByRole('navigation', { name: 'Principal' })).toHaveCount(1);

    // Etiquetas sin claims ni términos prohibidos.
    const text = (await header(page).innerText()).toLowerCase();
    for (const word of FORBIDDEN) expect(text).not.toContain(word);
  });

  test('sin layout shift al cargar, al fijarse ni al volverse sólida', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
          if (!entry.hadRecentInput) (window as unknown as { __cls: number }).__cls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const hero = () => page.locator('[data-hero]').evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    const antes = await hero();
    await page.evaluate(() => ((window as unknown as { __cls: number }).__cls = 0));
    for (const y of [300, 1200, 0]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await page.waitForTimeout(150);
    }
    expect(await hero()).toBe(antes);
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBe(0);
  });

  test('capturas: arriba de todo y tras el scroll', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    await header(page).screenshot({ path: `${SHOTS}/header-${testInfo.project.name}-arriba.png` });
    await page.evaluate(() => window.scrollTo(0, 1600));
    await expect(header(page)).not.toHaveAttribute('data-top');
    await page.screenshot({ path: `${SHOTS}/header-${testInfo.project.name}-scroll.png` });
  });
});

test.describe('Menú móvil', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(page.viewportSize()!.width >= 1080, 'En escritorio los enlaces van en la barra');
    await page.goto('/');
  });

  test('logo, CTA y hamburguesa; abre y cierra con el botón, al elegir, con Esc y al tocar fuera', async ({ page }, testInfo) => {
    const toggle = page.locator('[data-menu-toggle]');
    const menu = page.locator('#menu-movil');
    await expect(page.getByRole('link', { name: 'WealthCoach, inicio' })).toBeVisible();
    await expect(header(page).getByRole('link', { name: 'Quiero mi lugar' })).toBeVisible();
    await expect(page.locator('.site-header__nav')).toBeHidden();
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAccessibleName('Menú');
    await expect(toggle).toHaveAttribute('aria-controls', 'menu-movil');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();

    // Botón: abre y cierra.
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link')).toHaveText(LINKS.map((l) => l.label));
    await page.screenshot({ path: `${SHOTS}/header-${testInfo.project.name}-menu.png` });
    await toggle.click();
    await expect(menu).toBeHidden();

    // Esc: cierra y devuelve el foco al botón.
    await toggle.click();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();

    // Elegir un enlace: cierra.
    await toggle.click();
    await menu.getByRole('link', { name: 'Confianza' }).click();
    await expect(menu).toBeHidden();

    // Tocar fuera: cierra.
    await toggle.click();
    await page.mouse.click(10, page.viewportSize()!.height - 10);
    await expect(menu).toBeHidden();
  });

  test('navegable con teclado: Enter abre y Tab entra a los enlaces', async ({ page }) => {
    const toggle = page.locator('[data-menu-toggle]');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(page.locator('#menu-movil a').first()).toBeFocused();
    expect(await page.locator(':focus').evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
  });
});

test.describe('Cabecera sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('sólida, con el logo y el CTA; en escritorio los enlaces y en móvil sin botón de menú', async ({ page }) => {
    await page.goto('/');
    await expect(header(page)).toBeVisible();
    await expect(header(page)).not.toHaveAttribute('data-top');
    await expect(page.getByRole('link', { name: 'WealthCoach, inicio' })).toBeVisible();
    await expect(header(page).getByRole('link', { name: 'Quiero mi lugar' })).toBeVisible();
    if (isDesktop(page)) await expect(page.locator('.site-header__nav a')).toHaveCount(LINKS.length);
    else await expect(page.locator('[data-menu-toggle]')).toBeHidden();
  });
});

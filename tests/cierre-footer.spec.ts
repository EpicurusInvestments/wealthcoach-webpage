import { test, expect, type Page } from '@playwright/test';
import { SHOTS, revealSection, expectNoHorizontalOverflow, expectNoForbiddenTerms } from './helpers';

const DISCLAIMER = 'El prerregistro no implica la apertura de una cuenta ni la contratación de servicios.';
const THANKS = 'Gracias, te avisaremos en cuanto puedas abrir tu cuenta.';

const DOCUMENTS = [
  'Términos y condiciones de uso de la plataforma',
  'Aviso de Privacidad',
  'Solicitud de derechos ARCO',
  'Formato de reclamaciones',
  'Marco General de actuación',
  'Guía de servicios de inversión',
];

const NOTICES = [
  [
    'Registro',
    'Epicurus Fund Management, Asesor Independiente, S.A.P.I. de C.V. es Asesor en Inversiones inscrito en el Registro de Asesores en Inversiones que lleva la CNBV, folios 111746 y 30031. La CNBV supervisa exclusivamente los servicios de administración de cartera y de asesoría de inversión individualizada; no supervisa otros servicios, como la app WealthCoach.',
  ],
  [
    'Riesgo de inversión',
    'Toda inversión implica riesgos, incluida la pérdida del capital invertido. No es posible asegurar rendimiento alguno. Los rendimientos pasados no son indicativos de rendimientos futuros.',
  ],
  [
    'Riesgo cambiario',
    'Las cuentas en Interactive Brokers tienen el dólar estadounidense como moneda base; su valor en pesos varía con el tipo de cambio.',
  ],
  [
    'Simulaciones',
    'Toda simulación se identifica como tal y no constituye una recomendación ni una promesa de resultados.',
  ],
  [
    'Custodia',
    'Los recursos y valores permanecen en custodia de Interactive Brokers, en una cuenta a nombre del cliente. Epicurus no recibe ni resguarda recursos de sus clientes.',
  ],
  ['Prerregistro', DISCLAIMER],
];

// Registra cada petición que haga la página a partir de este momento.
function trackRequests(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`));
  return requests;
}

test.describe('Cierre y prerregistro', () => {
  test('muestra el titular, el texto y el disclaimer', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#prerregistro');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText(
      'Pon tu patrimonio en orden. Empieza por registrarte.',
    );
    await expect(section.getByText('Déjanos tus datos y te avisamos en cuanto puedas abrir tu cuenta.')).toBeVisible();
    await expect(section.locator('.cierre__disclaimer')).toHaveText(DISCLAIMER);
  });

  test('el formulario tiene los 4 campos obligatorios con su label y nada más', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#prerregistro');
    const form = section.locator('form');

    const name = form.getByLabel('Nombre');
    const email = form.getByLabel('Correo');
    const phone = form.getByLabel('Teléfono');
    const consent = form.getByLabel('Acepto el aviso de privacidad.');

    await expect(name).toHaveAttribute('type', 'text');
    await expect(email).toHaveAttribute('type', 'email');
    await expect(phone).toHaveAttribute('type', 'tel');
    await expect(consent).toHaveAttribute('type', 'checkbox');
    for (const field of [name, email, phone, consent]) await expect(field).toHaveAttribute('required', '');

    await expect(form.getByRole('link', { name: 'aviso de privacidad' })).toHaveAttribute('href', '#aviso-privacidad');
    await expect(form.getByRole('button', { name: 'Quiero mi lugar' })).toHaveAttribute('type', 'submit');

    // Solo contacto: ni documentos ni datos financieros.
    await expect(form.locator('input, select, textarea')).toHaveCount(4);
    await expect(form.locator('input[type="file"]')).toHaveCount(0);
  });

  test('sin datos, cada campo dice qué falta y no se envía nada', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#prerregistro');
    const form = section.locator('form');
    const requests = trackRequests(page);

    await form.getByRole('button', { name: 'Quiero mi lugar' }).click();

    for (const label of ['Nombre', 'Correo', 'Teléfono', 'Acepto el aviso de privacidad.']) {
      const field = form.getByLabel(label);
      await expect(field).toHaveAttribute('aria-invalid', 'true');
      const errorId = await field.getAttribute('aria-describedby');
      await expect(page.locator(`#${errorId}`)).toBeVisible();
    }
    await expect(form.getByLabel('Nombre')).toBeFocused();
    await expect(section.getByText(THANKS)).toBeHidden();

    // Un correo mal escrito se marca solo a él.
    await form.getByLabel('Nombre').fill('Ana López');
    await form.getByLabel('Correo').fill('ana@');
    await form.getByLabel('Teléfono').fill('55 1234 5678');
    await form.getByLabel('Acepto el aviso de privacidad.').check();
    await form.getByRole('button', { name: 'Quiero mi lugar' }).click();
    await expect(form.getByLabel('Correo')).toHaveAttribute('aria-invalid', 'true');
    await expect(form.getByLabel('Correo')).toBeFocused();
    for (const label of ['Nombre', 'Teléfono', 'Acepto el aviso de privacidad.']) {
      await expect(form.getByLabel(label)).not.toHaveAttribute('aria-invalid');
    }

    expect(requests, 'validar no hace peticiones de red').toEqual([]);
  });

  test('con datos válidos muestra la confirmación sin hacer ninguna petición de red', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#prerregistro');
    const form = section.locator('form');
    const url = page.url();

    await form.getByLabel('Nombre').fill('Ana López');
    await form.getByLabel('Correo').fill('ana@ejemplo.mx');
    await form.getByLabel('Teléfono').fill('55 1234 5678');
    await form.getByLabel('Acepto el aviso de privacidad.').check();

    const requests = trackRequests(page);
    await form.getByRole('button', { name: 'Quiero mi lugar' }).click();

    const done = section.getByText(THANKS);
    await expect(done).toBeVisible();
    await expect(done).toBeFocused();
    await expect(form).toBeHidden();
    await page.waitForTimeout(500);
    expect(requests, 'el prerregistro no envía datos a ningún lado').toEqual([]);
    expect(page.url()).toBe(url);
  });

  test('los CTA «Quiero mi lugar» apuntan a #prerregistro y llevan a la sección', async ({ page }) => {
    await page.goto('/');
    const ctas = page.getByRole('link', { name: 'Quiero mi lugar' });
    // El Hero muestra sus botones con la animación de entrada: se espera a que estén antes de contarlos.
    await expect(ctas.first()).toBeVisible();
    const count = await ctas.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) await expect(ctas.nth(i)).toHaveAttribute('href', '#prerregistro');

    await ctas.first().click();
    await expect(page.locator('#prerregistro .cierre__title')).toBeInViewport({ timeout: 8_000 });
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#prerregistro');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#prerregistro');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#prerregistro');
    await section.screenshot({ path: `${SHOTS}/prerregistro-${testInfo.project.name}.png` });
  });
});

test.describe('Footer legal', () => {
  test('lleva el logo, los 6 documentos, el contacto UEAC y el copyright', async ({ page }) => {
    await page.goto('/');
    const footer = page.locator('footer');
    await footer.scrollIntoViewIfNeeded();

    await expect(footer.locator('img')).toHaveCount(1);
    await expect(footer.locator('img')).toHaveAttribute('src', '/brand/WC_O5_principal_color.svg');
    await expect(footer.getByRole('link', { name: 'WealthCoach by Epicurus, inicio' })).toBeVisible();

    const docs = footer.getByRole('navigation', { name: 'Documentos' }).getByRole('link');
    await expect(docs).toHaveText(DOCUMENTS);
    for (let i = 0; i < DOCUMENTS.length; i++) await expect(docs.nth(i)).toHaveAttribute('href', '#');

    const ueac = footer.locator('[data-ueac]');
    await expect(ueac.getByRole('heading')).toHaveText('Atención a clientes (UEAC)');
    await expect(ueac.getByRole('link', { name: '55 5280-1216' })).toHaveAttribute('href', 'tel:+525552801216');
    await expect(ueac.getByRole('link', { name: 'info@epicurus.com.mx' })).toHaveAttribute(
      'href',
      'mailto:info@epicurus.com.mx',
    );
    await expect(ueac.getByText('WhatsApp: +52 55 1234 5678 (número de muestra)')).toBeVisible();
    await expect(ueac.getByText('Goldsmith 40, Polanco, C.P. 11550, CDMX')).toBeVisible();
    // El número de WhatsApp es de muestra: no se enlaza.
    await expect(ueac.locator('a[href*="wa.me"], a[href*="whatsapp"]')).toHaveCount(0);

    await expect(footer.getByText('© 2026 WealthCoach by Epicurus.')).toBeVisible();
  });

  test('lleva los 6 avisos legales con su texto exacto', async ({ page }) => {
    await page.goto('/');
    const notices = page.locator('footer [data-notice]');
    await expect(notices).toHaveCount(6);
    await expect(notices.locator('.notice__title')).toHaveText(NOTICES.map(([title]) => title));
    await expect(notices.locator('.notice__text')).toHaveText(NOTICES.map(([, text]) => text));
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await page.locator('footer').scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, 'footer');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const footer = page.locator('footer');
    await footer.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    await footer.screenshot({ path: `${SHOTS}/footer-${testInfo.project.name}.png` });
  });
});

test('la página termina en FAQ, Cierre y el footer', async ({ page }) => {
  await page.goto('/');
  const ids = await page.locator('main > section').evaluateAll((els) => els.map((el) => el.id));
  expect(ids.slice(-2)).toEqual(['preguntas', 'prerregistro']);
  // El footer va fuera de <main>, al final del documento.
  await expect(page.locator('body > footer')).toHaveCount(1);
  await expect(page.locator('main footer')).toHaveCount(0);
});

test('sin JavaScript, el cierre y el footer se ven y el formulario no puede mandar datos', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  const section = page.locator('#prerregistro');
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator('form')).toBeVisible();
  for (const label of ['Nombre', 'Correo', 'Teléfono', 'Acepto el aviso de privacidad.']) {
    await expect(section.getByLabel(label)).toBeVisible();
  }
  await expect(section.locator('.cierre__disclaimer')).toBeVisible();
  // Los controles no tienen `name`: un envío sin JS no incluye ningún dato.
  await expect(section.locator('form [name]')).toHaveCount(0);
  await expect(section.getByText(THANKS)).toBeHidden();

  await expect(page.locator('footer [data-notice]')).toHaveCount(6);
  await expect(page.locator('footer').getByText('© 2026 WealthCoach by Epicurus.')).toBeVisible();
  await context.close();
});

test('con movimiento reducido, el cierre queda completo sin animar y el formulario funciona', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const section = page.locator('#prerregistro');
  await expect(section).toHaveAttribute('data-revealed', 'done');
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator('[data-cierre-panel]')).toBeVisible();

  await section.getByLabel('Nombre').fill('Ana López');
  await section.getByLabel('Correo').fill('ana@ejemplo.mx');
  await section.getByLabel('Teléfono').fill('+52 55 1234 5678');
  await section.getByLabel('Acepto el aviso de privacidad.').check();
  await section.getByRole('button', { name: 'Quiero mi lugar' }).click();
  await expect(section.getByText(THANKS)).toBeVisible();
});

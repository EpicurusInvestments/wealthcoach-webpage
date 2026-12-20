import { test, expect } from '@playwright/test';
import { SHOTS, revealSection, expectNoHorizontalOverflow, expectNoForbiddenTerms } from './helpers';

const FAQ = [
  {
    q: '¿Dónde queda mi dinero?',
    a: 'En una cuenta a tu nombre en Interactive Brokers, que opera en más de 170 mercados en 40 países. IBKR resguarda tu dinero y Epicurus no puede retirarlo ni transferirlo a terceros.',
  },
  {
    q: '¿Epicurus está regulado?',
    a: 'Epicurus es Asesor en Inversiones inscrito ante la CNBV (folios 111746 y 30031). La CNBV supervisa solo sus servicios de asesoría y gestión, no otros servicios como la app.',
  },
  {
    q: '¿Puedo perder dinero?',
    a: 'Sí. Toda inversión tiene riesgo y su valor puede subir o bajar. Nadie puede asegurarte un rendimiento. Tu perfil de inversionista limita cuánto riesgo se toma en tu cuenta.',
  },
  {
    q: '¿Por qué mi cuenta es en dólares?',
    a: 'Tu cuenta en IBKR tiene el dólar como moneda base. Por eso su valor en pesos cambia con el tipo de cambio, para bien o para mal.',
  },
  {
    q: '¿Cuánto cuesta?',
    a: 'Con un modelo de comisión claro sobre los activos que administramos. Te compartimos el detalle antes de firmar. Los costos de Interactive Brokers se cobran aparte.',
  },
  {
    q: '¿Cómo retiro mi dinero?',
    a: 'Desde tu cuenta de Interactive Brokers, siguiendo sus instrucciones. Si quieres terminar el servicio con Epicurus, avisas con al menos 30 días de anticipación.',
  },
  {
    q: '¿Necesito experiencia invirtiendo?',
    a: 'No. El cuestionario define tu perfil según tu experiencia, objetivos y tolerancia al riesgo. Si tu experiencia es limitada, tu perfil se ajusta a un nivel más prudente.',
  },
  {
    q: '¿A dónde llevo una queja?',
    a: 'Unidad Especializada de Atención a Clientes: 55 5280-1216, info@epicurus.com.mx, Goldsmith 40, Polanco, CDMX.',
  },
];

test.describe('Prueba social', () => {
  test('muestra el titular, el texto y los dos testimonios de muestra', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#prueba-social');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Una firma con trayectoria.');
    await expect(
      section.getByText(
        'Epicurus está inscrita ante la CNBV desde 2016. Tu cuenta de inversión se abre en Interactive Brokers, con acceso a más de 170 mercados en 40 países.',
      ),
    ).toBeVisible();

    await expect(section.locator('.quote__text')).toHaveText([
      '“Por fin veo todo mi patrimonio en un solo lugar.”',
      '“Me dio confianza que mi cuenta quedara a mi nombre en Interactive Brokers.”',
    ]);
    await expect(section.locator('.quote__author')).toHaveText(['Cliente de muestra, CDMX', 'Cliente de muestra']);
  });

  test('los testimonios llevan la marca de muestra, avatares neutros y no hablan de rendimientos', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#prueba-social');

    const note = section.locator('[data-proof-sample]');
    await expect(note).toHaveText('Testimonios de muestra; en producción se usan testimonios reales con autorización escrita.');
    await expect(note).toBeVisible();
    await expect(section.locator('.quote__author')).toHaveText([/muestra/, /muestra/]);

    await expect(section.locator('.quote__avatar')).toHaveText(['CM', 'CM']);
    await expect(section.locator('img')).toHaveCount(0);

    const quotes = (await section.locator('.quotes').innerText()).toLowerCase();
    for (const term of ['rendimiento', 'ganancia', 'gané', '%']) {
      expect(quotes, `los testimonios no deben mencionar «${term}»`).not.toContain(term);
    }
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#prueba-social');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#prueba-social');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#prueba-social');
    await section.screenshot({ path: `${SHOTS}/prueba-social-${testInfo.project.name}.png` });
  });
});

test.describe('Precios', () => {
  test('muestra el titular y los dos textos', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#precios');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Un modelo claro, sin letras chiquitas.');
    await expect(section.locator('.price__model')).toHaveText(
      'Cobramos una comisión sobre los activos que administramos, cobrada mensualmente. Tu comisión exacta se acuerda antes de firmar. Los costos de Interactive Brokers se cobran aparte.',
    );
    await expect(section.locator('.price__app')).toHaveText(
      'La app WealthCoach está incluida, sin costo adicional, y podrás acceder a su versión extendida cuando seas cliente de Epicurus.',
    );
  });

  test('no muestra cifras, porcentajes, rangos ni tabla de precios', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#precios');
    const text = (await section.innerText()).toLowerCase();

    expect(text, 'Precios no lleva cifras').not.toMatch(/\d/);
    for (const term of ['%', 'por ciento', '$', 'mxn', 'usd', 'desde ', 'hasta ', 'entre ']) {
      expect(text, `Precios no debe contener «${term}»`).not.toContain(term);
    }
    await expect(section.locator('table, [role="table"]')).toHaveCount(0);
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#precios');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#precios');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#precios');
    await section.screenshot({ path: `${SHOTS}/precios-${testInfo.project.name}.png` });
  });
});

test.describe('FAQ', () => {
  test('publica exactamente las 8 preguntas aprobadas, con sus respuestas', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#preguntas');

    await expect(section.locator('summary')).toHaveText(FAQ.map((item) => item.q));
    await expect(section.locator('.faq__answer')).toHaveText(FAQ.map((item) => item.a));
  });

  test('no incluye las preguntas pendientes', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('#preguntas').innerText()).toLowerCase();
    for (const pending of ['monto mínimo', 'mínimo', 'impuesto', 'qué pasa con mis datos', 'mis datos']) {
      expect(text, `la FAQ no debe incluir «${pending}»`).not.toContain(pending);
    }
  });

  test('es un acordeón accesible: una pregunta abierta a la vez, con teclado', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#preguntas');
    const items = section.locator('details');
    const summaries = section.locator('summary');

    await expect(items).toHaveCount(8);
    for (let i = 0; i < 8; i++) await expect(items.nth(i)).not.toHaveAttribute('open');

    await summaries.nth(0).click();
    await expect(items.nth(0)).toHaveAttribute('open', '');
    await expect(section.getByText(FAQ[0].a)).toBeVisible();

    // Al abrir otra, la anterior se cierra.
    await summaries.nth(2).click();
    await expect(items.nth(2)).toHaveAttribute('open', '');
    await expect(section.getByText(FAQ[2].a)).toBeVisible();
    await expect(items.nth(0)).not.toHaveAttribute('open');
    await expect(section.locator('details[open]')).toHaveCount(1);

    // Con teclado: foco en la pregunta y Enter.
    await summaries.nth(4).focus();
    await page.keyboard.press('Enter');
    await expect(items.nth(4)).toHaveAttribute('open', '');
    await expect(section.getByText(FAQ[4].a)).toBeVisible();
    await expect(section.locator('details[open]')).toHaveCount(1);

    // Volver a pulsar la abierta la cierra.
    await page.keyboard.press('Enter');
    await expect(items.nth(4)).not.toHaveAttribute('open');
    await expect(section.locator('details[open]')).toHaveCount(0);
  });

  test('la queja lleva teléfono y correo como enlaces', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#preguntas');
    await section.locator('summary').last().click();
    await expect(section.getByText(FAQ[7].a)).toBeVisible();
    await expect(section.getByRole('link', { name: '55 5280-1216' })).toHaveAttribute('href', 'tel:+525552801216');
    await expect(section.getByRole('link', { name: 'info@epicurus.com.mx' })).toHaveAttribute(
      'href',
      'mailto:info@epicurus.com.mx',
    );
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#preguntas');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#preguntas');
  });

  test('captura de pantalla con la primera pregunta abierta', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#preguntas');
    await section.locator('summary').first().click();
    await expect(section.getByText(FAQ[0].a)).toBeVisible();
    await page.waitForTimeout(600);
    await section.screenshot({ path: `${SHOTS}/faq-${testInfo.project.name}.png` });
  });
});

test('el orden de la página sigue con Confianza, Prueba social, Precios y FAQ', async ({ page }) => {
  await page.goto('/');
  const ids = await page.locator('main > section').evaluateAll((els) => els.map((el) => el.id));
  const start = ids.indexOf('confianza');
  expect(ids.slice(start, start + 4)).toEqual(['confianza', 'prueba-social', 'precios', 'preguntas']);
});

test('sin JavaScript, la FAQ funciona con details nativo y el resto se lee completo', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');

  await expect(page.locator('#prueba-social [data-quote]').first()).toBeVisible();
  await expect(page.locator('#precios .price__model')).toBeVisible();

  const faq = page.locator('#preguntas');
  await expect(faq.locator('summary')).toHaveText(FAQ.map((item) => item.q));
  await faq.locator('summary').nth(1).click();
  await expect(faq.getByText(FAQ[1].a)).toBeVisible();
  await faq.locator('summary').nth(5).click();
  await expect(faq.getByText(FAQ[5].a)).toBeVisible();
  // name="faq" nativo: la anterior se cierra sola.
  await expect(faq.locator('details[open]')).toHaveCount(1);
  await context.close();
});

test('con movimiento reducido, las tres secciones quedan completas sin animar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  for (const id of ['#prueba-social', '#precios', '#preguntas']) {
    await expect(page.locator(id)).toHaveAttribute('data-revealed', 'done');
  }

  await page.locator('#prueba-social .quotes').scrollIntoViewIfNeeded();
  for (const quote of await page.locator('[data-quote]').all()) await expect(quote).toBeVisible();
  await page.locator('#precios').scrollIntoViewIfNeeded();
  for (const line of await page.locator('[data-price-line]').all()) await expect(line).toBeVisible();

  const faq = page.locator('#preguntas');
  await faq.scrollIntoViewIfNeeded();
  await faq.locator('summary').nth(3).click();
  await expect(faq.getByText(FAQ[3].a)).toBeVisible();
  await expect(faq.locator('details[open]')).toHaveCount(1);
});

import { test, expect } from '@playwright/test';
import { SHOTS, revealSection, expectNoHorizontalOverflow, expectNoForbiddenTerms } from './helpers';

const TAG = 'Ilustrativo: datos ficticios';
const QUESTION = '¿Qué parte de mi meta de retiro está cubierta hoy?';
const ANSWER = 'Con tus datos de hoy, tu meta de retiro está cubierta en 41%. Te puedo mostrar el avance mes a mes.';
const DISCLAIMER =
  'Esto no es una recomendación de inversión. Para una recomendación, consulta a uno de nuestros analistas.';
const RECOMMENDATION_WORDS = ['te recomiendo', 'deberías comprar', 'deberías invertir', 'compra', 'vende'];

test.describe('Coach', () => {
  test('muestra el titular, la bajada, las preguntas y las dos columnas', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#coach');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Coach: tu información, explicada.');
    await expect(
      section.getByText(
        'Un asistente que usa solo tus datos autorizados para ayudarte a entender tu información, nunca para decidir por ti.',
      ),
    ).toBeVisible();

    await expect(section.getByRole('heading', { name: 'Qué puedes preguntarle' })).toBeVisible();
    const prompts = section.locator('.ask__item');
    await expect(prompts).toHaveText([
      '¿Cuánto es mi patrimonio neto hoy y cómo cambió desde el mes pasado?',
      '¿En qué gasté más este trimestre?',
      QUESTION,
      '¿Qué significa esta posición de mi portafolio?',
      /^¿Qué pasaría con mi meta si ahorro \$5,000 más al mes\?\s*Simulación$/,
    ]);
    // Solo la pregunta hipotética lleva la marca de simulación.
    await expect(section.locator('.ask__flag')).toHaveCount(1);
    await expect(prompts.last().locator('.ask__flag')).toHaveText('Simulación');

    await expect(section.getByRole('heading', { name: 'Qué lo hace confiable' })).toBeVisible();
    await expect(section.locator('.trust').first().locator('.trust__item')).toHaveText([
      'Usa solo los datos que autorizaste; no inventa cifras.',
      'Si falta un dato, lo dice.',
      'Toda simulación se identifica como tal y nunca como un hecho.',
    ]);
    await expect(section.getByRole('heading', { name: 'Qué NO hace' })).toBeVisible();
    await expect(section.locator('.trust--limits .trust__item')).toHaveText([
      'No da recomendaciones de inversión: esas las da tu asesor de Epicurus, documentadas y acordes a tu perfil.',
      'No ejecuta operaciones ni mueve dinero.',
      'No promete rendimientos ni predice mercados.',
    ]);
  });

  test('el mockup lleva solo la pregunta y la respuesta, con la etiqueta Ilustrativo', async ({ page }) => {
    await page.goto('/');
    const chat = (await revealSection(page, '#coach')).locator('[data-chat]');

    await expect(chat).toContainText(TAG);
    await expect(chat.locator('.chat__msg')).toHaveCount(2);
    await expect(chat.locator('[data-chat-question]')).toHaveText(`Usuario: ${QUESTION}`);
    await expect(chat.locator('[data-chat-answer]')).toHaveText(`Coach: ${ANSWER}`);
    await expect(chat.locator('[data-chat-typing]')).toBeHidden();
  });

  test('la leyenda obligatoria es visible, junto al mockup y en tamaño de lectura', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#coach');
    const disclaimer = section.locator('[data-coach-disclaimer]');

    await expect(disclaimer).toHaveText(DISCLAIMER);
    await expect(disclaimer).toBeVisible();
    const size = await disclaimer.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size, 'la leyenda no va en letra diminuta').toBeGreaterThanOrEqual(16);

    // Inmediatamente debajo del mockup.
    const chatBox = await section.locator('[data-chat]').boundingBox();
    const legendBox = await disclaimer.boundingBox();
    expect(legendBox!.y).toBeGreaterThan(chatBox!.y + chatBox!.height);
    expect(legendBox!.y - (chatBox!.y + chatBox!.height)).toBeLessThan(48);
  });

  test('sin recomendaciones, compra/venta ni promesas de rendimiento', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#coach');
    const text = (await section.innerText()).toLowerCase();
    for (const word of RECOMMENDATION_WORDS) {
      expect(text, `no debe aparecer «${word}» en el Coach`).not.toContain(word);
    }
    // Ningún rendimiento prometido: ni porcentajes con signo ni frases de ganancia.
    expect(text).not.toMatch(/[+\-−]\s?\d[\d.,]*\s?%/);
    for (const phrase of ['ganarás', 'vas a ganar', 'rendimiento de', 'rendimiento esperado', 'rendimientos de hasta']) {
      expect(text, `no debe aparecer «${phrase}»`).not.toContain(phrase);
    }

    // El mockup, en particular, no habla de recomendaciones ni de rendimientos.
    const chat = (await section.locator('[data-chat]').innerText()).toLowerCase();
    for (const word of ['recomend', 'rendimiento', 'deberías', 'compra', 'vende', 'invierte']) {
      expect(chat, `el mockup no debe contener «${word}»`).not.toContain(word);
    }
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#coach');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#coach');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#coach');
    await section.screenshot({ path: `${SHOTS}/coach-${testInfo.project.name}.png` });
  });
});

test.describe('Confianza y seguridad', () => {
  test('muestra el titular, custodia, seguridad de datos y regulación', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#confianza');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Hecho para que confíes.');
    await expect(section.locator('.fact__title')).toHaveText(['Custodia', 'Seguridad de datos', 'Regulación']);
    await expect(section.locator('.fact__text')).toHaveText([
      'Tu dinero y tus valores quedan en una cuenta a tu nombre en Interactive Brokers, que opera en más de 170 mercados en 40 países. IBKR es quien resguarda tu dinero; Epicurus te asesora o gestiona tus inversiones, pero no puede retirarlo ni transferirlo a terceros.',
      'Validamos tu identidad con identificación, selfie y prueba de vida, con tu consentimiento expreso para usar datos biométricos. Tus datos se alojan en AWS, en México, con cifrado.',
      'Epicurus Fund Management, Asesor Independiente, S.A.P.I. de C.V. es Asesor en Inversiones inscrito en el Registro de Asesores en Inversiones que lleva la CNBV, folios 111746 y 30031. La CNBV supervisa exclusivamente los servicios de administración de cartera y de asesoría de inversión individualizada; no supervisa otros servicios, como la app WealthCoach.',
    ]);

    // La regulación va en tamaño de lectura, no en letra diminuta.
    const size = await section
      .locator('.fact__text')
      .last()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  });

  test('muestra los tres sellos de confianza', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#confianza');
    const seals = section.locator('[data-seal]');
    await expect(seals).toHaveText([
      'Nunca mostramos una cifra que no venga de tus datos.',
      'Te decimos cuando falta información.',
      'Toda simulación está marcada como simulación.',
    ]);
    for (let i = 0; i < 3; i++) await expect(seals.nth(i)).toBeVisible();
  });

  test('el equipo es de muestra: avatares neutros, sin fotos ni logos, y lleva la marca visible', async ({ page }) => {
    await page.goto('/');
    const team = (await revealSection(page, '#confianza')).locator('[data-team]');

    await expect(
      team.getByRole('heading', {
        name: 'Detrás de WealthCoach está Epicurus, Asesor en Inversiones registrado ante la CNBV desde 2016.',
      }),
    ).toBeVisible();
    await expect(team.locator('.member__role')).toHaveText(['Dirección General', 'Asesoría de Inversiones', 'Cumplimiento']);
    await expect(team.locator('.member__name')).toHaveText(['Nombre Apellido', 'Nombre Apellido', 'Nombre Apellido']);
    await expect(team.locator('.member__avatar')).toHaveText(['NA', 'NA', 'NA']);

    const note = team.locator('[data-team-sample]');
    await expect(note).toHaveText('Contenido de muestra; se sustituye por nombres, fotos y trayectoria reales.');
    await expect(note).toBeVisible();
    expect((await team.innerText()).toLowerCase()).toContain('muestra');

    // El equipo no lleva fotografías ni logotipos de terceros: solo monogramas.
    // (La imagen «acompañamiento» de la sección va aparte, fuera de [data-team].)
    await expect(team.locator('img')).toHaveCount(0);
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#confianza');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#confianza');
    const text = (await page.locator('#confianza').innerText()).toLowerCase();
    for (const phrase of ['se puede decir', 'no se puede decir']) {
      expect(text, 'la guía interna no se renderiza').not.toContain(phrase);
    }
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#confianza');
    await section.screenshot({ path: `${SHOTS}/confianza-${testInfo.project.name}.png` });
  });
});

test('el orden de la página es Funciones, Coach y Confianza', async ({ page }) => {
  await page.goto('/');
  const ids = await page.locator('main > section').evaluateAll((els) => els.map((el) => el.id));
  const start = ids.indexOf('funciones');
  expect(ids.slice(start, start + 3)).toEqual(['funciones', 'coach', 'confianza']);
});

test('el Coach escribe la respuesta al entrar en vista y la deja completa', async ({ page }) => {
  await page.goto('/');
  const answer = page.locator('#coach [data-chat-answer]');
  // Antes de llegar, la respuesta está oculta para escribirse después.
  await expect(answer).toBeHidden();
  await revealSection(page, '#coach');
  await expect(answer).toBeVisible();
  await expect(answer).toHaveText(`Coach: ${ANSWER}`);
});

test('con movimiento reducido, Coach y Confianza quedan completos sin animar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#coach')).toHaveAttribute('data-revealed', 'done');
  await expect(page.locator('#confianza')).toHaveAttribute('data-revealed', 'done');

  await page.locator('#coach [data-chat]').scrollIntoViewIfNeeded();
  await expect(page.locator('#coach [data-chat-question]')).toBeVisible();
  await expect(page.locator('#coach [data-chat-answer]')).toHaveText(`Coach: ${ANSWER}`);
  await expect(page.locator('#coach [data-chat-typing]')).toBeHidden();
  await expect(page.locator('#coach [data-coach-disclaimer]')).toBeVisible();

  await page.locator('#confianza [data-seals]').scrollIntoViewIfNeeded();
  for (const seal of await page.locator('[data-seal]').all()) await expect(seal).toBeVisible();
  await expect(page.locator('[data-team-sample]')).toBeVisible();
});

test('sin JavaScript, la conversación y los sellos se ven completos', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('#coach [data-chat-answer]')).toHaveText(`Coach: ${ANSWER}`);
  await expect(page.locator('#coach [data-chat-answer]')).toBeVisible();
  await expect(page.locator('#coach [data-coach-disclaimer]')).toBeVisible();
  for (const seal of await page.locator('[data-seal]').all()) await expect(seal).toBeVisible();
  await context.close();
});

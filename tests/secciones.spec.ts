import { test, expect, type Page } from '@playwright/test';

const SHOTS = 'tests/screenshots';
const FORBIDDEN = ['gratis', 'seguro', 'garantizado', 'sin riesgo', 'crear cuenta'];

// Lleva la sección a la vista y espera a que termine su revelado (o a que se marque sin animación).
async function revealSection(page: Page, selector: string) {
  const section = page.locator(selector);
  await section.scrollIntoViewIfNeeded();
  await expect(section).toHaveAttribute('data-revealed', 'done', { timeout: 10_000 });
  await page.evaluate(() => document.fonts.ready);
  return section;
}

async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function expectNoForbiddenTerms(page: Page, selector: string) {
  const text = (await page.locator(selector).innerText()).toLowerCase();
  for (const word of FORBIDDEN) {
    expect(text, `no debe aparecer «${word}» en ${selector}`).not.toContain(word);
  }
}

test.describe('El problema', () => {
  test('muestra el titular, el cuerpo y el cierre', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#problema');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText(
      'Tu dinero está en muchos lugares. Tu claridad, en ninguno.',
    );
    await expect(section.getByText('repartido en bancos, afores, inmuebles, deudas e inversiones')).toBeVisible();
    await expect(section.getByText('no sabes con quién hacerlo sin conflictos de interés')).toBeVisible();
    await expect(
      section.getByText('WealthCoach te ayuda a saber qué hacer con tu dinero: lo reúne, lo ordena y te acompaña.'),
    ).toBeVisible();
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#problema');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#problema');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#problema');
    await section.screenshot({ path: `${SHOTS}/problema-${testInfo.project.name}.png` });
  });
});

test.describe('Diferenciadores', () => {
  test('muestra el titular, los tres motivos y el cierre', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#diferenciadores');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Por qué WealthCoach.');

    const reasons = section.locator('.reason');
    await expect(reasons).toHaveCount(3);
    await expect(reasons.locator('.reason__number')).toHaveText(['1', '2', '3']);
    await expect(section.getByRole('heading', { level: 3 })).toHaveText([
      'Todo tu patrimonio en un solo lugar.',
      'Un asesor independiente, no un vendedor.',
      'Tu cuenta, a tu nombre.',
      'Frente a otras opciones',
    ]);
    await expect(section.getByText('Asesor en Inversiones Independiente registrado ante la CNBV')).toBeVisible();
    await expect(section.getByText('Epicurus no puede retirarlo ni transferirlo a terceros')).toBeVisible();

    const options = section.locator('.option');
    await expect(options).toHaveCount(3);
    await expect(options.nth(0)).toContainText('A diferencia de un asesor tradicional:');
    await expect(options.nth(1)).toContainText('A diferencia de apps o roboadvisors genéricos:');
    await expect(options.nth(2)).toHaveText(
      'La IA (Coach) es una herramienta para entender tu información, nunca quien decide tus inversiones.',
    );
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#diferenciadores');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#diferenciadores');
  });

  test('no promete rendimientos', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('main').innerText()).toLowerCase();
    for (const phrase of ['rendimiento garantizado', 'rendimientos de', 'ganancias aseguradas', '% anual']) {
      expect(text, `no debe aparecer «${phrase}»`).not.toContain(phrase);
    }
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#diferenciadores');
    await section.screenshot({ path: `${SHOTS}/diferenciadores-${testInfo.project.name}.png` });
  });
});

test.describe('Movimiento', () => {
  test('el panel del Hero queda completo poco después de cargar, sin necesidad de scroll', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'En escritorio el panel se despliega al cargar; en móvil, con el scroll');
    await page.goto('/');

    // Revelado por tiempo: a los 2 s de cargar, todas las celdas están completas y sin haber hecho scroll.
    await page.waitForTimeout(2_000);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const cells = await page.locator('.panel .cell').evaluateAll((els) =>
      els.map((el) => ({ clip: getComputedStyle(el).clipPath, opacity: getComputedStyle(el).opacity })),
    );
    expect(cells).toHaveLength(3);
    for (const cell of cells) expect(cell).toEqual({ clip: 'none', opacity: '1' });
    expect(await page.locator('.panel').evaluate((el) => getComputedStyle(el).clipPath)).toBe('none');
  });

  test('con movimiento reducido todo el contenido queda visible sin animar', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('#problema')).toHaveAttribute('data-revealed', 'done');
    await expect(page.locator('#diferenciadores')).toHaveAttribute('data-revealed', 'done');
    await expect(page.locator('.problema__statement')).toBeVisible();
    await expect(page.locator('.reason__text').last()).toBeVisible();
  });
});

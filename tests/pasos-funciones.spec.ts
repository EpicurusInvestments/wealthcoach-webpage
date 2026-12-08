import { test, expect } from '@playwright/test';
import { SHOTS, revealSection, expectNoHorizontalOverflow, expectNoForbiddenTerms } from './helpers';

const TAG = 'Ilustrativo: datos ficticios';

test.describe('Cómo funciona', () => {
  test('muestra el titular, los cuatro pasos y qué necesitas a la mano', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#como-funciona');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Empezar es simple. En cuatro pasos.');
    await expect(section.locator('.step__number')).toHaveText(['1', '2', '3', '4']);
    await expect(section.locator('.step__title')).toHaveText([
      'Valida tu identidad.',
      'Revisamos tu expediente.',
      'Abres tu cuenta en Interactive Brokers.',
      'Firmas con Epicurus y empieza el acompañamiento.',
    ]);
    await expect(section.getByText('identificación, selfie y prueba de vida')).toBeVisible();
    await expect(section.getByText('Las áreas Financiera, Legal y PLD/FT lo revisan al mismo tiempo.')).toBeVisible();
    await expect(section.getByText('IBKR te pide confirmar, firmas sus contratos')).toBeVisible();

    await expect(section.getByRole('heading', { name: 'Qué necesitas a la mano' })).toBeVisible();
    await expect(section.locator('.docs__item')).toHaveText([
      'INE o pasaporte',
      'Constancia de Situación Fiscal',
      'Comprobante de domicilio',
      'Estado de cuenta con cuenta y CLABE (o SWIFT) visibles',
    ]);
  });

  test('no promete plazos de apertura', async ({ page }) => {
    await page.goto('/');
    const text = (await page.locator('#como-funciona').innerText()).toLowerCase();
    for (const phrase of ['24 h', 'horas', 'minutos', 'días hábiles', 'inmediat']) {
      expect(text, `no debe aparecer «${phrase}»`).not.toContain(phrase);
    }
  });

  test('el botón «Ver cómo funciona» del Hero lleva a la sección', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Ver cómo funciona' }).click();
    await expect(page.locator('#como-funciona .como__title')).toBeInViewport({ timeout: 5_000 });
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#como-funciona');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#como-funciona');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#como-funciona');
    await section.screenshot({ path: `${SHOTS}/como-funciona-${testInfo.project.name}.png` });
  });
});

test.describe('Funciones del producto', () => {
  test('muestra el titular, las cinco funciones y el servicio de inversión', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#funciones');

    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Una vista completa de tu vida financiera.');
    await expect(section.locator('.tile__title')).toHaveText([
      'Ve lo que tienes y lo que debes en una sola pantalla.',
      'Entiende de dónde viene y a dónde va tu dinero.',
      'Ponle número y fecha a lo que quieres lograr.',
      'Sube tu estado de cuenta y tú decides qué entra.',
      'Consulta tu cuenta de inversión desde la app.',
      'El servicio de inversión',
    ]);
    await expect(section.getByText('elimina el original', { exact: false })).toBeVisible();
    await expect(section.getByText('Tu cuenta sigue siendo tuya.', { exact: false })).toBeVisible();

    await expect(section.locator('.service')).toHaveText([
      'Asesoría: Epicurus te recomienda; tú decides cada operación.',
      'Gestión: con tu contrato, Epicurus opera dentro de tu perfil y del Marco General de Actuación.',
      'Ejecución: tú instruyes; no es una recomendación.',
    ]);
    await expect(
      section.getByText('El Coach solo consulta en modo lectura la información en Epicurus, no a IBKR.'),
    ).toBeVisible();
  });

  test('los mockups usan datos ficticios consistentes y llevan la etiqueta', async ({ page }) => {
    await page.goto('/');
    const section = await revealSection(page, '#funciones');
    const mocks = section.locator('figure.mock');
    await expect(mocks).toHaveCount(5);
    for (let i = 0; i < 5; i++) await expect(mocks.nth(i)).toContainText(TAG);

    const patrimonio = mocks.nth(0);
    await expect(patrimonio).toContainText('MX$2,411,950');
    await expect(patrimonio).toContainText('MX$227,600');
    await expect(patrimonio).toContainText('MX$2,184,350');
    await expect(mocks.nth(1)).toContainText('$72,500');
    await expect(mocks.nth(1)).toContainText('$48,300');
    await expect(mocks.nth(1)).toContainText('$24,200');
    await expect(mocks.nth(2)).toContainText('$117,000 de $150,000');
    await expect(mocks.nth(2)).toContainText('$328,000 de $800,000');
    await expect(mocks.nth(3)).toContainText('Ingreso laboral');
    await expect(mocks.nth(3)).toContainText('Vivienda');
  });

  test('el Portafolio muestra valor y peso, sin P&L ni rendimientos', async ({ page }) => {
    await page.goto('/');
    const portfolio = (await revealSection(page, '#funciones')).locator('[data-portafolio]');
    const text = await portfolio.innerText();

    for (const ticker of ['VOO', 'QQQ', 'AAPL']) expect(text).toContain(ticker);
    await expect(portfolio.locator('.position__weight')).toHaveText(['22%', '17%', '10%']);
    // Valores en pesos, a escala de la cuenta de IBKR que muestra Patrimonio (MX$1,412,600).
    await expect(portfolio.locator('.position__value')).toHaveText(['MX$310,770', 'MX$240,140', 'MX$141,260']);

    for (const term of ['p&l', 'rendimiento', 'ganancia', 'pérdida', 'plusvalía']) {
      expect(text.toLowerCase(), `no debe aparecer «${term}»`).not.toContain(term);
    }
    // Ningún porcentaje con signo (+8.07%, −2%) y ningún % fuera de la columna de peso.
    expect(text).not.toMatch(/[+\-−]\s?\d[\d.,]*\s?%/);
    expect(text.match(/%/g)).toHaveLength(3);
  });

  test('sin desbordamiento horizontal ni términos prohibidos', async ({ page }) => {
    await page.goto('/');
    await revealSection(page, '#funciones');
    await expectNoHorizontalOverflow(page);
    await expectNoForbiddenTerms(page, '#funciones');
  });

  test('captura de pantalla', async ({ page }, testInfo) => {
    await page.goto('/');
    const section = await revealSection(page, '#funciones');
    await section.screenshot({ path: `${SHOTS}/funciones-${testInfo.project.name}.png` });
  });
});

test('con movimiento reducido, Cómo funciona y Funciones quedan visibles sin animar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('#como-funciona')).toHaveAttribute('data-revealed', 'done');
  await expect(page.locator('#funciones')).toHaveAttribute('data-revealed', 'done');
  await expect(page.locator('.step').last()).toBeVisible();
  await expect(page.locator('[data-tile]').last()).toBeVisible();
});

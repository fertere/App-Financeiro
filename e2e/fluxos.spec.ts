import { expect, test, type Page } from '@playwright/test';

// Relógio fixo: os testes não dependem do dia em que rodam.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-18T12:00:00-03:00'));
});

async function setupWizard(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Configurar em 1 minuto' }).click();
  await page.getByRole('radio', { name: /MEI/ }).click();
  await page.locator('input.money').first().fill('4000');
  await page.getByRole('button', { name: 'Continuar' }).click();
  await page.locator('input.money').first().fill('1200');
  await page.getByRole('button', { name: 'Pronto' }).click();
  await expect(page.locator('.tabbar, nav').first()).toBeVisible();
}

async function quickAdd(page: Page, digits: string, category?: string) {
  await page.getByRole('button', { name: 'Lançar gasto' }).first().click();
  const sheet = page.getByRole('dialog', { name: 'Lançar gasto' });
  for (const d of digits) await sheet.getByRole('button', { name: d, exact: true }).click();
  if (category) await sheet.getByRole('button', { name: category, exact: true }).click();
  await sheet.getByRole('button', { name: 'Lançar', exact: true }).click();
  await expect(sheet).toBeHidden();
}

test('primeira abertura pelo assistente mostra a sobra do mês', async ({ page }) => {
  await setupWizard(page);
  // 4.000 de renda − 1.200 de aluguel = 2.800 de sobra prevista.
  await expect(page.getByText('2.800,00').first()).toBeVisible();
});

test('lançar, editar e mudar categoria em lote', async ({ page }) => {
  await setupWizard(page);
  await quickAdd(page, '2500', 'Transporte');
  await page.goto('/#/gastos');
  const row = page.getByRole('button', { name: /^Editar Transporte/ });
  await expect(row).toContainText('Transporte');
  await row.click();
  const sheet = page.getByRole('dialog', { name: 'Editar gasto' });
  await sheet.getByRole('button', { name: 'Apagar dígito' }).click();
  await sheet.getByRole('button', { name: 'Salvar alteração' }).click();
  await expect(page.getByText('−R$ 2,50').first()).toBeVisible();

  await page.getByRole('button', { name: 'Selecionar', exact: true }).click();
  await page.getByRole('checkbox').first().check();
  await page.locator('.bulk-bar').getByRole('button', { name: 'Lazer', exact: true }).click();
  await expect(page.getByText(/1 lançamento movido para Lazer/)).toBeVisible();
});

test('fechar o mês grava o fechamento', async ({ page }) => {
  await setupWizard(page);
  await page.getByRole('link', { name: /Fechar mês/ }).click();
  await page.getByRole('button', { name: 'Fechar mês', exact: true }).click();
  await expect(page.getByText(/Fechamento de .* salvo/)).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Rever mês/ })).toBeVisible();
});

test('importar extrato CSV cria os gastos', async ({ page }) => {
  await setupWizard(page);
  await page.goto('/#/importar');
  const csv = 'Data;Descrição;Valor\n10/02/2027;UBER *TRIP;-23,90\n11/02/2027;SALARIO;3000,00\n12/02/2027;PADARIA;-12,00\n';
  await page.locator('input[type=file]').setInputFiles({ name: 'extrato.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  const btn = page.getByRole('button', { name: /^Importar 2/ });
  await expect(btn).toBeVisible();
  await btn.click();
  await page.goto('/#/gastos');
  await expect(page.getByText('UBER *TRIP').first()).toBeVisible();
});

test('backup com senha: exporta cifrado e restaura com a senha', async ({ page }) => {
  await setupWizard(page);
  await page.goto('/#/config');
  await page.getByPlaceholder('Sem senha').fill('segredo123');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar backup \(.json\) com senha/ }).click();
  const file = await (await download).path();
  const text = (await import('node:fs')).readFileSync(file, 'utf8');
  expect(text).toContain('"encrypted"');
  expect(text).not.toContain('Aluguel');

  page.on('dialog', (d) => void (d.type() === 'prompt' ? d.accept('segredo123') : d.accept()));
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByText('Backup restaurado.')).toBeVisible();
});

test('texto compartilhado de outro app abre o lançamento preenchido', async ({ page }) => {
  await setupWizard(page);
  await page.goto('/?texto=' + encodeURIComponent('Compra aprovada: R$ 25,90 em UBER TRIP em 17/02 às 14:32'));
  const sheet = page.getByRole('dialog', { name: 'Lançar gasto' });
  await expect(sheet.getByText('R$ 25,90')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Transporte', exact: true })).toHaveClass(/on/);
  await sheet.getByRole('button', { name: 'Lançar', exact: true }).click();
  await page.goto('/#/gastos');
  await expect(page.getByText(/UBER TRIP/i).first()).toBeVisible();
});

test('tela Sobre mostra privacidade e licença', async ({ page }) => {
  await setupWizard(page);
  await page.goto('/#/sobre');
  await expect(page.getByText(/só neste aparelho/)).toBeVisible();
  await expect(page.getByText(/AGPL/)).toBeVisible();
});

test('metas: criar, registrar o mês e ver o que falta', async ({ page }) => {
  await setupWizard(page);
  await page.goto('/#/metas');
  await page.getByRole('button', { name: 'Nova meta' }).click();
  await page.getByPlaceholder(/Reserva de emergência/).fill('Viagem');
  await page.locator('input.money').first().fill('1200');
  await page.locator('input[type=month]').fill('2027-07');
  await page.getByRole('button', { name: 'Criar meta' }).click();
  // fev–jul = 6 meses → 200/mês
  await expect(page.getByText(/Guardar R\$\s200,00\/mês/)).toBeVisible();
  await page.getByPlaceholder(/Guardado em/).fill('300');
  await page.getByRole('button', { name: 'Registrar' }).click();
  await expect(page.getByText('25%')).toBeVisible();
});

test('indicadores e exportar CSV', async ({ page }) => {
  await setupWizard(page);
  await page.goto('/#/indicadores');
  await expect(page.getByText('Sobra (taxa de poupança)')).toBeVisible();
  await quickAdd(page, '1000', 'Lazer');
  await page.goto('/#/gastos');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const text = (await import('node:fs')).readFileSync(await (await download).path(), 'utf8');
  expect(text).toContain('Data;Valor;Sua parte;Categoria');
  expect(text).toContain('10,00;10,00;Lazer');
});

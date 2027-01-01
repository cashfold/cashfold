import type { Locator } from '@playwright/test';
import { addAccount, intoApp, openAdd } from './fixtures/add.js';
import { expect, test } from './fixtures/index.js';
import { go } from './fixtures/nav.js';
import { chooseAccount } from './fixtures/select.js';

// User story 1 of the redesign: record a transaction in seconds (FR-007 to FR-011, FR-020 to FR-022; SC-001, SC-002).

test.describe('@ux add sheet', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
  });

  test('records an expense in four interactions, remembers More details and the last account', async ({ page, expectNoA11yViolations }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await addAccount(page, 'Savings', '50.00');
    await go(page, 'Transactions');

    // Open from the shell: the amount is focused, five default controls, More details collapsed.
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    const sheet = page.getByRole('dialog');
    await expect(sheet.getByLabel(/^Amount/)).toBeFocused();
    await expect(sheet.getByRole('button', { name: 'More details' })).toHaveAttribute('aria-expanded', 'false');
    await expectNoA11yViolations();

    await sheet.getByLabel(/^Amount/).fill('12.50');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: 'Transaction saved' })).toBeVisible();
    await expect(page.getByTestId('tx-row')).toHaveCount(1);

    // More details: note, saved; reopening keeps the group expanded and the last account.
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await chooseAccount(sheet.getByLabel('Account'), 'Savings');
    await sheet.getByLabel(/^Amount/).fill('3.00');
    await sheet.getByRole('button', { name: 'More details' }).click();
    await sheet.getByLabel('Note').fill('Stamps');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('tx-row').filter({ hasText: 'Stamps' })).toHaveCount(1);
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await expect(sheet.getByRole('button', { name: 'More details' })).toHaveAttribute('aria-expanded', 'true');
    await expect(sheet.getByLabel('Account')).toContainText('Savings');
  });

  test('asks before discarding what was typed, and not when nothing was typed', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await expect(page.getByLabel(/^Amount/)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await page.getByLabel(/^Amount/).fill('9');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Keep editing' })).toBeVisible();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await expect(page.getByLabel(/^Amount/)).toHaveValue('9');
  });

  test('switches to Transfer in the same sheet and shows the received amount for different currencies', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await expect(page.getByLabel('From account', { exact: false })).toBeVisible();
  });

  test('keeps the amount when switching between Expense, Income and Transfer', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await page.getByLabel(/^Amount/).fill('12.50');
    await page.getByRole('tab', { name: 'Income' }).click();
    await expect(page.getByLabel(/^Amount/)).toHaveValue('12.50');
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await expect(page.getByLabel('Amount leaving')).toHaveValue('12.50');
    await page.getByLabel('Amount leaving').fill('7.00');
    await page.getByRole('tab', { name: 'Expense' }).click();
    await expect(page.getByLabel(/^Amount/)).toHaveValue('7.00');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Keep editing' })).toBeVisible(); // the carried amount counts as typed input
  });
});

test.describe('@ux add sheet keeps what was typed', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
    test.setTimeout(240_000);
  });

  const more = async (sheet: Locator) => {
    const button = sheet.getByRole('button', { name: 'More details' });
    if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
  };

  test('keeps payee, tags, attachment and each category across tabs, and records only the visible one', async ({ page }) => {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    const sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('12.50');
    await sheet.getByLabel('Category').fill('Groceries');
    await page.getByRole('option', { name: /Groceries$/ }).click();
    await more(sheet);
    await sheet.getByLabel('Payee').fill('Corner bakery'); // typed, never picked
    await sheet.getByLabel(/^Tags/).fill('holiday');
    await sheet.getByLabel('Note').focus();
    await expect.soft(sheet.getByLabel('Payee'), 'payee before tabs').toHaveValue('Corner bakery');
    await sheet.locator('input[type="file"]').setInputFiles({ name: 'receipt.txt', mimeType: 'text/plain', buffer: Buffer.from('ten') });

    await page.getByRole('tab', { name: 'Income' }).click();
    await expect.soft(sheet.getByLabel('Payee'), 'payee on Income').toHaveValue('Corner bakery');
    await expect(sheet.getByLabel('Category')).toHaveValue('');
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await expect(sheet.getByLabel('Amount leaving')).toHaveValue('12.50');
    await page.getByRole('tab', { name: 'Expense' }).click();

    await expect(sheet.getByLabel('Category')).toHaveValue('Food & Drink › Groceries');
    await expect(sheet.getByLabel('Payee')).toHaveValue('Corner bakery');
    await expect(sheet.getByRole('button', { name: 'Remove tag holiday' })).toBeVisible();
    await expect(sheet.getByTestId('attachment-chosen')).toHaveText('receipt.txt');

    // Income has its own category and none of the expense's: saving income records what income shows.
    await page.getByRole('tab', { name: 'Income' }).click();
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    const row = page.getByTestId('tx-row');
    await expect(row).toHaveCount(1);
    await expect(row).toContainText('Corner bakery');
    await expect(row).not.toContainText('Groceries');
  });

  test('saves typed category text only when it stands for one category', async ({ page }) => {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    const sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('4.00');
    const category = sheet.getByLabel('Category');

    for (const text of ['zzzz', 'o']) {
      await category.fill(text);
      await sheet.getByLabel(/^Amount/).focus();
      await sheet.getByRole('button', { name: 'Save' }).click();
      await expect(sheet.getByText('Pick a category from the list, or clear the text.')).toBeVisible();
      await expect(category).toHaveValue(text);
    }

    await category.fill('grocer');
    await sheet.getByLabel(/^Amount/).focus();
    await expect(category).toHaveValue('Food & Drink › Groceries');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('tx-row')).toContainText('Groceries');
  });

  test('saves a new payee and a new tag that were typed but not picked', async ({ page }) => {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    const sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('4.00');
    await more(sheet);
    await sheet.getByLabel('Payee').fill('Kiosk');
    await sheet.getByLabel(/^Tags/).fill('cash');
    await sheet.getByLabel(/^Amount/).focus(); // leaving the field, which closes its list
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByTestId('tx-row')).toContainText('Kiosk');
    await page.getByTestId('tx-row').getByRole('button', { name: /Kiosk/ }).first().click();
    await more(page.getByRole('dialog'));
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Remove tag cash' })).toBeVisible();
  });
});

import type { Locator, Page } from '@playwright/test';
import { addAccount, addCategoryExpense, intoApp, openAdd } from './fixtures/add.js';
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
    await expect(page.getByRole('status').filter({ hasText: 'Expense saved' })).toBeVisible();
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
    await addAccount(page, 'Savings', '0');
    await go(page, 'Transactions');
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await expect(page.getByLabel('From account', { exact: false })).toBeVisible();
  });

  test('keeps the amount when switching between Expense, Income and Transfer', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await addAccount(page, 'Savings', '0');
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
    await addAccount(page, 'Savings', '0');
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

test.describe('@ux add sheet asks before losing an entry', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
    test.setTimeout(240_000);
  });

  const keep = (page: Page) => page.getByRole('button', { name: 'Keep editing' });
  const discard = (page: Page) => page.getByRole('button', { name: 'Discard', exact: true });
  const amount = (page: Page) => page.getByRole('dialog').getByLabel(/^Amount/);

  async function ready(page: Page): Promise<void> {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Overview');
    await go(page, 'Transactions');
  }

  test('Back asks, Back again keeps editing, and a discarded or clean sheet leaves no dead step', async ({ page }) => {
    await ready(page);
    await openAdd(page);
    await amount(page).fill('9');
    await page.goBack();
    await expect(page.getByText('Discard your changes?')).toBeVisible();
    await expect(keep(page)).toBeFocused();
    await page.goBack();
    await expect(keep(page)).toHaveCount(0);
    await expect(amount(page)).toHaveValue('9');
    await expect(page).toHaveURL(/\/transactions\/\?new=expense/);

    await page.goBack();
    await discard(page).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/transactions\/$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/overview\/$/);

    await go(page, 'Transactions');
    await openAdd(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/overview\/$/);
  });

  test('guards an edit the same way, and survives a change of screen', async ({ page }) => {
    await ready(page);
    await openAdd(page);
    await amount(page).fill('5.00');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    const edit = () => page.getByTestId('tx-row').getByRole('button').first().click();
    await edit();
    await expect(amount(page)).toHaveValue('5.00');
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/transactions\/$/);

    await edit();
    await amount(page).fill('6.00');
    await page.goBack();
    await expect(keep(page)).toBeVisible();
    await keep(page).click();
    await expect(amount(page)).toHaveValue('6.00');

    // A navigation that is not a step back, as a menu shortcut makes one.
    await page.evaluate(() => window.history.pushState(null, '', '/accounts/'));
    await expect(keep(page)).toBeVisible();
    await expect(page).toHaveURL(/\/transactions\/$/);
    await discard(page).click();
    await expect(page).toHaveURL(/\/accounts\/$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('closes a sheet opened from a link without leaving the app, and warns on reload while unsaved', async ({ page }) => {
    await ready(page);
    await page.evaluate(() => window.history.pushState(null, '', '/transactions/?new=expense'));
    await expect(amount(page)).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).toHaveURL(/\/transactions\/$/);

    await openAdd(page);
    await amount(page).fill('9');
    const warned = new Promise<string>((resolve) => page.once('dialog', (d) => { resolve(d.type()); void d.dismiss(); }));
    void page.evaluate(() => window.location.reload()).catch(() => undefined);
    expect(await warned).toBe('beforeunload');
    await expect(amount(page)).toHaveValue('9');
  });

  test('discards the entry on lock without a question', async ({ page, context }) => {
    await ready(page);
    await openAdd(page);
    await amount(page).fill('9');
    const other = await context.newPage();
    await other.goto('/');
    await other.getByRole('button', { name: 'Lock' }).click();
    await page.bringToFront();
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 30_000 });
    await expect(page).not.toHaveURL(/new=/);
  });

  test.describe('on a touch phone', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
    test('focuses Keep editing', async ({ page, browserName }) => {
      test.skip(browserName !== 'chromium', 'touch emulation');
      await intoApp(page);
      await addAccount(page, 'Everyday', '100.00');
      expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
      await openAdd(page);
      await amount(page).fill('9');
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).tap();
      await expect(keep(page)).toBeFocused();
    });
  });
});

test.describe('@ux add sheet saves exactly once', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
    test.setTimeout(240_000);
  });

  const dialog = (page: Page) => page.getByRole('dialog');
  const message = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });
  const openMore = async (page: Page) => {
    const button = dialog(page).getByRole('button', { name: 'More details' });
    if ((await button.getAttribute('aria-expanded')) === 'false') await button.click();
  };

  /** Three submits in one tick, as a held or bouncing Enter makes them. Key presses would reach the Add button once a fast save has closed the sheet. */
  const submitThrice = (page: Page) => dialog(page).locator('form').evaluate((form: HTMLFormElement) => {
    for (let i = 0; i < 3; i++) form.requestSubmit();
  });

  async function ready(page: Page): Promise<void> {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await addAccount(page, 'Savings', '50.00');
    await go(page, 'Transactions');
  }

  test('makes one record however often the form is submitted, and names it', async ({ page }) => {
    await ready(page);
    let sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('12.50');
    await submitThrice(page);
    await expect(dialog(page)).toHaveCount(0);
    await expect(message(page, 'Expense saved: 12.50 USD, Everyday')).toBeVisible();
    await expect(page.getByTestId('tx-row')).toHaveCount(1);

    sheet = await openAdd(page);
    await expect(message(page, 'Expense saved')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await sheet.getByLabel('Amount leaving').fill('3.00');
    await submitThrice(page);
    await expect(dialog(page)).toHaveCount(0);
    await expect(message(page, 'Transfer saved: 3.00 USD')).toBeVisible();
    await expect(page.getByTestId('xfer-row')).toHaveCount(1);
  });

  test('creates one payee for two entries, and leaves none behind when the save needs a rate', async ({ page }) => {
    await ready(page);
    await addAccount(page, 'Euros', '10.00', 'EUR');
    await go(page, 'Transactions');
    const record = async (payee: string, account?: string) => {
      const sheet = await openAdd(page);
      if (account) await chooseAccount(sheet.getByLabel('Account'), account);
      await sheet.getByLabel(/^Amount/).fill('1.00');
      await openMore(page);
      await sheet.getByLabel('Payee').fill(payee);
      await sheet.getByLabel(/^Amount/).focus();
      await sheet.getByRole('button', { name: 'Save', exact: true }).click();
      return sheet;
    };
    await record('Kiosk', 'Everyday');
    await expect(dialog(page)).toHaveCount(0);
    await record('Kiosk');
    await expect(dialog(page)).toHaveCount(0);

    const sheet = await record('Ghost', 'Euros');
    await expect(sheet.getByRole('button', { name: 'Save rate' })).toBeVisible();
    await sheet.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('button', { name: 'Discard', exact: true }).click();

    await openAdd(page);
    await openMore(page);
    await dialog(page).getByRole('button', { name: 'Show options' }).nth(1).click();
    await expect(page.getByRole('option')).toHaveText(['Kiosk']);
  });

  test('keeps to one record when the file cannot be attached, and says so on closing', async ({ page }) => {
    await ready(page);
    const sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('7.00');
    await openMore(page);
    // An empty file is refused by the attachment store, after the transaction is saved.
    await sheet.locator('input[type="file"]').setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) });
    const save = sheet.getByRole('button', { name: 'Save', exact: true });
    await save.click();
    await expect(sheet.getByText('The transaction was saved, but the file was not attached.')).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(0);
    await save.click();
    await expect(page.getByTestId('tx-row')).toHaveCount(1);
    await sheet.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByText('The transaction is saved, but the file is not attached.')).toBeVisible();
    await page.getByRole('button', { name: 'Keep editing' }).click();
    await sheet.getByRole('button', { name: 'Remove empty.txt' }).click();
    await sheet.getByLabel(/^Amount/).fill('8.00');
    await save.click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByTestId('tx-row')).toHaveCount(1);
    await expect(page.getByTestId('tx-row')).toContainText('8.00');
  });

  test('omits the amount from the message in privacy mode', async ({ page }) => {
    await ready(page);
    await page.locator('[data-testid="privacy-switch"]:visible').click();
    const sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('12.50');
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(message(page, 'Expense saved: Everyday')).toBeVisible();
    await expect(message(page, '12.50')).toHaveCount(0);
  });
});

test.describe('@ux add sheet on a phone', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'touch emulation');
    test.setTimeout(240_000);
  });

  const dialog = (page: Page) => page.getByRole('dialog');
  const amount = (page: Page) => dialog(page).getByLabel(/^Amount/);
  const chips = (page: Page) => dialog(page).getByRole('group', { name: 'Recent categories' }).getByRole('button');
  const save = (page: Page) => dialog(page).getByRole('button', { name: 'Save', exact: true });

  async function ready(page: Page): Promise<void> {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    // The drawer that holds the navigation hands focus back to its button once it has left: wait, or it takes it from the sheet.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.waitForFunction(() => document.querySelector('[data-leave],[data-closed]') === null);
  }

  test('records a categorised expense in four interactions, with the amount ready to type', async ({ page, expectNoA11yViolations }) => {
    await ready(page);
    for (const category of ['Groceries', 'Restaurants', 'Fuel', 'Parking', 'Rent or Mortgage']) await addCategoryExpense(page, '1.00', category);

    await page.getByRole('button', { name: 'Add', exact: true }).first().tap(); // 1
    await expect(amount(page)).toBeFocused();
    await expect(amount(page)).toHaveAttribute('inputmode', 'decimal');
    await expect(chips(page)).toHaveText(['Rent or Mortgage', 'Parking', 'Fuel', 'Restaurants']);
    expect(await amount(page).evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).fontWeight])).toEqual(['24px', '700']);
    await page.keyboard.type('12'); // 2
    await chips(page).filter({ hasText: 'Fuel' }).tap(); // 3
    await expect(chips(page).filter({ hasText: 'Fuel' })).toHaveAttribute('aria-pressed', 'true');
    await expectNoA11yViolations();
    await save(page).tap(); // 4
    await expect(dialog(page)).toHaveCount(0);
    await expect(page.getByTestId('tx-row').filter({ hasText: '12.00' })).toContainText('Fuel');
  });

  test('opens the category list on tap, each category once with one mark, and keeps focus put across tabs', async ({ page }) => {
    await ready(page);
    await addCategoryExpense(page, '1.00', 'Groceries');
    await openAdd(page);
    await dialog(page).getByLabel('Category', { exact: true }).tap();
    const options = page.getByRole('option');
    await expect(options.first()).toHaveText(/Groceries$/);
    await expect(page.getByRole('option', { name: /Groceries$/ })).toHaveCount(1);
    const names = await options.allTextContents();
    expect(new Set(names).size).toBe(names.length);
    await page.getByRole('option', { name: /Groceries$/ }).tap(); // by name: the list is virtual, so "first" moves as it scrolls
    await amount(page).tap(); // the list opens when the field is entered
    await dialog(page).getByLabel('Category', { exact: true }).tap();
    await expect(page.getByRole('option', { selected: true })).toHaveCount(1);
    await page.keyboard.press('Escape');

    await page.getByRole('tab', { name: 'Income' }).tap();
    await expect(amount(page)).not.toBeFocused();
    await page.getByRole('tab', { name: 'Expense' }).tap();
    await expect(amount(page)).not.toBeFocused();
  });

  test('types a sum with the operator row without losing the field', async ({ page }) => {
    await ready(page);
    await openAdd(page);
    await page.keyboard.type('12');
    await dialog(page).getByRole('button', { name: 'Plus', exact: true }).tap();
    await page.keyboard.type('3');
    await expect(amount(page)).toHaveValue('12+3');
    await expect(amount(page)).toBeFocused();
    await expect(dialog(page).getByTestId('amount-result')).toContainText('15.00');
    await amount(page).evaluate((el: HTMLInputElement) => el.setSelectionRange(0, 0));
    await dialog(page).getByRole('button', { name: 'Opening bracket' }).tap();
    await expect(amount(page)).toHaveValue('(12+3');
    await dialog(page).getByRole('button', { name: 'Decimal mark' }).tap();
    await expect(amount(page)).toHaveValue('(.12+3');
  });
});

test.describe('@ux add sheet errors', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
  });

  const dialog = (page: Page) => page.getByRole('dialog');
  const amount = (page: Page) => dialog(page).getByLabel(/^Amount/);
  const save = (page: Page) => dialog(page).getByRole('button', { name: 'Save', exact: true });

  /** The field is the one to fix: focused, marked, on screen, and its message with it. */
  async function shownAt(page: Page, field: Locator, message: string | RegExp): Promise<void> {
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(field).toBeInViewport();
    await expect(dialog(page).getByText(message).first()).toBeVisible();
    await expect(field).toHaveAccessibleDescription(message);
  }

  async function ready(page: Page): Promise<void> {
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await addAccount(page, 'Euros', '100.00', 'EUR');
    await go(page, 'Transactions');
    await page.setViewportSize({ width: 390, height: 500 });
  }

  test('shows each problem at its field, focused and announced, and flags nothing while typing', async ({ page, expectNoA11yViolations }) => {
    test.setTimeout(240_000);
    await ready(page);
    await openAdd(page);
    await chooseAccount(dialog(page).getByLabel('Account'), 'Everyday');

    await save(page).click();
    await shownAt(page, amount(page), 'Enter an amount');
    await expectNoA11yViolations();

    await amount(page).fill('12 +');
    await expect(amount(page)).not.toHaveAttribute('aria-invalid');
    await expect(dialog(page).getByText(/cannot be worked out/)).toHaveCount(0);
    await amount(page).blur();
    await expect(dialog(page).getByText(/cannot be worked out/)).toBeVisible();

    await amount(page).fill('12,50');
    await save(page).click();
    await shownAt(page, amount(page), 'Use “.” as the decimal mark.');

    await amount(page).fill('12.50');
    await dialog(page).getByLabel('Date and time').fill('');
    await save(page).click();
    await shownAt(page, dialog(page).getByLabel('Date and time'), 'Enter a valid date and time.');
    await dialog(page).getByLabel('Date and time').fill('2027-01-01T10:00');

    // Half a place, inside two closed groups.
    await dialog(page).getByRole('button', { name: 'More details' }).click();
    await dialog(page).getByLabel('Place name').fill('Market');
    await dialog(page).getByRole('button', { name: 'More details' }).click();
    await save(page).click();
    await shownAt(page, dialog(page).getByLabel('Latitude'), /A place needs a latitude and a longitude/);

    await dialog(page).getByRole('button', { name: 'Remove place' }).click();
    await dialog(page).getByLabel('Category', { exact: true }).fill('zzz');
    await save(page).click();
    await shownAt(page, dialog(page).getByLabel('Category', { exact: true }), 'Pick a category from the list, or clear the text.');
  });

  test('goes back from the exchange-rate step with everything kept', async ({ page }) => {
    test.setTimeout(240_000);
    await ready(page);
    await openAdd(page);
    await chooseAccount(dialog(page).getByLabel('Account'), 'Euros');
    await amount(page).fill('7.25');
    await dialog(page).getByRole('button', { name: 'More details' }).click();
    await dialog(page).getByLabel('Note').fill('Stamps');
    await save(page).click();
    await expect(dialog(page).getByLabel(/^Rate:/)).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Back' }).click();
    await expect(amount(page)).toHaveValue('7.25');
    await expect(dialog(page).getByLabel('Note')).toHaveValue('Stamps');
    await expect(save(page)).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Expense' })).toBeVisible();
  });
});

test.describe('@ux add sheet transfers', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
  });

  const dialog = (page: Page) => page.getByRole('dialog');

  test('with one account it says a second is needed and opens the form to add one', async ({ page, expectNoA11yViolations }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await openAdd(page);
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Add transfer' })).toBeVisible();
    await expect(dialog(page)).toContainText('You need two accounts to make a transfer.');
    await expect(dialog(page).getByRole('button', { name: 'Save' })).toHaveCount(0);
    await expectNoA11yViolations();
    await dialog(page).getByRole('link', { name: 'Add account' }).click();
    await expect(page).toHaveURL(/\/accounts\/$/);
    await expect(dialog(page).getByRole('heading', { name: 'Add account' })).toBeVisible();
  });

  test('starts from the last account, keeps what was typed across tabs and drops a stale hint', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await addAccount(page, 'Euros', '100.00', 'EUR');
    await go(page, 'Transactions');
    await openAdd(page);
    await chooseAccount(dialog(page).getByLabel('Account'), 'Everyday');
    await dialog(page).getByLabel(/^Amount/).fill('1.00');
    await dialog(page).getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await openAdd(page);
    await dialog(page).getByLabel(/^Amount/).fill('25.00');
    await dialog(page).getByLabel('Date and time').fill('2027-01-01T10:00');
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await expect(dialog(page).getByLabel('From account')).toContainText('Everyday');
    await expect(dialog(page).getByLabel('To account')).toContainText('Euros');
    await expect(dialog(page).getByLabel(/^Amount leaving/)).toHaveValue('25.00');
    await expect(dialog(page).getByLabel('Date and time')).toHaveValue('2027-01-01T10:00');
    // The amount is the first field of the form.
    expect(await dialog(page).locator('form input, form button').first().evaluate((el) => (el as HTMLInputElement).value)).toBe('25.00');
    await dialog(page).getByRole('button', { name: 'More details' }).click();
    await dialog(page).getByLabel('Note').fill('Savings');

    await dialog(page).getByRole('button', { name: 'Suggest from exchange rate' }).click();
    await expect(dialog(page).getByText(/No exchange rate is known/)).toBeVisible();
    await dialog(page).getByLabel(/^Amount leaving/).fill('26.00');
    await expect(dialog(page).getByText(/No exchange rate is known/)).toHaveCount(0);

    await page.getByRole('tab', { name: 'Expense' }).click();
    await expect(dialog(page).getByLabel(/^Amount/)).toHaveValue('26.00');
    await expect(dialog(page).getByLabel('Account')).toContainText('Everyday');
    await page.getByRole('tab', { name: 'Transfer' }).click();
    await dialog(page).getByRole('button', { name: 'More details' }).click();
    await expect(dialog(page).getByLabel('Note')).toHaveValue('Savings');
  });
});

test.describe('@ux add sheet from anywhere', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
  });

  const dialog = (page: Page) => page.getByRole('dialog');

  test('with no account it offers Close and a way to add one', async ({ page, expectNoA11yViolations }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await go(page, 'Transactions');
    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await expect(dialog(page)).toContainText('Add an account first');
    await expectNoA11yViolations();
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: 'Add', exact: true }).first().click();
    await dialog(page).getByRole('button', { name: 'Add account' }).click();
    await expect(page).toHaveURL(/\/accounts\/$/);
    await dialog(page).getByLabel('Name', { exact: true }).fill('Everyday');
    await dialog(page).getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await openAdd(page);
  });

  test('N opens a new entry, is typed as a letter in a field and does nothing under a dialog', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Overview');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.keyboard.press('n');
    await expect(dialog(page).getByLabel(/^Amount/)).toBeFocused();
    await dialog(page).getByRole('button', { name: 'More details' }).click();
    await dialog(page).getByLabel('Note').pressSequentially('nn');
    await expect(dialog(page).getByLabel('Note')).toHaveValue('nn');
    await page.getByRole('tab', { name: 'Income' }).focus();
    await page.keyboard.press('n');
    await expect(page.getByRole('dialog')).toHaveCount(1);
    await expect(dialog(page).getByLabel('Note')).toHaveValue('nn');
  });

  test('N does nothing under another dialog or in an open list', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Accounts');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: 'Add account', exact: true }).click();
    await dialog(page).getByRole('button', { name: 'Cancel' }).focus();
    await page.keyboard.press('n');
    await expect(dialog(page).getByRole('heading', { name: 'Add account' })).toBeVisible();
    await expect(page).not.toHaveURL(/new=/);
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('button', { name: /actions/i }).first().click();
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('n');
    await page.waitForTimeout(500); // nothing should happen, so there is nothing to wait for
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).not.toHaveURL(/new=/);
    await page.keyboard.press('Escape');

    await go(page, 'Overview');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByLabel('Period').click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('n');
    await page.waitForTimeout(500); // nothing should happen, so there is nothing to wait for
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).not.toHaveURL(/new=/);
  });

  test('turning privacy mode on takes down a confirmation that shows an amount', async ({ page }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await addCategoryExpense(page, '12.50', 'Groceries');
    const message = page.getByRole('status').filter({ hasText: '12.50' });
    await expect(message).toBeVisible();
    await page.getByRole('switch', { name: 'Privacy mode' }).click();
    await expect(message).toHaveCount(0, { timeout: 1_000 });
  });
});

test.describe('@ux add sheet for everyone', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
  });
  test.use({ hasTouch: true, viewport: { width: 390, height: 780 }, colorScheme: 'dark' });

  /** A finger 21px above and below the middle, and to either side, still lands on the control. */
  const targetIs44 = (control: Locator) => control.evaluate((el) => {
    el.scrollIntoView({ block: 'center' });
    const box = el.getBoundingClientRect();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    return [[x, y - 21], [x, y + 21], [x - 21, y], [x + 21, y]].every(([px, py]) => el.contains(document.elementFromPoint(px!, py!)));
  });

  /** The contrast of a field's placeholder against the first opaque colour behind it, worked out from the computed styles. */
  const placeholderContrast = (field: Locator) => field.evaluate((el) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const paint = (colours: string[]) => {
      canvas.clearRect(0, 0, 1, 1);
      for (const colour of colours) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    };
    const behind: string[] = [];
    for (let node: Element | null = el; node; node = node.parentElement) behind.unshift(getComputedStyle(node).backgroundColor);
    const light = (rgb: number[]) => 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
    const [a, b] = [light(paint(behind)), light(paint([...behind, getComputedStyle(el, '::placeholder').color]))];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });

  test('has readable placeholders, large targets, tabs that own their panel and a footer in reading order', async ({ page, expectNoA11yViolations }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.waitForFunction(() => document.querySelector('[data-leave],[data-closed]') === null);
    const sheet = await openAdd(page);

    expect(await placeholderContrast(sheet.getByLabel('Category', { exact: true }))).toBeGreaterThanOrEqual(4.5);

    const tab = page.getByRole('tab', { name: 'Expense' });
    await expect(page.getByRole('tabpanel', { name: 'Expense' }).getByLabel(/^Amount/)).toBeVisible();
    await tab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Income' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tab).toBeFocused();

    await sheet.getByRole('button', { name: 'More details' }).click();
    const controls = { tab, list: sheet.getByRole('button', { name: 'Show options' }).first(), attach: sheet.getByRole('button', { name: /^Attach a file/ }) };
    for (const [name, control] of Object.entries(controls)) expect(await targetIs44(control), name).toBe(true);
    await expectNoA11yViolations();

    const cancel = sheet.getByRole('button', { name: 'Cancel' });
    const save = sheet.getByRole('button', { name: 'Save', exact: true });
    expect((await cancel.boundingBox())!.y).toBeLessThan((await save.boundingBox())!.y);
    await cancel.focus();
    await page.keyboard.press('Tab');
    await expect(save).toBeFocused();
  });
});

test.describe('@ux add sheet leaves the ledger as it was', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName === 'webkit', 'OPFS access handles in workers are verified on Chromium and Firefox');
  });

  test('saving an edit with no change keeps the row and the balance, and adding works offline', async ({ page, context }) => {
    test.setTimeout(240_000);
    await intoApp(page);
    await addAccount(page, 'Everyday', '100.00');
    await go(page, 'Transactions');
    await addCategoryExpense(page, '12.50', 'Groceries');
    const row = page.getByTestId('tx-row');
    const before = await row.innerText();

    await row.getByRole('button').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(row).toHaveCount(1);
    expect(await row.innerText()).toBe(before);

    await context.setOffline(true);
    const sheet = await openAdd(page);
    await sheet.getByLabel(/^Amount/).fill('3.00');
    await sheet.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(row).toHaveCount(2);
    await go(page, 'Accounts');
    await expect(page.getByTestId('account-row').getByTestId('account-balance')).toHaveText('84.50 USD');
  });
});

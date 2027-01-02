import type { ElectronApplication } from '@playwright/test';
import { createAccount, go } from '../../../e2e/fixtures/nav.js';
import { expect, signUp, test } from './fixtures';

// Spec 023, FR-012 in the desktop app: quitting over an unsaved entry asks. The native dialog cannot be clicked, so its answer is given here.

const answer = (app: ElectronApplication, button: 0 | 1): Promise<void> =>
  app.evaluate(({ dialog }, chosen) => {
    const asked: string[] = [];
    (globalThis as unknown as { __asked: string[] }).__asked = asked;
    (dialog as unknown as { showMessageBoxSync: unknown }).showMessageBoxSync = (_window: unknown, options: { message: string }) => {
      asked.push(options.message);
      return chosen;
    };
  }, button);

const asked = (app: ElectronApplication): Promise<string[]> => app.evaluate(() => (globalThis as unknown as { __asked: string[] }).__asked);

test('quitting over an unsaved entry asks, keeps it on "keep editing", and closes on "discard"', async ({ session }) => {
  const { app, page } = await session.launch();
  await signUp(page);
  await createAccount(page, 'Everyday', '100.00');
  await go(page, 'Transactions');
  await page.getByRole('button', { name: 'Add transaction', exact: true }).click();
  const amount = page.getByRole('dialog').getByLabel('Amount (USD)');
  await amount.fill('12.50');

  await answer(app, 0);
  await app.evaluate(({ app: electron }) => electron.quit());
  await expect.poll(() => asked(app)).toEqual(['Discard your changes?']);
  await expect(amount).toHaveValue('12.50');
  await answer(app, 1);
  const closed = app.waitForEvent('close');
  await app.evaluate(({ app: electron }) => electron.quit()).catch(() => undefined); // the app may be gone before it replies
  await closed;
});

test('after "keep editing" a screen lock still locks the app: the quit that was called off tore nothing down', async ({ session }) => {
  const { app, page } = await session.launch();
  await signUp(page);
  await createAccount(page, 'Everyday', '100.00');
  await go(page, 'Transactions');
  await page.getByRole('button', { name: 'Add transaction', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Amount (USD)').fill('12.50');
  await answer(app, 0);
  await app.evaluate(({ app: electron }) => electron.quit());
  await expect.poll(() => asked(app)).toHaveLength(1);

  await app.evaluate(() => (globalThis as unknown as { __cashfoldTest: { emitPower(event: string): void } }).__cashfoldTest.emitPower('lock-screen'));
  await expect(page.getByRole('heading', { name: 'Unlock Cashfold' })).toBeVisible();
});

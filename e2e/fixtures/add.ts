import type { Locator, Page } from '@playwright/test';
import { expect } from './index.js';
import { go } from './nav.js';
import { choose } from './select.js';

// Shared setup for specs that work with the add sheet.

const PASSWORD = 'correct horse battery staple';

export async function intoApp(page: Page): Promise<void> {
  await page.goto('/sign-up/');
  await page.getByLabel('Email address', { exact: true }).fill('alice@example.com');
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Repeat password').fill(PASSWORD);
  await page.getByLabel('Keep everything on this device for now').uncheck();
  await page.getByLabel('Service address').fill('https://relay.example.com');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('secret-key')).toBeVisible({ timeout: 60_000 });
  await page.getByLabel('I have saved my Secret Key').check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByTestId('current-fold')).toHaveText('Personal');
}

export async function addAccount(page: Page, name: string, opening: string, currency?: string): Promise<void> {
  await go(page, 'Accounts');
  await page.getByRole('button', { name: 'Add account', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  if (currency) await choose(dialog.getByLabel('Currency'), currency);
  await dialog.getByLabel(/Opening balance/).fill(opening);
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

/** Opens a new entry from the shell's Add button and returns the sheet. */
export async function openAdd(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Add', exact: true }).first().click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByLabel(/^Amount/).first()).toBeVisible();
  return sheet;
}

/** Records an expense in a category picked from the list. */
export async function addCategoryExpense(page: Page, amount: string, category: string): Promise<void> {
  const sheet = await openAdd(page);
  await sheet.getByLabel(/^Amount/).fill(amount);
  await sheet.getByLabel('Category').fill(category);
  await page.getByRole('option', { name: category }).click();
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

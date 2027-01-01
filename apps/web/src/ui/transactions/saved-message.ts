// What the confirmation says after a save (FR-019): the kind, the amount and the category or account. With Privacy mode on the amount is left out
// altogether, so this file may format money itself (listed in privacy/money-sources.test.ts).
import { formatMoney } from '../ledger/format';
import { categoryNames } from './draft';
import type { SaveDeps, SavedSummary } from './save';

export function savedMessage(
  saved: SavedSummary,
  { accounts, categories, locale, privacy }: { accounts: SaveDeps['accounts']; categories: SaveDeps['categories']; locale: string; privacy: boolean },
): { key: string; params: Record<string, string> } {
  const account = (id: string | undefined) => accounts.find((a) => a.id === id)?.name ?? '';
  const variant = privacy ? 'private' : 'detail';
  const amount: Record<string, string> = privacy ? {} : { amount: formatMoney(saved.amountMinor, saved.currency, locale) };
  if (saved.kind === 'transfer') return { key: `status.transferSaved.${variant}`, params: { ...amount, from: account(saved.accountId), to: account(saved.toAccountId) } };
  const direction = saved.kind === 'income' ? 'income' : 'expense';
  const category = categoryNames(categories, direction, saved.categoryId).find((c) => c.id === saved.categoryId);
  return { key: `status.transactionSaved.${variant}`, params: { ...amount, kind: saved.kind, place: category?.label ?? account(saved.accountId) } };
}

// What is typed in the open add sheet (spec 023). The sheet owns one draft and the Expense, Income and Transfer views only read and write it, so a
// change of tab loses nothing and "unsaved" is derived, never set by hand. It lives in memory only and is never written to storage.
import { labelKey, type TransactionRow, type TransferRow, type TxnStatus } from '@cashfold/core';
import { includesLetters } from '../i18n/collation';
import type { AttachmentChoice } from '../ledger/AttachmentField';
import { momentToInput, nowInput } from '../ledger/dates';
import { formatDegrees, formatPlain } from '../ledger/format';
import type { Prefs } from '../prefs/schema';
import { isDirty } from './dirty';
import { pickDefaultAccount } from './recents';

export type EntryKind = 'expense' | 'income' | 'transfer' | 'adjustment';

/** A chosen category (`id`), or typed text that no category has been picked for (`text`). Both empty: no category. */
export interface CategoryChoice {
  readonly id: string;
  readonly text: string;
}

export const NO_CHOICE: CategoryChoice = { id: '', text: '' };

export interface EntryDraft {
  /** The Fold the sheet was opened in; nothing is saved into another one. */
  readonly foldId: string;
  readonly kind: EntryKind;
  readonly amount: string;
  readonly when: string;
  /** The account, and a transfer's "from". */
  readonly accountId: string;
  readonly note: string;
  readonly status: TxnStatus;
  readonly category: { readonly expense: CategoryChoice; readonly income: CategoryChoice };
  readonly payeeName: string;
  readonly payeeText: string;
  readonly tagNames: readonly string[];
  readonly tagText: string;
  readonly placeName: string;
  readonly lat: string;
  readonly lon: string;
  readonly isRefund: boolean;
  readonly isPinned: boolean;
  readonly attachment: AttachmentChoice;
  /** A transfer's "to" account; empty until chosen. */
  readonly toId: string;
  readonly toAmount: string;
  readonly rateId: string | null;
  /** Set once the entry is saved but its file is not attached: saving again updates that record. */
  readonly savedId?: string;
}

interface Named {
  readonly id: string;
  readonly name: string;
}

export interface DraftSource {
  readonly foldId: string;
  readonly kind: EntryKind;
  readonly locale: string;
  readonly accounts: readonly { id: string; currency: string; archived?: boolean; kind?: string }[];
  readonly payees: readonly Named[];
  readonly tags: readonly Named[];
  readonly recents: Prefs['recents'];
  readonly requestAccountId?: string | undefined;
  readonly existing?: TransactionRow | undefined;
  readonly existingTransfer?: TransferRow | undefined;
}

export function initialDraft(source: DraftSource): EntryDraft {
  const { foldId, kind, locale, accounts, existing, existingTransfer } = source;
  const currencyOf = (id: string) => accounts.find((a) => a.id === id)?.currency ?? 'USD';
  const empty: EntryDraft = {
    foldId, kind, amount: '', when: nowInput(), accountId: source.requestAccountId ?? pickDefaultAccount({ recents: source.recents }, foldId, accounts) ?? '', note: '', status: 'posted',
    category: { expense: NO_CHOICE, income: NO_CHOICE }, payeeName: '', payeeText: '', tagNames: [], tagText: '', placeName: '', lat: '', lon: '',
    isRefund: false, isPinned: false, attachment: { file: undefined, remove: false }, toId: '', toAmount: '', rateId: null,
  };
  if (existingTransfer !== undefined) {
    const x = existingTransfer;
    return {
      ...empty, accountId: x.fromAccountId, toId: x.toAccountId, amount: formatPlain(x.fromAmountMinor, currencyOf(x.fromAccountId), locale),
      toAmount: formatPlain(x.toAmountMinor, currencyOf(x.toAccountId), locale), when: momentToInput(x.occurredUtcMs, x.tzOffsetMin), note: x.note, status: x.status, rateId: x.fxRateId,
    };
  }
  if (existing === undefined) return empty;
  const e = existing;
  const unsigned = e.direction === 'adjustment' || e.amountMinor >= 0n ? e.amountMinor : -e.amountMinor;
  const chosen: CategoryChoice = { id: e.categoryId ?? '', text: '' };
  return {
    ...empty, accountId: e.accountId, amount: formatPlain(unsigned, e.currency, locale), when: momentToInput(e.occurredUtcMs, e.tzOffsetMin), note: e.note, status: e.status,
    category: { expense: e.direction === 'expense' ? chosen : NO_CHOICE, income: e.direction === 'income' ? chosen : NO_CHOICE },
    payeeName: source.payees.find((p) => p.id === e.payeeId)?.name ?? '',
    tagNames: e.tagIds.map((id) => source.tags.find((t) => t.id === id)?.name).filter((n): n is string => n !== undefined),
    placeName: e.place?.name ?? '', lat: e.place == null ? '' : formatDegrees(e.place.latE7, locale), lon: e.place == null ? '' : formatDegrees(e.place.lonE7, locale),
    isRefund: e.isRefund, isPinned: e.isPinned,
  };
}

/** Everything typed, without the kind (choosing a tab is not input) and the file, which cannot be compared as data. */
function typed(draft: EntryDraft): Record<string, unknown> {
  const values: Record<string, unknown> = { ...draft };
  delete values['kind'];
  delete values['attachment'];
  delete values['savedId'];
  return values;
}

/** Whether the draft holds something not saved: it differs from what it held when the sheet opened. */
export function isDraftDirty(initial: EntryDraft, current: EntryDraft): boolean {
  return isDirty(typed(initial), typed(current)) || initial.attachment.file !== current.attachment.file || initial.attachment.remove !== current.attachment.remove;
}

/** A transfer's "to" account: the one chosen, else the first that is not "from". */
export function transferTo(draft: Pick<EntryDraft, 'toId' | 'accountId'>, accounts: readonly { id: string }[]): string {
  return draft.toId !== '' ? draft.toId : accounts.find((a) => a.id !== draft.accountId)?.id ?? accounts[0]?.id ?? '';
}

export interface CategoryName {
  readonly id: string;
  readonly name: string;
  /** "Parent › Child" for a child, otherwise the name. */
  readonly label: string;
}

/** The category typed text stands for: the one with that full name, else the only one containing it, else none (FR-009). */
export function matchCategory(text: string, options: readonly CategoryName[]): string | undefined {
  const key = labelKey(text.trim());
  if (key === '') return undefined;
  const exact = options.filter((o) => labelKey(o.name) === key || labelKey(o.label) === key);
  const found = exact.length > 0 ? exact : options.filter((o) => includesLetters(o.label, text.trim()));
  return found.length === 1 ? found[0]!.id : undefined;
}

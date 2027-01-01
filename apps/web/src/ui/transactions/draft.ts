// What is typed in the open add sheet (spec 023). The sheet owns one draft and the Expense, Income and Transfer views only read and write it, so a
// change of tab loses nothing and "unsaved" is derived, never set by hand. It lives in memory only and is never written to storage.
import { isAmountExpression, labelKey, MAX_TAGS, type TransactionRow, type TransferRow, type TxnStatus } from '@cashfold/core';
import { includesLetters } from '../i18n/collation';
import { separatorsFor } from '../i18n/i18n';
import type { AttachmentChoice } from '../ledger/AttachmentField';
import { inputToMoment, momentToInput, nowInput } from '../ledger/dates';
import { decimalsOf, formatDegrees, formatPlain, parseDegrees, type parseMoney } from '../ledger/format';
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

/** The accounts money can move between: those not archived, and the two an edited transfer already uses. */
export function transferAccounts<A extends { id: string; archived?: boolean }>(accounts: readonly A[], existing?: TransferRow): A[] {
  return accounts.filter((a) => !a.archived || a.id === existing?.fromAccountId || a.id === existing?.toAccountId);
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

/** The direction's categories with the labels the field matches typed text against. */
export function categoryNames(categories: readonly { id: string; name: string; parentId: string | null; direction: string; archived?: boolean }[], direction: 'expense' | 'income', keepId?: string | null): CategoryName[] {
  const all = categories.filter((c) => c.direction === direction && (c.archived !== true || c.id === keepId));
  return all.map((c) => {
    const parent = c.parentId === null ? undefined : all.find((x) => x.id === c.parentId);
    return { id: c.id, name: c.name, label: parent ? `${parent.name} › ${c.name}` : c.name };
  });
}

export interface Problem {
  readonly key: string;
  readonly params?: Record<string, string | number>;
}

export type ErrorField = 'amount' | 'account' | 'toId' | 'toAmount' | 'category' | 'when' | 'tags' | 'lat' | 'lon';

export interface FieldError extends Problem {
  readonly field: ErrorField;
}

type ParseMoney = (text: string, currency: string) => ReturnType<typeof parseMoney>;

/** What is wrong with an amount as typed, or nothing if it reads. An empty one asks for an amount; the other decimal mark is named. */
export function amountProblem(text: string, currency: string, locale: string, parse: ParseMoney): Problem | undefined {
  if (text.trim() === '') return { key: 'ledger.amount.empty' };
  const parsed = parse(text, currency);
  if (parsed.ok) return undefined;
  const { code } = parsed.error;
  if (code === 'invalid_format') {
    const { decimal } = separatorsFor(locale);
    const other = decimal === '.' ? ',' : '.';
    if (text.includes(other) && parse(text.replaceAll(other, decimal), currency).ok) return { key: 'ledger.amount.wrong_mark', params: { mark: decimal } };
    if (isAmountExpression(text)) return { key: 'ledger.amount.invalid_expression' };
  }
  return { key: `ledger.amount.${code}`, params: { decimals: decimalsOf(currency), currency } };
}

export interface ValidationContext {
  readonly locale: string;
  readonly accounts: readonly { id: string; currency: string; archived?: boolean }[];
  readonly categories: Parameters<typeof categoryNames>[0];
  readonly baseCurrency?: string | undefined;
  readonly existing?: TransactionRow | undefined;
  readonly existingTransfer?: TransferRow | undefined;
  parse: ParseMoney;
}

/** Everything that stops a draft from being saved, in the order its fields are on screen, so the first is the one to show (spec 023, FR-020). */
export function validateDraft(draft: EntryDraft, context: ValidationContext): FieldError[] {
  const errors: FieldError[] = [];
  const fail = (field: ErrorField, key: string, params?: Problem['params']) => errors.push({ field, key, ...(params && { params }) });
  const account = context.accounts.find((a) => a.id === draft.accountId);
  /** The amount must read in its currency and be above zero, or only other than zero where it is signed. */
  const amount = (field: 'amount' | 'toAmount', text: string, currency: string, signed = false) => {
    const problem = amountProblem(text, currency, context.locale, context.parse);
    if (problem) return fail(field, problem.key, problem.params);
    const parsed = context.parse(text, currency);
    if (parsed.ok && (signed ? parsed.value === 0n : parsed.value <= 0n)) fail(field, signed ? 'ledger.tx.error.nonzero' : 'ledger.tx.error.positive');
  };
  const when = () => {
    if (inputToMoment(draft.when, 0) === undefined) fail('when', 'ledger.tx.error.when');
  };

  if (draft.kind === 'transfer') {
    const { existingTransfer: existing } = context;
    const usable = transferAccounts(context.accounts, existing);
    const to = context.accounts.find((a) => a.id === transferTo(draft, usable));
    // The amount leaving is the first field of the form.
    if (account !== undefined) amount('amount', draft.amount, account.currency);
    if (account === undefined) fail('account', 'ledger.xfer.error.accounts');
    if (to === undefined) fail('toId', 'ledger.xfer.error.accounts');
    else if (to.id === account?.id) fail('toId', 'ledger.xfer.error.same');
    if (account !== undefined && to !== undefined && account.currency !== to.currency) amount('toAmount', draft.toAmount, to.currency);
    when();
    return errors;
  }

  // A missing account is reported at its own field; the amount is still read, in the base currency.
  amount('amount', draft.amount, account?.currency ?? context.baseCurrency ?? 'USD', draft.kind === 'adjustment');
  if (account === undefined) fail('account', 'ledger.tx.error.account');
  if (draft.kind !== 'adjustment') {
    const { text } = draft.category[draft.kind];
    if (text.trim() !== '' && matchCategory(text, categoryNames(context.categories, draft.kind, context.existing?.categoryId)) === undefined) fail('category', 'ledger.add.category.unresolved');
  }
  when();
  if (tagNamesOf(draft).length > MAX_TAGS) fail('tags', 'ledger.tx.error.tags', { max: MAX_TAGS });
  const { placeName, lat, lon } = draft;
  if (placeName.trim() !== '' || lat.trim() !== '' || lon.trim() !== '') {
    for (const [field, text, limit] of [['lat', lat, 90], ['lon', lon, 180]] as const) {
      if (text.trim() === '') fail(field, 'ledger.tx.error.place');
      else {
        const degrees = parseDegrees(text, context.locale, limit);
        if (!degrees.ok) fail(field, `ledger.place.${degrees.error.code}`);
      }
    }
  }
  return errors;
}

/** The chosen tags, with the one still typed in the box. */
export function tagNamesOf({ tagNames, tagText }: Pick<EntryDraft, 'tagNames' | 'tagText'>): string[] {
  const typed = tagText.trim();
  return [...tagNames, ...(typed === '' || tagNames.some((n) => labelKey(n) === labelKey(typed)) ? [] : [typed])];
}

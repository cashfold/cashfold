// The one save path of the add sheet (spec 023, FR-016 to FR-018): one entry makes at most one record. New payees and tags travel inside the
// command, the file is read before anything is saved, and a saved id is handed back so a retried attachment updates instead of adding.
import { labelKey, MAX_TAGS, type TransactionRow, type TransferRow } from '@cashfold/core';
import { deviceOffsetAt, inputToMoment, momentToInput } from '../ledger/dates';
import { decimalsOf, parseDegrees, type parseMoney } from '../ledger/format';
import type { Outcome } from '../ledger/LedgerProvider';
import { matchCategory, transferTo, type CategoryName, type EntryDraft } from './draft';

interface Named {
  readonly id: string;
  readonly name: string;
}

export interface SaveDeps {
  /** The Fold chosen now; nothing is written unless it is the draft's. */
  readonly fold: string | undefined;
  readonly locale: string;
  readonly accounts: readonly { id: string; name: string; currency: string; archived?: boolean }[];
  readonly categories: readonly { id: string; name: string; parentId: string | null; direction: string; archived?: boolean }[];
  readonly payees: readonly Named[];
  readonly tags: readonly Named[];
  readonly baseCurrency?: string | undefined;
  readonly existing?: TransactionRow | undefined;
  readonly existingTransfer?: TransferRow | undefined;
  /** Held while a save runs, and for good once one has succeeded: the sheet is on its way out. */
  readonly lock: { current: boolean };
  parse(text: string, currency: string): ReturnType<typeof parseMoney>;
  run(method: string, args: Record<string, unknown>): Promise<Outcome<unknown>>;
  reload(): Promise<void>;
  attach(transaction: string, file: { name: string; mime: string; bytes: Uint8Array }): Promise<{ ok: boolean }>;
  detach(transaction: string): Promise<{ ok: boolean }>;
  /** Records the account and category as recently used. */
  remember(accountId: string, categoryId: string | null): void;
}

export interface SavedSummary {
  readonly kind: EntryDraft['kind'];
  readonly amountMinor: bigint;
  readonly currency: string;
  readonly accountId: string;
  readonly categoryId: string | null;
  readonly toAccountId?: string;
}

export type SaveResult =
  | { readonly status: 'saved'; readonly summary: SavedSummary }
  /** The input cannot be saved; `key` is the message. */
  | { readonly status: 'invalid'; readonly key: string; readonly params?: Record<string, string | number> }
  | { readonly status: 'failed'; readonly code: string }
  | { readonly status: 'rate'; readonly currency: string; readonly asOfUtcS: number }
  /** The record is saved, its file is not attached or removed. */
  | { readonly status: 'attachment'; readonly savedId: string }
  | { readonly status: 'unreadable' }
  /** Nothing was done: a save is already running, or the Fold is another one. */
  | { readonly status: 'ignored' };

const invalid = (key: string, params?: Record<string, string | number>): SaveResult => ({ status: 'invalid', key, ...(params && { params }) });

/** The direction's categories with the labels the field matches typed text against. */
export function categoryNames(categories: SaveDeps['categories'], direction: 'expense' | 'income', keepId?: string | null): CategoryName[] {
  const all = categories.filter((c) => c.direction === direction && (c.archived !== true || c.id === keepId));
  return all.map((c) => {
    const parent = c.parentId === null ? undefined : all.find((x) => x.id === c.parentId);
    return { id: c.id, name: c.name, label: parent ? `${parent.name} › ${c.name}` : c.name };
  });
}

export async function saveEntry(deps: SaveDeps, draft: EntryDraft): Promise<SaveResult> {
  if (deps.lock.current || deps.fold !== draft.foldId) return { status: 'ignored' };
  deps.lock.current = true;
  let result: SaveResult | undefined;
  try {
    result = draft.kind === 'transfer' ? await saveTransfer(deps, draft) : await saveTransaction(deps, draft);
    return result;
  } finally {
    if (result?.status !== 'saved') deps.lock.current = false;
  }
}

function rateOrFailure(outcome: Extract<Outcome<unknown>, { ok: false }>, occurredUtcMs: number): SaveResult {
  const { code, currency } = outcome.error;
  return code === 'rate_required' && currency !== undefined ? { status: 'rate', currency, asOfUtcS: Number(BigInt(occurredUtcMs) / 1000n) } : { status: 'failed', code };
}

async function saveTransaction(deps: SaveDeps, draft: EntryDraft): Promise<SaveResult> {
  const { existing, locale } = deps;
  const kind = draft.kind === 'income' || draft.kind === 'adjustment' ? draft.kind : 'expense';
  const account = deps.accounts.find((a) => a.id === draft.accountId);
  const currency = account?.currency ?? deps.baseCurrency ?? 'USD';
  if (account === undefined) return invalid('ledger.tx.error.account');
  const parsed = deps.parse(draft.amount, currency);
  if (!parsed.ok) return invalid(`ledger.amount.${parsed.error.code}`, { decimals: decimalsOf(currency), currency });
  if (kind !== 'adjustment' && parsed.value <= 0n) return invalid('ledger.tx.error.positive');
  if (kind === 'adjustment' && parsed.value === 0n) return invalid('ledger.tx.error.nonzero');
  const signedMinor = kind === 'expense' ? -parsed.value : parsed.value;

  let categoryId: string | null = null;
  if (kind !== 'adjustment') {
    const choice = draft.category[kind];
    categoryId = choice.id === '' ? null : choice.id;
    if (choice.text.trim() !== '') {
      const matched = matchCategory(choice.text, categoryNames(deps.categories, kind, existing?.categoryId));
      if (matched === undefined) return invalid('ledger.add.category.unresolved');
      categoryId = matched;
    }
  }

  const tzOffsetMin = existing === undefined ? deviceOffsetAt(draft.when) : existing.tzOffsetMin;
  const occurredUtcMs = inputToMoment(draft.when, tzOffsetMin);
  if (occurredUtcMs === undefined) return invalid('ledger.tx.error.when');

  // Payees and tags that already exist are reused, whatever the case or accents typed; the rest are created by the command.
  const named = (list: readonly Named[], name: string) => list.find((l) => labelKey(l.name) === labelKey(name));
  const typedTag = draft.tagText.trim();
  const names = [...draft.tagNames, ...(typedTag === '' || draft.tagNames.some((n) => labelKey(n) === labelKey(typedTag)) ? [] : [typedTag])];
  if (names.length > MAX_TAGS) return invalid('ledger.tx.error.tags', { max: MAX_TAGS });

  let place: { name: string; latE7: number; lonE7: number } | null = null;
  const { placeName, lat, lon } = draft;
  if (placeName.trim() !== '' || lat.trim() !== '' || lon.trim() !== '') {
    if (lat.trim() === '' || lon.trim() === '') return invalid('ledger.tx.error.place');
    const la = parseDegrees(lat, locale, 90);
    const lo = parseDegrees(lon, locale, 180);
    if (!la.ok) return invalid(`ledger.place.${la.error.code}`);
    if (!lo.ok) return invalid(`ledger.place.${lo.error.code}`);
    place = { name: placeName.trim(), latE7: la.value, lonE7: lo.value };
  }

  // The file is read first, so one that cannot be read saves nothing.
  const { file, remove } = draft.attachment;
  let bytes: Uint8Array | undefined;
  if (file !== undefined) {
    try {
      bytes = new Uint8Array(await file.arrayBuffer());
    } catch {
      return { status: 'unreadable' };
    }
  }

  const payeeName = (draft.payeeName || draft.payeeText).trim();
  const payee = payeeName === '' ? undefined : named(deps.payees, payeeName);
  const newPayee = payeeName !== '' && payee === undefined ? { name: payeeName } : undefined;
  const tagIds = [...new Set(names.map((n) => named(deps.tags, n)?.id).filter((id): id is string => id !== undefined))];
  const newTags = names.filter((n) => named(deps.tags, n) === undefined).map((name) => ({ name }));

  const common = {
    categoryId, payeeId: payee?.id ?? null, tagIds, note: draft.note, place, status: draft.status, isRefund: kind === 'income' && draft.isRefund, isPinned: draft.isPinned,
    ...(newPayee && { newPayee }), ...(newTags.length > 0 && { newTags }),
  };
  const time = { occurredUtcMs, tzOffsetMin };
  const amount = { amountMinor: signedMinor };

  // After a save whose file failed, everything is sent again: the record now holds the first save, not what `existing` held.
  const id = draft.savedId ?? existing?.id;
  let outcome: Outcome<unknown>;
  if (id === undefined) {
    outcome = await deps.run('ledger.addTransaction', { accountId: draft.accountId, direction: kind, currency, ...amount, ...time, ...common });
  } else {
    const before = draft.savedId === undefined ? existing : undefined;
    const placeChanged = before === undefined || JSON.stringify(place) !== JSON.stringify(before.place ?? null);
    outcome = await deps.run('ledger.updateTransaction', {
      id,
      changes: {
        ...common,
        ...(draft.accountId !== before?.accountId && { accountId: draft.accountId, currency }),
        ...(!placeChanged && { place: undefined }),
        ...(signedMinor !== before?.amountMinor && amount),
        ...((before === undefined || draft.when !== momentToInput(before.occurredUtcMs, before.tzOffsetMin)) && time),
      },
    });
  }
  if (!outcome.ok) return rateOrFailure(outcome, occurredUtcMs);
  const savedId = id ?? (outcome.value as { id: string }).id;
  deps.remember(draft.accountId, categoryId);
  // The lists are read again in the background after an entry; a new name must be there before the next entry looks for it.
  if (newPayee !== undefined || newTags.length > 0) await deps.reload();

  if (file !== undefined || remove) {
    let attached = false;
    try {
      attached = (file !== undefined ? await deps.attach(savedId, { name: file.name, mime: file.type, bytes: bytes! }) : await deps.detach(savedId)).ok;
    } catch {
      attached = false;
    }
    await deps.reload();
    if (!attached) return { status: 'attachment', savedId };
  }
  return { status: 'saved', summary: { kind, amountMinor: parsed.value, currency, accountId: draft.accountId, categoryId } };
}

async function saveTransfer(deps: SaveDeps, draft: EntryDraft): Promise<SaveResult> {
  const { existingTransfer: existing } = deps;
  const usable = deps.accounts.filter((a) => !a.archived || a.id === existing?.fromAccountId || a.id === existing?.toAccountId);
  const from = deps.accounts.find((a) => a.id === draft.accountId);
  const to = deps.accounts.find((a) => a.id === transferTo(draft, usable));
  if (from === undefined || to === undefined) return invalid('ledger.xfer.error.accounts');
  const fromParsed = draft.amount.trim() === '' ? undefined : deps.parse(draft.amount, from.currency);
  if (fromParsed === undefined || !fromParsed.ok) return invalid('ledger.xfer.error.fromAmount');
  const toParsed = from.currency === to.currency ? fromParsed : draft.toAmount.trim() === '' ? undefined : deps.parse(draft.toAmount, to.currency);
  if (toParsed === undefined || !toParsed.ok) return invalid('ledger.xfer.error.toAmount');
  const tzOffsetMin = existing === undefined ? deviceOffsetAt(draft.when) : existing.tzOffsetMin;
  const occurredUtcMs = inputToMoment(draft.when, tzOffsetMin);
  if (occurredUtcMs === undefined) return invalid('ledger.tx.error.when');

  const common = { fromAccountId: from.id, toAccountId: to.id, fromAmountMinor: fromParsed.value, toAmountMinor: toParsed.value, note: draft.note, status: draft.status };
  const outcome = existing === undefined
    ? await deps.run('ledger.addTransfer', { ...common, occurredUtcMs, tzOffsetMin, fxRateId: draft.rateId })
    : await deps.run('ledger.updateTransfer', { id: existing.id, changes: { ...common, fxRateId: draft.rateId, ...(draft.when !== momentToInput(existing.occurredUtcMs, existing.tzOffsetMin) && { occurredUtcMs, tzOffsetMin }) } });
  if (!outcome.ok) return rateOrFailure(outcome, occurredUtcMs);
  deps.remember(from.id, null);
  return { status: 'saved', summary: { kind: 'transfer', amountMinor: fromParsed.value, currency: from.currency, accountId: from.id, toAccountId: to.id, categoryId: null } };
}

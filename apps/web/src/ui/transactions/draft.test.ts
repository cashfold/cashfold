import { MAX_TAGS, type TransactionRow, type TransferRow } from '@cashfold/core';
import { describe, expect, it } from 'vitest';
import { loadAmountExpression, parseMoney } from '../ledger/format';
import { initialDraft, isDraftDirty, matchCategory, transferAccounts, transferTo, validateDraft, type DraftSource, type EntryDraft } from './draft';

await loadAmountExpression();

const accounts = [
  { id: 'cash', name: 'Cash', currency: 'USD', archived: false },
  { id: 'bank', name: 'Bank', currency: 'USD', archived: false },
  { id: 'old', name: 'Old', currency: 'EUR', archived: true },
];

const source = (more: Partial<DraftSource> = {}): DraftSource => ({
  foldId: 'fold', kind: 'expense', locale: 'en', accounts, payees: [{ id: 'p1', name: 'Bakery' }], tags: [{ id: 't1', name: 'trip' }],
  recents: { account: { fold: 'bank' }, categories: {} }, ...more,
});

const expense = {
  id: 'x', accountId: 'cash', direction: 'expense', amountMinor: -1250n, currency: 'USD', occurredUtcMs: Date.UTC(2027, 0, 1, 10, 30), tzOffsetMin: 0,
  categoryId: 'food', payeeId: 'p1', tagIds: ['t1'], note: 'rye', place: null, status: 'posted', isRefund: false, isPinned: true,
} as unknown as TransactionRow;

const transfer = {
  id: 'y', fromAccountId: 'old', toAccountId: 'cash', fromAmountMinor: 900n, toAmountMinor: 1000n, occurredUtcMs: Date.UTC(2027, 0, 1, 10, 30), tzOffsetMin: 60,
  note: '', status: 'posted', fxRateId: 'r1',
} as unknown as TransferRow;

describe('initialDraft', () => {
  it('starts a new entry empty, on the account last used', () => {
    const d = initialDraft(source());
    expect(d).toMatchObject({ foldId: 'fold', kind: 'expense', amount: '', accountId: 'bank', note: '', status: 'posted', payeeName: '', tagNames: [], toId: '', rateId: null });
    expect(d.category).toEqual({ expense: { id: '', text: '' }, income: { id: '', text: '' } });
    expect(d.when).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  });

  it('prefers the account the request names', () => {
    expect(initialDraft(source({ requestAccountId: 'cash' })).accountId).toBe('cash');
  });

  it('holds what an edited expense holds, with the amount unsigned', () => {
    expect(initialDraft(source({ existing: expense }))).toMatchObject({
      kind: 'expense', amount: '12.50', accountId: 'cash', when: '2027-01-01T10:30', payeeName: 'Bakery', tagNames: ['trip'], note: 'rye', isPinned: true,
      category: { expense: { id: 'food', text: '' }, income: { id: '', text: '' } },
    });
  });

  it('puts an edited income category on the income side', () => {
    const income = { ...expense, direction: 'income', amountMinor: 500n, categoryId: 'pay' } as TransactionRow;
    expect(initialDraft(source({ kind: 'income', existing: income }))).toMatchObject({
      kind: 'income', amount: '5.00', category: { expense: { id: '', text: '' }, income: { id: 'pay', text: '' } },
    });
  });

  it('keeps the sign of an edited adjustment', () => {
    const adjustment = { ...expense, direction: 'adjustment', amountMinor: -300n, categoryId: null } as TransactionRow;
    expect(initialDraft(source({ kind: 'adjustment', existing: adjustment }))).toMatchObject({ kind: 'adjustment', amount: '-3.00' });
  });

  it('holds what an edited transfer holds', () => {
    expect(initialDraft(source({ kind: 'transfer', existingTransfer: transfer }))).toMatchObject({
      kind: 'transfer', accountId: 'old', toId: 'cash', amount: '9.00', toAmount: '10.00', when: '2027-01-01T11:30', rateId: 'r1',
    });
  });
});

describe('isDraftDirty', () => {
  const start = initialDraft(source());
  const changed = (more: Partial<EntryDraft>) => isDraftDirty(start, { ...start, ...more });

  it('is false right after opening, also for an edited entry', () => {
    expect(changed({})).toBe(false);
    const edit = initialDraft(source({ existing: expense }));
    expect(isDraftDirty(edit, { ...edit })).toBe(false);
  });

  it('is true after any change, including one on a hidden kind', () => {
    for (const more of [
      { amount: '1' }, { accountId: 'cash' }, { note: 'x' }, { status: 'pending' as const }, { payeeName: 'A' }, { payeeText: 'A' }, { tagNames: ['a'] }, { tagText: 'a' },
      { placeName: 'a' }, { lat: '1' }, { lon: '1' }, { isRefund: true }, { isPinned: true }, { toId: 'cash' }, { toAmount: '1' },
      { attachment: { file: new File(['a'], 'a.txt'), remove: false } }, { attachment: { file: undefined, remove: true } },
      { category: { ...start.category, income: { id: 'pay', text: '' } } }, { category: { ...start.category, expense: { id: '', text: 'fo' } } },
    ]) expect(changed(more), JSON.stringify(Object.keys(more))).toBe(true);
  });

  it('does not count switching the kind, or spaces around text', () => {
    expect(changed({ kind: 'income' })).toBe(false);
    expect(changed({ note: '  ', payeeText: ' ' })).toBe(false);
  });
});

describe('matchCategory', () => {
  const options = [
    { id: 'food', name: 'Food', label: 'Food' },
    { id: 'out', name: 'Eating out', label: 'Food › Eating out' },
    { id: 'car', name: 'Car', label: 'Car' },
    { id: 'care', name: 'Care', label: 'Health › Care' },
    { id: 'fun1', name: 'Books', label: 'Fun › Books' },
    { id: 'fun2', name: 'Books', label: 'Study › Books' },
  ];

  it('takes the full name, even when it is part of another', () => {
    expect(matchCategory('car', options)).toBe('car');
    expect(matchCategory(' FOOD ', options)).toBe('food');
    expect(matchCategory('Fun › Books', options)).toBe('fun1');
  });
  it('else takes the only category containing the text', () => {
    expect(matchCategory('eating', options)).toBe('out');
    expect(matchCategory('health', options)).toBe('care');
  });
  it('else stays unresolved: nothing, several, or one name under two parents', () => {
    expect(matchCategory('zzz', options)).toBeUndefined();
    expect(matchCategory('ca', options)).toBeUndefined();
    expect(matchCategory('books', options)).toBeUndefined();
    expect(matchCategory('', options)).toBeUndefined();
  });
});

describe('validateDraft', () => {
  const categories = [{ id: 'food', name: 'Groceries', parentId: null, direction: 'expense' }];
  const context = { accounts, categories, locale: 'en', parse: (text: string, currency: string) => parseMoney(text, currency, 'en') };
  const draft = (more: Partial<EntryDraft> = {}): EntryDraft => ({ ...initialDraft(source()), amount: '5', ...more });
  const failures = (more: Partial<EntryDraft>) => validateDraft(draft(more), context).map((e) => [e.field, e.key]);

  it('accepts an entry that can be saved', () => {
    expect(failures({})).toEqual([]);
    expect(failures({ kind: 'transfer', toId: 'cash' })).toEqual([]);
  });

  it('asks for an amount, names the right decimal mark, and wants more than zero', () => {
    expect(failures({ amount: ' ' })).toEqual([['amount', 'ledger.amount.empty']]);
    expect(validateDraft(draft({ amount: '12,50' }), context)).toEqual([{ field: 'amount', key: 'ledger.amount.wrong_mark', params: { mark: '.' } }]);
    expect(failures({ amount: 'abc' })).toEqual([['amount', 'ledger.amount.invalid_format']]);
    expect(failures({ amount: '12 +' })).toEqual([['amount', 'ledger.amount.invalid_expression']]);
    expect(failures({ amount: '1.239' })).toEqual([['amount', 'ledger.amount.too_many_decimals']]);
    expect(failures({ amount: '0' })).toEqual([['amount', 'ledger.tx.error.positive']]);
    expect(failures({ kind: 'adjustment', amount: '0' })).toEqual([['amount', 'ledger.tx.error.nonzero']]);
    expect(failures({ kind: 'adjustment', amount: '-2' })).toEqual([]);
  });

  it('reports every failure, in the order the fields are on screen', () => {
    expect(failures({
      amount: '', accountId: 'gone', category: { expense: { id: '', text: 'zzz' }, income: { id: '', text: '' } }, when: '',
      tagNames: Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`), placeName: 'Market',
    })).toEqual([
      ['amount', 'ledger.amount.empty'], ['account', 'ledger.tx.error.account'], ['category', 'ledger.add.category.unresolved'], ['when', 'ledger.tx.error.when'],
      ['tags', 'ledger.tx.error.tags'], ['lat', 'ledger.tx.error.place'], ['lon', 'ledger.tx.error.place'],
    ]);
  });

  it('checks each coordinate that was filled', () => {
    expect(failures({ lat: '91', lon: '10' })).toEqual([['lat', 'ledger.place.out_of_bounds']]);
    expect(failures({ lat: '50', lon: '' })).toEqual([['lon', 'ledger.tx.error.place']]);
    expect(failures({ lat: '50', lon: '19' })).toEqual([]);
  });

  it('wants two different accounts and both amounts for a transfer', () => {
    const two = [...accounts, { id: 'eur', name: 'Euro', currency: 'EUR', archived: false }];
    const run = (more: Partial<EntryDraft>) => validateDraft(draft({ kind: 'transfer', accountId: 'cash', ...more }), { ...context, accounts: two }).map((e) => [e.field, e.key]);
    expect(run({ toId: 'cash' })).toEqual([['toId', 'ledger.xfer.error.same']]);
    expect(run({ toId: 'eur', amount: '' })).toEqual([['amount', 'ledger.amount.empty'], ['toAmount', 'ledger.amount.empty']]);
    expect(run({ toId: 'eur', toAmount: '0' })).toEqual([['toAmount', 'ledger.tx.error.positive']]);
    expect(run({ toId: 'eur', toAmount: '4' })).toEqual([]);
  });
});

describe('a new transfer', () => {
  const three = [...accounts, { id: 'fund', name: 'Fund', currency: 'USD', archived: false }];

  it('starts from the account last used and goes to a different one', () => {
    const d = initialDraft(source({ kind: 'transfer', accounts: three }));
    expect(d.accountId).toBe('bank');
    expect(transferTo(d, three)).toBe('cash');
    expect(transferTo({ ...d, accountId: 'cash' }, three)).toBe('bank');
  });

  it('counts only accounts that can take part, keeping those of an edited transfer', () => {
    expect(transferAccounts(accounts).map((a) => a.id)).toEqual(['cash', 'bank']);
    expect(transferAccounts(accounts, transfer).map((a) => a.id)).toEqual(['cash', 'bank', 'old']);
  });
});

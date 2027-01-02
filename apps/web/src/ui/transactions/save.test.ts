import type { TransactionRow } from '@cashfold/core';
import { describe, expect, it } from 'vitest';
import { parseMoney } from '../ledger/format';
import { initialDraft, type EntryDraft } from './draft';
import { saveEntry, type SaveDeps } from './save';

const accounts = [
  { id: 'cash', name: 'Cash', currency: 'USD', archived: false },
  { id: 'bank', name: 'Bank', currency: 'USD', archived: false },
];

const start = (more: Partial<EntryDraft> = {}): EntryDraft => ({
  ...initialDraft({ foldId: 'fold', kind: 'expense', locale: 'en', accounts, payees: [], tags: [], recents: { account: {}, categories: {} } }),
  amount: '4.00', ...more,
});

function fake(over: Partial<SaveDeps> = {}) {
  const log: string[] = [];
  const calls: Record<string, unknown>[] = [];
  const deps: SaveDeps = {
    fold: 'fold', locale: 'en', accounts, categories: [], payees: [{ id: 'p1', name: 'Bakery' }], tags: [], lock: { current: false },
    parse: (text, currency) => parseMoney(text, currency, 'en'),
    run: async (method, args) => { log.push(method); calls.push(args); return { ok: true, value: { id: 'new' } }; },
    reload: async () => { log.push('reload'); },
    attach: async () => { log.push('attach'); return { ok: true }; },
    detach: async () => ({ ok: true }),
    remember: () => { log.push('remember'); },
    ...over,
  };
  return { deps, log, calls };
}

const file = (read: () => Promise<ArrayBuffer> = async () => new ArrayBuffer(1)) => ({ name: 'r.txt', type: 'text/plain', arrayBuffer: read }) as File;

describe('saveEntry', () => {
  it('reads the file before saving anything, and saves nothing when it cannot', async () => {
    const { deps, log } = fake();
    const result = await saveEntry(deps, start({ attachment: { file: file(async () => { throw new Error('gone'); }), remove: false } }));
    expect(result).toEqual({ status: 'unreadable' });
    expect(log).toEqual([]);
  });

  it('hands back the saved id when the attachment fails or rejects, with the recent choices already recorded', async () => {
    for (const attach of [async () => ({ ok: false }), async () => { throw new Error('locked'); }]) {
      const { deps, log } = fake({ attach });
      expect(await saveEntry(deps, start({ attachment: { file: file(), remove: false } }))).toEqual({ status: 'attachment', savedId: 'new', removal: false });
      expect(log).toEqual(['ledger.addTransaction', 'remember', 'reload']);
      expect(deps.lock.current).toBe(false);
    }
  });

  it('updates, and never adds, once there is a saved id', async () => {
    const { deps, log, calls } = fake();
    await saveEntry(deps, start({ savedId: 'new' }));
    expect(log[0]).toBe('ledger.updateTransaction');
    expect(calls[0]).toMatchObject({ id: 'new', changes: { accountId: 'cash', currency: 'USD', amountMinor: -400n, place: null } });
    expect((calls[0]!['changes'] as { occurredUtcMs?: number }).occurredUtcMs).toBeGreaterThan(0);
  });

  it('does nothing while a save is running, or after one has succeeded', async () => {
    for (const draft of [start(), start({ kind: 'transfer' })]) {
      const { deps, log } = fake();
      const [first, second] = await Promise.all([saveEntry(deps, draft), saveEntry(deps, draft)]);
      expect([first.status, second.status]).toEqual(['saved', 'ignored']);
      expect((await saveEntry(deps, draft)).status).toBe('ignored');
      expect(log.filter((l) => l.startsWith('ledger.'))).toHaveLength(1);
    }
  });

  it('sends unknown names with the command, reuses known ones, and waits for the lists after new names', async () => {
    const { deps, log, calls } = fake();
    await saveEntry(deps, start({ payeeText: 'bakery', tagText: 'trip' }));
    expect(calls[0]).toMatchObject({ payeeId: 'p1', newTags: [{ name: 'trip' }], tagIds: [] });
    expect(calls[0]).not.toHaveProperty('newPayee');
    expect(log).toContain('reload');

    const other = fake();
    await saveEntry(other.deps, start({ payeeText: 'Kiosk' }));
    expect(other.calls[0]).toMatchObject({ payeeId: null, newPayee: { name: 'Kiosk' } });

    const known = fake();
    await saveEntry(known.deps, start({ payeeName: 'Bakery' }));
    expect(known.log).not.toContain('reload');
  });

  it('saves nothing into another Fold', async () => {
    const { deps, log } = fake({ fold: 'other' });
    expect(await saveEntry(deps, start())).toEqual({ status: 'ignored' });
    expect(log).toEqual([]);
  });
});

const existing = {
  id: 'x', accountId: 'cash', direction: 'expense', amountMinor: -400n, currency: 'USD', occurredUtcMs: Date.UTC(2027, 0, 1, 10, 30), tzOffsetMin: 120,
  categoryId: null, payeeId: null, tagIds: [], note: '', place: { name: 'Market', latE7: 500000000, lonE7: 190000000 }, status: 'posted', isRefund: false, isPinned: false,
} as unknown as TransactionRow;
const edited = (more: Partial<EntryDraft> = {}): EntryDraft => ({
  ...initialDraft({ foldId: 'fold', kind: 'expense', locale: 'en', accounts, payees: [], tags: [], recents: { account: {}, categories: {} }, existing }), ...more,
});

describe('saveEntry on an existing record', () => {
  it('leaves the amount, time, place and account out of an edit that did not touch them', async () => {
    const { deps, calls } = fake({ existing });
    expect((await saveEntry(deps, edited())).status).toBe('saved');
    const changes = calls[0]!['changes'] as Record<string, unknown>;
    for (const key of ['amountMinor', 'occurredUtcMs', 'tzOffsetMin', 'accountId', 'currency']) expect(changes, key).not.toHaveProperty(key);
    expect(changes['place']).toBeUndefined();
  });

  it('removes the attachment, and says it was the removal that failed', async () => {
    const remove = { file: undefined, remove: true };
    const done = fake({ existing });
    expect((await saveEntry(done.deps, edited({ attachment: remove }))).status).toBe('saved');
    const failed = fake({ existing, detach: async () => ({ ok: false }) });
    expect(await saveEntry(failed.deps, edited({ attachment: remove }))).toEqual({ status: 'attachment', savedId: 'x', removal: true });
  });

  it('still counts as saved when the lists cannot be read again, so a second record is never made', async () => {
    const { deps, log } = fake({ reload: async () => { throw new Error('gone'); } });
    expect((await saveEntry(deps, start({ payeeText: 'Kiosk', attachment: { file: file(), remove: false } }))).status).toBe('saved');
    expect((await saveEntry(deps, start())).status).toBe('ignored');
    expect(log.filter((l) => l === 'ledger.addTransaction')).toHaveLength(1);
  });
});

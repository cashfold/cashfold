import { describe, expect, it } from 'vitest';
import { savedMessage } from './saved-message';

const context = {
  accounts: [{ id: 'a', name: 'Cash', currency: 'USD' }, { id: 'b', name: 'Bank', currency: 'USD' }],
  categories: [{ id: 'c', name: 'Bread', parentId: null, direction: 'expense' }],
  locale: 'en', privacy: false,
};
const saved = { kind: 'expense' as const, amountMinor: 1250n, currency: 'USD', accountId: 'a', categoryId: 'c' };

describe('savedMessage', () => {
  it('names the kind, amount and category, or the account without one', () => {
    expect(savedMessage(saved, context)).toEqual({ key: 'status.transactionSaved.detail', params: { amount: '12.50 USD', kind: 'expense', place: 'Bread' } });
    expect(savedMessage({ ...saved, categoryId: null }, context).params['place']).toBe('Cash');
    expect(savedMessage({ ...saved, kind: 'transfer', toAccountId: 'b' }, context)).toEqual({ key: 'status.transferSaved.detail', params: { amount: '12.50 USD', from: 'Cash', to: 'Bank' } });
  });

  it('carries no amount at all in privacy mode', () => {
    for (const kind of ['expense', 'transfer'] as const) {
      const message = savedMessage({ ...saved, kind, toAccountId: 'b' }, { ...context, privacy: true });
      expect(message.key).toMatch(/\.private$/);
      expect(Object.values(message.params).join()).not.toContain('12');
    }
  });
});

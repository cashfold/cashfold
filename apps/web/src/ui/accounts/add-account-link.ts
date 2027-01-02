// The address that opens the accounts screen with its add-account form (spec 023, FR-026, FR-028).
export const ADD_ACCOUNT_HREF = '/accounts/?add=account';

export const asksToAddAccount = (params: { get(name: string): string | null }): boolean => params.get('add') === 'account';

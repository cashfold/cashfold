'use client';

import type { TransactionRow, TransferRow } from '@cashfold/core';
import { createContext, useContext } from 'react';

// How any screen opens the add sheet (FR-007) without importing it: the shell's AddSheetHost provides the function.
export interface AddRequest {
  type?: 'expense' | 'income' | 'transfer' | undefined;
  accountId?: string | undefined;
}
/** An existing record to edit in the same sheet. */
export type EditTarget = { existing: TransactionRow } | { existingTransfer: TransferRow };
export interface AddApi {
  openAdd(request?: AddRequest): void;
  openEdit(target: EditTarget): void;
}
export const AddContext = createContext<AddApi>({ openAdd: () => undefined, openEdit: () => undefined });
export const useAddSheet = (): AddApi => useContext(AddContext);

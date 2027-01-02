'use client';

import type { TransactionRow, TransferRow } from '@cashfold/core';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { usePrivacy } from '../privacy/usePrivacy';
import { useStatus } from '../shell/StatusProvider';
import { AddSheet } from './AddSheet';
import type { SheetEntry } from './useSheetGuard';
import { openKeyboardNow } from './useTouchFocus';
import { AddContext, type AddApi, type AddRequest, type EditTarget } from '../shell/add-context';

const TYPES = ['expense', 'income', 'transfer'] as const;

/** Reads `?new=` from the address: which add sheet it asks for, if any. */
export function useAddRequest(): AddRequest | undefined {
  const params = useSearchParams();
  const type = params.get('new');
  if (!TYPES.some((t) => t === type)) return undefined;
  return { type: type as AddRequest['type'], accountId: params.get('account') ?? undefined };
}

interface OpenSheet {
  readonly key: number;
  readonly entry: SheetEntry;
  readonly request?: AddRequest | undefined;
  readonly existing?: TransactionRow | undefined;
  readonly existingTransfer?: TransferRow | undefined;
}
type Open = (sheet: Omit<OpenSheet, 'key'>) => void;

/** Where the sheet itself is rendered. It reads the address, so the static export needs it inside a Suspense boundary. */
function AddSheetSlot({ sheet, open, byAdd, onClosed }: { sheet: OpenSheet | undefined; open: Open; byAdd: MutableRefObject<boolean>; onClosed: () => void }) {
  const request = useAddRequest();
  const pathname = usePathname();
  const byHistory = useRef(false);

  useEffect(() => {
    const pop = () => {
      byHistory.current = new URLSearchParams(window.location.search).has('new');
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, []);

  // The address only opens a sheet. Once open it stays mounted until it closes itself, so Back cannot take the draft with it (FR-012).
  const { type, accountId } = request ?? {};
  useEffect(() => {
    if (type !== undefined) open({ entry: byAdd.current || byHistory.current ? 'pushed' : 'link', request: { type, accountId } });
    byAdd.current = false;
    byHistory.current = false;
  }, [type, accountId, pathname]);

  if (sheet === undefined) return null;
  return <AddSheet key={sheet.key} entry={sheet.entry} request={sheet.request} existing={sheet.existing} existingTransfer={sheet.existingTransfer} onClosed={onClosed} />;
}

/** Provides `openAdd` and `openEdit` to the whole shell, and holds the one add sheet. */
export function AddSheetHost({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [sheet, setSheet] = useState<OpenSheet>();
  const isOpen = useRef(false);
  isOpen.current = sheet !== undefined;
  const byAdd = useRef(false);
  const keys = useRef(0);

  const open = useCallback<Open>((next) => {
    const key = ++keys.current;
    setSheet((current) => current ?? { ...next, key });
  }, []);
  const closed = useCallback(() => setSheet(undefined), []);

  const openAdd = useCallback(
    (request: AddRequest = {}) => {
      if (isOpen.current) return;
      // Read at call time, so this provider does not itself depend on the query string.
      const next = new URLSearchParams(window.location.search);
      next.set('new', request.type ?? 'expense');
      if (request.accountId !== undefined) next.set('account', request.accountId);
      byAdd.current = true;
      openKeyboardNow();
      router.push(`${pathname}?${next.toString()}`);
    },
    [router, pathname],
  );
  const openEdit = useCallback((target: EditTarget) => open({ entry: 'push', ...target }), [open]);
  // A confirmation carries the amount as text, so turning Privacy mode on takes it down.
  const { on: privacy } = usePrivacy();
  const status = useStatus();
  useEffect(() => {
    if (privacy) status.clear();
  }, [privacy]);
  const api = useMemo<AddApi>(() => ({ openAdd, openEdit }), [openAdd, openEdit]);
  return (
    <AddContext.Provider value={api}>
      {children}
      <Suspense fallback={null}>
        <AddSheetSlot sheet={sheet} open={open} byAdd={byAdd} onClosed={closed} />
      </Suspense>
    </AddContext.Provider>
  );
}

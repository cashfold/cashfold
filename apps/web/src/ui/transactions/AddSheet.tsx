'use client';

import type { TransactionRow, TransferRow } from '@cashfold/core';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Button, ConfirmDialog, Sheet, Tabs } from '../kit';
import { useLedger } from '../ledger/LedgerProvider';
import type { AddRequest } from '../shell/add-context';
import { useStatus } from '../shell/StatusProvider';
import { usePrefs } from '../prefs/usePrefs';
import { initialDraft, isDraftDirty, type EntryDraft, type EntryKind } from './draft';
import type { ModeReport, PatchDraft } from './modes';
import { TransactionMode } from './TransactionMode';
import { TransferMode } from './TransferMode';
import { useSheetGuard, type SheetEntry } from './useSheetGuard';

const FORM_ID = 'add-sheet-form';

/**
 * The one place a transaction or transfer is entered or edited (FR-007). Opens over any screen; amount focused, five fields, the rest under
 * "More details". Closing with unsaved input asks first, however it is closed (spec 023). The commands and payloads are those of the former forms (FR-048).
 */
export function AddSheet({ entry, request, existing, existingTransfer, onClosed }: { entry: SheetEntry; request?: AddRequest | undefined; existing?: TransactionRow | undefined; existingTransfer?: TransferRow | undefined; onClosed: () => void }) {
  const { t, locale } = useI18n();
  const ledger = useLedger();
  const status = useStatus();
  const recents = usePrefs((p) => p.recents);
  const editing = existing !== undefined || existingTransfer !== undefined;
  const [held, setHeld] = useState<{ initial: EntryDraft; draft: EntryDraft }>();
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // The draft is made once, when the Fold's lists are first there.
  if (held === undefined && ledger.basics !== undefined && ledger.fold !== undefined) {
    const kind: EntryKind = existingTransfer ? 'transfer' : existing ? existing.direction : (request?.type ?? 'expense');
    const draft = initialDraft({ ...ledger.basics, foldId: ledger.fold.id, kind, locale, recents, requestAccountId: request?.accountId, existing, existingTransfer });
    setHeld({ initial: draft, draft });
  }
  const draft = held?.draft;
  const dirty = held !== undefined && isDraftDirty(held.initial, held.draft);
  const patch = useCallback<PatchDraft>((change) => {
    setHeld((h) => h && { ...h, draft: { ...h.draft, ...(typeof change === 'function' ? change(h.draft) : change) } });
  }, []);

  const guard = useSheetGuard({ entry, dirty, busy, asking: confirming, onAsk: setConfirming, onClosed });
  const report = useMemo<ModeReport>(
    () => ({
      busy: setBusy,
      rateMode: setRate,
      done: (key) => { status.notify(key); guard.close(); },
    }),
    [status, guard],
  );

  // An entry belongs to the Fold it was opened in: if that one is gone, there is nowhere to save it (FR-039).
  const foldGone = draft !== undefined && ledger.fold !== undefined && ledger.fold.id !== draft.foldId;
  useEffect(() => {
    if (foldGone) guard.close();
  }, [foldGone, guard]);

  const noAccounts = ledger.basics !== undefined && ledger.basics.accounts.length === 0;

  return (
    <>
      <Sheet
        open onClose={guard.requestClose} size="md"
        title={editing ? t('ledger.add.edit') : t('ledger.add.title')}
        footer={noAccounts ? null : (
          <>
            <Button plain type="button" onClick={guard.requestClose} disabled={busy}>{t('ledger.cancel')}</Button>
            <Button type="submit" form={FORM_ID} disabled={busy}>{rate ? t('ledger.rate.save') : t('ledger.add.save')}</Button>
          </>
        )}
      >
        {ledger.basics === undefined || draft === undefined ? <p role="status">{t('loading')}</p> : noAccounts ? (
          <p>{t('ledger.tx.noAccounts')}</p>
        ) : (
          <div className="space-y-4">
            {editing || rate ? null : (
              <Tabs value={draft.kind} onChange={(v) => patch({ kind: v as EntryKind })} label={t('ledger.add.kind.label')}
                items={(['expense', 'income', 'transfer'] as const).map((k) => ({ value: k, label: t(`ledger.add.kind.${k}`) }))} />
            )}
            {draft.kind === 'transfer'
              ? <TransferMode formId={FORM_ID} existing={existingTransfer} draft={draft} patch={patch} report={report} />
              : <TransactionMode formId={FORM_ID} existing={existing} draft={draft} patch={patch} report={report} />}
          </div>
        )}
      </Sheet>
      <ConfirmDialog
        open={confirming} title={t('ledger.add.discard.title')} body={t('ledger.add.discard.body')} confirmLabel={t('ledger.add.discard.confirm')} cancelLabel={t('ledger.add.keepEditing')} destructive
        onConfirm={guard.discard} onCancel={guard.keep}
      />
    </>
  );
}

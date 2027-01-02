'use client';

import type { TransactionRow, TransferRow } from '@cashfold/core';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ADD_ACCOUNT_HREF } from '../accounts/add-account-link';
import { useCore } from '../core/CoreProvider';
import { useI18n } from '../i18n/I18nProvider';
import { Button, ConfirmDialog, Sheet, Tabs } from '../kit';
import { useLedger } from '../ledger/LedgerProvider';
import { usePrivacy } from '../privacy/usePrivacy';
import type { AddRequest } from '../shell/add-context';
import { useStatus } from '../shell/StatusProvider';
import { prefsStore, usePrefs } from '../prefs/usePrefs';
import { initialDraft, isDraftDirty, transferAccounts, type EntryDraft, type EntryKind } from './draft';
import type { ModeReport, PatchDraft } from './modes';
import { recordRecents } from './recents';
import { savedMessage } from './saved-message';
import { saveEntry, type SaveDeps, type SavedSummary } from './save';
import { TransactionMode } from './TransactionMode';
import { TransferMode } from './TransferMode';
import { useSheetGuard, type SheetEntry } from './useSheetGuard';
import { isCoarsePointer } from './useTouchFocus';

const FORM_ID = 'add-sheet-form';

/**
 * The one place a transaction or transfer is entered or edited (FR-007). Opens over any screen; amount focused, five fields, the rest under
 * "More details". Closing with unsaved input asks first, however it is closed (spec 023). The commands are those of the former forms (FR-048); new payees and tags travel inside them.
 */
export function AddSheet({ entry, request, existing, existingTransfer, onClosed }: { entry: SheetEntry; request?: AddRequest | undefined; existing?: TransactionRow | undefined; existingTransfer?: TransferRow | undefined; onClosed: () => void }) {
  const { t, locale } = useI18n();
  const ledger = useLedger();
  const core = useCore();
  const status = useStatus();
  const router = useRouter();
  const { on: privacy } = usePrivacy();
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

  // The amount takes focus when the sheet opens, never when a tab changes (FR-007). A finger editing an entry is not given the keyboard unasked.
  const takeFocus = useRef(!(editing && isCoarsePointer()));

  // A message from the last save must not lie over this sheet's buttons (FR-019).
  useEffect(() => status.clear(), []);

  function announce(saved: SavedSummary) {
    const { accounts, categories } = ledger.basics!;
    const message = savedMessage(saved, { accounts, categories, locale, privacy });
    status.notify(message.key, message.params);
  }

  const lock = useRef(false);
  async function save() {
    const basics = ledger.basics;
    if (basics === undefined || draft === undefined) return { status: 'ignored' } as const;
    const fold = ledger.fold?.id;
    const deps: SaveDeps = {
      ...basics, fold, locale, existing, existingTransfer, lock,
      parse: ledger.parse,
      run: ledger.run,
      reload: ledger.reload,
      attach: (transaction, file) => core.call<{ ok: boolean }>('attachments.attach', { fold, transaction, ...file }),
      detach: (transaction) => core.call<{ ok: boolean }>('attachments.remove', { fold, transaction }),
      remember: (accountId, categoryId) => {
        const direction = basics.categories.find((c) => c.id === categoryId)?.direction;
        const same = new Set(basics.categories.filter((c) => c.direction === direction).map((c) => c.id));
        prefsStore.update((p) => ({ ...p, recents: recordRecents(p.recents, draft.foldId, accountId, categoryId, same) }));
      },
    };
    setBusy(true);
    try {
      const result = await saveEntry(deps, draft);
      if (result.status === 'saved') {
        announce(result.summary);
        guard.close();
      } else if (result.status === 'attachment') {
        // What was saved is the new baseline; only the file is still to be attached.
        setHeld((h) => h && { initial: { ...h.draft, savedId: result.savedId, attachment: { file: undefined, remove: false } }, draft: { ...h.draft, savedId: result.savedId } });
      }
      return result;
    } finally {
      setBusy(false);
    }
  }

  // Saved already, and only its file is missing: closing says so instead of speaking of changes.
  const partial = held !== undefined && held.draft.savedId !== undefined && dirty && !isDraftDirty(held.initial, { ...held.draft, attachment: held.initial.attachment });
  const removal = partial && held.draft.attachment.file === undefined;
  const latest = useRef(save);
  latest.current = save;
  const report = useMemo<ModeReport>(() => ({ save: () => latest.current(), rateMode: setRate, busy: setBusy }), []);

  // An entry belongs to the Fold it was opened in: if that one is gone, there is nowhere to save it (FR-039).
  const foldGone = draft !== undefined && ledger.fold !== undefined && ledger.fold.id !== draft.foldId;
  useEffect(() => {
    if (foldGone) guard.close();
  }, [foldGone, guard]);

  const noAccounts = ledger.basics !== undefined && ledger.basics.accounts.length === 0;
  const transfer = draft === undefined ? existingTransfer !== undefined || request?.type === 'transfer' : draft.kind === 'transfer';
  const needTwo = transfer && ledger.basics !== undefined && transferAccounts(ledger.basics.accounts, existingTransfer).length < 2;
  /** Leaves the sheet, asking first if it holds input, then opens the add-account form. */
  const addAccount = () => guard.leave(() => router.push(ADD_ACCOUNT_HREF));

  return (
    <>
      <Sheet
        open onClose={guard.requestClose} size="md"
        title={t(transfer ? (editing ? 'ledger.xfer.edit' : 'ledger.xfer.add') : editing ? 'ledger.add.edit' : 'ledger.add.title')}
        footer={noAccounts ? (
          <>
            <Button plain type="button" onClick={guard.requestClose}>{t('ledger.close')}</Button>
            <Button type="button" onClick={addAccount}>{t('ledger.accounts.add')}</Button>
          </>
        ) : (
          <>
            <Button plain type="button" onClick={guard.requestClose} disabled={busy}>{t('ledger.cancel')}</Button>
            {needTwo ? null : <Button type="submit" form={FORM_ID} disabled={busy || draft === undefined}>{rate ? t('ledger.rate.save') : t('ledger.add.save')}</Button>}
          </>
        )}
      >
        {ledger.basics === undefined || draft === undefined ? <p role="status">{t('loading')}</p> : noAccounts ? (
          <p>{t('ledger.tx.noAccounts')}</p>
        ) : (
          (() => {
            const form = draft.kind === 'transfer'
              ? <TransferMode formId={FORM_ID} takeFocus={takeFocus} existing={existingTransfer} draft={draft} patch={patch} report={report} onAddAccount={addAccount} />
              : <TransactionMode formId={FORM_ID} takeFocus={takeFocus} existing={existing} draft={draft} patch={patch} report={report} />;
            // Each tab controls the panel that holds the form. An existing record keeps its kind; on the rate step and after a save whose file
            // failed the list is only hidden, so the form under it stays as it is.
            return editing ? form : (
              <Tabs value={draft.kind} onChange={(v) => patch({ kind: v as EntryKind })} label={t('ledger.add.kind.label')} listHidden={rate || draft.savedId !== undefined}
                items={(['expense', 'income', 'transfer'] as const).map((k) => ({ value: k, label: t(`ledger.add.kind.${k}`) }))}>
                {form}
              </Tabs>
            );
          })()
        )}
      </Sheet>
      <ConfirmDialog
        open={confirming}
        title={t(removal ? 'ledger.add.partial.removal.title' : partial ? 'ledger.add.partial.title' : 'ledger.add.discard.title')}
        body={t(removal ? 'ledger.add.partial.removal.body' : partial ? 'ledger.add.partial.body' : 'ledger.add.discard.body')}
        confirmLabel={t(partial ? 'ledger.add.partial.confirm' : 'ledger.add.discard.confirm')}
        cancelLabel={t('ledger.add.keepEditing')} destructive
        onConfirm={guard.discard} onCancel={guard.keep}
      />
    </>
  );
}

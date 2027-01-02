'use client';

import { canTransition, MAX_NOTE, type TransferRow, type TxnStatus } from '@cashfold/core';
import { useEffect, useState, type FormEvent, type MutableRefObject } from 'react';
import { InputField, SelectField, TextareaField } from '../forms/Field';
import { useI18n } from '../i18n/I18nProvider';
import { deviceOffsetAt, inputToMoment } from '../ledger/dates';
import { decimalsOf, formatPlain, formatRate } from '../ledger/format';
import { useLedger } from '../ledger/LedgerProvider';
import { suggestDestination } from '../ledger/transfer/suggest';
import { Button, Disclosure, SelectOption } from '../kit';
import { AmountInput } from './AmountInput';
import { transferAccounts, transferTo, type EntryDraft } from './draft';
import type { ModeReport, PatchDraft } from './modes';
import { RatePrompt } from './RatePrompt';
import { intoView, useFieldErrors } from './useFieldErrors';
import { ADD_ACCOUNT_HREF } from '../accounts/add-account-link';
import { AccountOption } from '../accounts/AccountOption';

/** Move money between two accounts (the transfer mode of the add sheet). The command and payload are those of the former Transfers screen. */
export function TransferMode({ formId, takeFocus, existing, draft, patch, report, onAddAccount }: { formId: string; takeFocus: MutableRefObject<boolean>; existing?: TransferRow | undefined; draft: EntryDraft; patch: PatchDraft; report: ModeReport; onAddAccount: () => void }) {
  const { t, locale } = useI18n();
  const ledger = useLedger();
  const basics = ledger.basics!;
  const usable = transferAccounts(basics.accounts, existing);
  const { accountId: fromId, amount: fromText, toAmount: toText, when, note, status, rateId } = draft;
  const toId = transferTo(draft, usable);
  const from = basics.accounts.find((a) => a.id === fromId);
  const to = basics.accounts.find((a) => a.id === toId);
  const sameCurrency = from !== undefined && to !== undefined && from.currency === to.currency;
  const [error, setError] = useState<string | undefined>();
  const { formRef, errorFor, fail, forget } = useFieldErrors(draft);
  const [hint, setHint] = useState<string | undefined>();
  const [needRate, setNeedRate] = useState<{ currency: string; asOfUtcS: number } | undefined>();

  // A hint about a suggestion is about the values it was made from.
  useEffect(() => setHint(undefined), [fromText, when, fromId, toId]);

  const fromParsed = from === undefined || fromText.trim() === '' ? undefined : ledger.parse(fromText, from.currency);
  const toParsed = to === undefined ? undefined : sameCurrency ? fromParsed : toText.trim() === '' ? undefined : ledger.parse(toText, to.currency);

  function suggest() {
    setHint(undefined);
    if (from === undefined || to === undefined || fromParsed === undefined || !fromParsed.ok) return setHint(t('ledger.xfer.suggest.needAmount'));
    const atUtcS = Number(BigInt(inputToMoment(when, deviceOffsetAt(when)) ?? Date.now()) / 1000n);
    const s = suggestDestination(fromParsed.value, from.currency, to.currency, basics.rates as never, atUtcS);
    if (s === undefined) return setHint(t('ledger.xfer.suggest.noRate', { from: from.currency, to: to.currency }));
    patch({ toAmount: formatPlain(s.toMinor, to.currency, locale), rateId: s.rateId });
  }

  const implied = fromParsed?.ok && toParsed?.ok && !sameCurrency && from && to && fromParsed.value > 0n
    ? formatRate(((toParsed.value * 10n ** BigInt(decimalsOf(from.currency)) * 10n ** 12n) / (fromParsed.value * 10n ** BigInt(decimalsOf(to.currency)))), locale)
    : undefined;

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setError(undefined);
    forget();
    const result = await report.save();
    if (result.status === 'invalid') fail(result.errors);
    else if (result.status === 'failed') setError(ledger.explain(result.code));
    else if (result.status === 'rate') {
      setNeedRate({ currency: result.currency, asOfUtcS: result.asOfUtcS });
      report.rateMode(true);
    }
  }

  if (needRate) {
    return <RatePrompt {...needRate} formId={formId} onBusy={report.busy} onBack={() => { setNeedRate(undefined); report.rateMode(false); }} onSaved={() => { setNeedRate(undefined); report.rateMode(false); void submit(); }} />;
  }

  if (usable.length < 2) {
    return (
      <div className="space-y-3">
        <p>{t('ledger.xfer.needTwo')}</p>
        <Button outline href={ADD_ACCOUNT_HREF} onClick={(e: React.MouseEvent) => { e.preventDefault(); onAddAccount(); }}>{t('ledger.accounts.add')}</Button>
      </div>
    );
  }

  return (
    <form id={formId} ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      <div data-field="amount">
        <AmountInput label={t('ledger.xfer.fromAmount')} currency={from?.currency ?? 'USD'} value={fromText} onChange={(v) => patch({ amount: v })} takeFocus={takeFocus} emphasis error={errorFor('amount')} />
      </div>
      <div data-field="account">
        <SelectField label={t('ledger.xfer.from')} value={fromId} onChange={(v) => patch({ accountId: v })} error={errorFor('account')}>
          {usable.map((a) => <AccountOption key={a.id} account={a} />)}
        </SelectField>
      </div>
      <div data-field="toId">
        <SelectField label={t('ledger.xfer.to')} value={toId} onChange={(v) => patch({ toId: v })} error={errorFor('toId')}>
          {usable.map((a) => <AccountOption key={a.id} account={a} />)}
        </SelectField>
      </div>
      {sameCurrency ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="mirrored">{t('ledger.xfer.mirrored', { currency: from.currency })}</p>
      ) : (
        <>
          <div data-field="toAmount">
            <AmountInput label={t('ledger.xfer.toAmount')} currency={to?.currency ?? 'USD'} value={toText} onChange={(v) => patch({ toAmount: v })} hint={t('ledger.xfer.toAmount.hint')} error={errorFor('toAmount')} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" outline onClick={suggest}>{t('ledger.xfer.suggest')}</Button>
            {implied !== undefined ? <span className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="implied-rate">{t('ledger.xfer.implied', { from: from!.currency, to: to!.currency, rate: implied })}</span> : null}
          </div>
          {hint ? <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">{hint}</p> : null}
          {rateId !== null ? <p className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="rate-used">{t('ledger.xfer.basedOn')}</p> : null}
        </>
      )}
      <div data-field="when">
        <InputField label={t('ledger.tx.when')} type="datetime-local" value={when} onChange={(e) => patch({ when: e.target.value })} error={errorFor('when')} />
      </div>
      <Disclosure title={t('ledger.add.more')} summary={t('ledger.add.moreSummaryTransfer')} defaultOpen={existing !== undefined && (note !== '' || status !== 'posted')}>
        <div className="space-y-4">
          <TextareaField label={t('ledger.tx.note')} rows={2} maxLength={MAX_NOTE} value={note} onChange={(e) => patch({ note: e.target.value })} />
          <SelectField label={t('ledger.tx.status')} value={status} onChange={(v) => patch({ status: v as TxnStatus })}>
            {(['pending', 'posted', 'void'] as const).filter((s) => existing === undefined || canTransition(existing.status, s)).map((s) => <SelectOption key={s} value={s}>{t(`ledger.status.${s}`)}</SelectOption>)}
          </SelectField>
        </div>
      </Disclosure>
      {error ? <p ref={intoView} role="alert" className="text-(--danger)">{error}</p> : null}
    </form>
  );
}

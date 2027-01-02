'use client';

import { canTransition, labelKey, MAX_NOTE, MAX_TAGS, type TransactionRow, type TxnStatus } from '@cashfold/core';
import { useMemo, useState, type FormEvent, type MutableRefObject, type ReactNode } from 'react';
import { InputField, SelectField, TextareaField } from '../forms/Field';
import { useI18n } from '../i18n/I18nProvider';
import { Button, Chip, ChoiceChips, Combobox, ComboboxCreate, ComboboxLabel, ComboboxOption, Description, Disclosure, ErrorMessage, Field, Label, Switch, SwitchField, SelectOption } from '../kit';
import { AttachmentField } from '../ledger/AttachmentField';
import { degreesFromDevice, formatDegrees } from '../ledger/format';
import { useLedger } from '../ledger/LedgerProvider';
import { prefsStore, usePrefs } from '../prefs/usePrefs';
import { visibleFields, type FieldGroup } from '../prefs/visible-fields';
import { AmountInput } from './AmountInput';
import { categoryNames, matchCategory, type CategoryChoice, type EntryDraft } from './draft';
import { intoView, useFieldErrors } from './useFieldErrors';
import type { ModeReport, PatchDraft } from './modes';
import { RatePrompt } from './RatePrompt';
import { orderCategories } from './recents';
import { includesLetters } from '../i18n/collation';
import { AccountOption } from '../accounts/AccountOption';

/** `parent` is set for a child listed under its parent, which shows it indented. */
interface CategoryOption { id: string; name: string; label: string; parent?: string }
const NO_CATEGORY: CategoryOption = { id: '', name: '', label: '' };
/** How many recent categories are offered as one-tap choices. */
const CHIPS = 4;
/** The id of the stand-in option that keeps typed, unmatched text in the category field. */
const TYPED = '~typed';

/** The expense/income form of the add sheet: five essential fields, everything else under "More details" (FR-008 to FR-011, FR-020). */
export function TransactionMode({ formId, takeFocus, existing, draft, patch, report }: { formId: string; takeFocus: MutableRefObject<boolean>; existing?: TransactionRow | undefined; draft: EntryDraft; patch: PatchDraft; report: ModeReport }) {
  const { t, locale } = useI18n();
  const ledger = useLedger();
  const prefs = usePrefs((p) => p);
  const basics = ledger.basics!;
  const foldId = draft.foldId;
  const kind = draft.kind === 'income' || draft.kind === 'adjustment' ? draft.kind : 'expense';
  const direction = kind === 'income' ? 'income' : 'expense';
  const usable = basics.accounts.filter((a) => !a.archived || a.id === existing?.accountId);
  const { accountId, amount, when, payeeName, tagNames, note, status, isRefund, isPinned, placeName, lat, lon, attachment } = draft;
  const choice = draft.category[direction];
  const account = basics.accounts.find((a) => a.id === accountId);
  const currency = account?.currency ?? basics.baseCurrency ?? 'USD';
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const { formRef, errorFor, fail, forget } = useFieldErrors(draft);
  const [needRate, setNeedRate] = useState<{ currency: string; asOfUtcS: number } | undefined>();

  // What the entry held when it opened decides which hidden fields show and whether the group starts open: it must not jump while typing.
  const initialValues = useMemo(() => ({
    'tx.kind': kind, 'tx.note': existing?.note ?? '', 'tx.payee': existing?.payeeId ?? '', 'tx.tags': [...(existing?.tagIds ?? [])], 'tx.attachment': existing?.attachment ?? '',
    'tx.place': existing?.place?.name ?? '', 'tx.status': existing !== undefined && existing.status !== 'posted' ? existing.status : '', 'tx.refund': existing?.isRefund ?? false, 'tx.pin': existing?.isPinned ?? false,
  }), []);
  const layout = visibleFields('transaction', prefs, initialValues, existing === undefined ? 'new' : 'edit');
  const [moreOpen, setMoreOpen] = useState(layout.moreOpen);
  const [coordinatesOpen, setCoordinatesOpen] = useState(lat !== '' || lon !== '');

  const names = useMemo(() => categoryNames(basics.categories, direction, existing?.categoryId), [basics.categories, direction, existing?.categoryId]);
  // Every category once: the recently used first, then each parent with its children under it.
  const { categories, recent } = useMemo(() => {
    const all = basics.categories.filter((c) => c.direction === direction);
    const ordered = orderCategories(prefs.recents.categories[foldId] ?? [], all, existing?.categoryId);
    const named = (c: { id: string }) => names.find((n) => n.id === c.id)!;
    const used = new Set(ordered.recent.map((c) => c.id));
    const options: CategoryOption[] = ordered.recent.map(named);
    for (const g of ordered.groups) {
      if (!used.has(g.root.id)) options.push(named(g.root));
      for (const c of g.children) if (!used.has(c.id)) options.push({ ...named(c), ...(!used.has(g.root.id) && { parent: g.root.name }) });
    }
    return { categories: options, recent: ordered.recent.slice(0, CHIPS).map(named) };
  }, [basics.categories, names, direction, prefs.recents.categories, foldId, existing?.categoryId]);
  // A chip is named by its category; the parent is added only where two chips would read the same.
  const chips = recent.map((c) => ({ id: c.id, label: recent.filter((o) => o.name === c.name).length > 1 ? c.label : c.name }));

  const setCategory = (next: CategoryChoice) => {
    patch((d) => ({ category: { ...d.category, [direction]: next } }));
  };
  /** Leaving the field shows the category the typed text stands for, if it stands for one. */
  function resolveCategory() {
    patch((d) => {
      const id = matchCategory(d.category[direction].text, names);
      return id === undefined ? {} : { category: { ...d.category, [direction]: { id, text: '' } } };
    });
  }
  const addTag = (name: string) => {
    patch((d) => (d.tagNames.length >= MAX_TAGS || d.tagNames.some((n) => labelKey(n) === labelKey(name)) ? { tagText: '' } : { tagNames: [...d.tagNames, name.trim()], tagText: '' }));
  };

  function locate() {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        patch({ lat: formatDegrees(degreesFromDevice(position.coords.latitude), locale), lon: formatDegrees(degreesFromDevice(position.coords.longitude), locale) });
        setLocating(false);
      },
      () => {
        setError(t('ledger.tx.place.denied'));
        setLocating(false);
      },
      { maximumAge: 60_000, timeout: 15_000 },
    );
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    setError(undefined);
    forget();
    resolveCategory();
    const result = await report.save();
    if (result.status === 'invalid') {
      // What is wrong inside a closed group is opened, so it can be shown.
      const wrong = new Set<string>(result.errors.map((e) => e.field));
      if (layout.fields.some((f) => f.group === 'more' && ((f.def.id === 'tx.tags' && wrong.has('tags')) || (f.def.id === 'tx.place' && (wrong.has('lat') || wrong.has('lon')))))) setMoreOpen(true);
      if (wrong.has('lat') || wrong.has('lon')) setCoordinatesOpen(true);
      fail(result.errors);
    } else if (result.status === 'failed') setError(ledger.explain(result.code));
    else if (result.status === 'attachment') setError(t(result.removal ? 'ledger.attachment.error.removal' : 'ledger.attachment.error.saved'));
    else if (result.status === 'unreadable') setError(t('ledger.attachment.error.unreadable'));
    else if (result.status === 'rate') {
      setNeedRate({ currency: result.currency, asOfUtcS: result.asOfUtcS });
      report.rateMode(true);
    }
  }

  if (needRate) return <RatePrompt {...needRate} formId={formId} onBusy={report.busy} onBack={() => { setNeedRate(undefined); report.rateMode(false); }} onSaved={() => { setNeedRate(undefined); report.rateMode(false); void submit(); }} />;

  const tagLimit = tagNames.length >= MAX_TAGS;
  const category = choice.text !== '' ? { ...NO_CATEGORY, id: TYPED, label: choice.text } : categories.find((c) => c.id === choice.id) ?? null; // nothing chosen selects nothing, so the list opens at the top

  const render: Record<string, () => ReactNode> = {
    'tx.payee': () => (
      <Field key="payee">
        <Label>{t('ledger.tx.payee')}</Label>
        <ComboboxCreate options={basics.payees.map((p) => p.name)} value={payeeName === '' ? null : payeeName} onChange={(v) => { if (v !== null) patch({ payeeName: v, payeeText: '' }); }} onTextChange={(q) => patch(q === '' ? { payeeText: '', payeeName: '' } : { payeeText: q })} createLabel={(q) => t('ledger.add.create', { name: q })} toggleLabel={t('ledger.add.showOptions')} />
      </Field>
    ),
    'tx.tags': () => (
      <Field key="tags" data-field="tags">
        <Label>{t('ledger.tx.tags', { max: MAX_TAGS })}</Label>
        {tagNames.length > 0 ? (
          <div className="mb-2 flex flex-wrap gap-2">
            {tagNames.map((n) => <Chip key={n} label={n} removeLabel={t('ledger.add.removeTag', { name: n })} onRemove={() => patch((d) => ({ tagNames: d.tagNames.filter((x) => x !== n) }))} />)}
          </div>
        ) : null}
        {tagLimit ? <Description>{t('ledger.tx.error.tags', { max: MAX_TAGS })}</Description> : (
          <ComboboxCreate
            options={basics.tags.map((x) => x.name).filter((n) => !tagNames.includes(n))} value={null}
            onChange={(v) => { if (v) addTag(v); }}
            onTextChange={(q) => patch({ tagText: q })} createLabel={(q) => t('ledger.add.create', { name: q })} toggleLabel={t('ledger.add.showOptions')}
          />
        )}
        {errorFor('tags') ? <ErrorMessage>{errorFor('tags')}</ErrorMessage> : null}
      </Field>
    ),
    'tx.note': () => <TextareaField key="note" label={t('ledger.tx.note')} rows={2} maxLength={MAX_NOTE} value={note} onChange={(e) => patch({ note: e.target.value })} />,
    'tx.attachment': () => <AttachmentField key="attachment" {...(existing && { existing })} choice={attachment} onChange={(next) => patch({ attachment: next })} />,
    'tx.place': () => (
      <div key="place" className="space-y-3">
        <InputField label={t('ledger.tx.place.name')} value={placeName} onChange={(e) => patch({ placeName: e.target.value })} maxLength={200} hint={t('ledger.tx.place.hint')} />
        <div className="flex flex-wrap gap-2">
          <Button type="button" outline onClick={locate} disabled={locating || typeof navigator === 'undefined' || !('geolocation' in navigator)}>{locating ? t('ledger.tx.place.locating') : t('ledger.tx.place.use')}</Button>
          <Button type="button" plain onClick={() => patch({ placeName: '', lat: '', lon: '' })} disabled={placeName === '' && lat === '' && lon === ''}>{t('ledger.tx.place.clear')}</Button>
        </div>
        <Disclosure title={t('ledger.add.coordinates')} open={coordinatesOpen} onOpenChange={setCoordinatesOpen}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div data-field="lat"><InputField label={t('ledger.tx.place.lat')} value={lat} onChange={(e) => patch({ lat: e.target.value })} inputMode="decimal" autoComplete="off" error={errorFor('lat')} /></div>
            <div data-field="lon"><InputField label={t('ledger.tx.place.lon')} value={lon} onChange={(e) => patch({ lon: e.target.value })} inputMode="decimal" autoComplete="off" error={errorFor('lon')} /></div>
          </div>
        </Disclosure>
      </div>
    ),
    'tx.status': () => (
      <SelectField key="status" label={t('ledger.tx.status')} value={status} onChange={(v) => patch({ status: v as TxnStatus })}>
        {(['pending', 'posted', 'void'] as const).filter((s) => existing === undefined || canTransition(existing.status, s)).map((s) => <SelectOption key={s} value={s}>{t(`ledger.status.${s}`)}</SelectOption>)}
      </SelectField>
    ),
    'tx.refund': () => (
      <SwitchField key="refund"><Label>{t('ledger.tx.refund')}</Label><Switch checked={isRefund} onChange={(v) => patch({ isRefund: v })} /></SwitchField>
    ),
    'tx.pin': () => (
      <SwitchField key="pin"><Label>{t('ledger.tx.pin')}</Label><Switch checked={isPinned} onChange={(v) => patch({ isPinned: v })} /></SwitchField>
    ),
  };
  const fieldsIn = (group: FieldGroup) => layout.fields.filter((f) => f.group === group && render[f.def.id]).map((f) => render[f.def.id]!());

  return (
    <form id={formId} ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      {existing?.lastChanged ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="last-changed">
          {t('ledger.tx.lastChanged', { when: new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(existing.lastChanged.atMs), device: existing.lastChanged.dev === basics.thisDevice ? t('ledger.tx.thisDevice') : t('ledger.tx.otherDevice') })}
        </p>
      ) : null}
      {kind === 'adjustment' ? <p className="font-medium">{t('ledger.kind.adjustment')}</p> : null}
      <div data-field="amount">
        <AmountInput label={t('ledger.tx.amount')} currency={currency} value={amount} onChange={(v) => patch({ amount: v })} takeFocus={takeFocus} emphasis hint={kind === 'adjustment' ? t('ledger.tx.amount.signed') : undefined} error={errorFor('amount')} />
      </div>
      <div data-field="account">
        <SelectField label={t('ledger.tx.account')} value={accountId} onChange={(v) => patch({ accountId: v })} error={errorFor('account')}>
          {usable.map((a) => <AccountOption key={a.id} account={a} />)}
        </SelectField>
      </div>
      {kind === 'adjustment' ? null : (
        <Field data-field="category">
          <Label>{t('ledger.tx.category')}</Label>
          <div data-slot="control" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) resolveCategory(); }}>
            <Combobox<CategoryOption | null>
              immediate options={[...categories, NO_CATEGORY]} value={category} invalid={errorFor('category') !== undefined}
              onChange={(o) => { if (o?.id !== TYPED) setCategory({ id: o?.id ?? '', text: '' }); }}
              onQueryChange={(q) => setCategory(q === '' ? { id: '', text: '' } : { id: '', text: q })}
              displayValue={(o) => (o === null || o.id === '' ? '' : o.label)} toggleLabel={t('ledger.add.showOptions')} placeholder={t('ledger.tx.noCategory')}
              filter={(o, q) => o !== null && o.id !== '' && includesLetters(o.label, q)}
            >
              {(o) => (
                <ComboboxOption value={o}>
                  {o === null || o.id === '' ? <ComboboxLabel>{t('ledger.tx.noCategory')}</ComboboxLabel>
                    : o.parent === undefined ? <ComboboxLabel>{o.label}</ComboboxLabel>
                      : <ComboboxLabel className="ps-4"><span className="sr-only">{o.parent} › </span>{o.name}</ComboboxLabel>}
                </ComboboxOption>
              )}
            </Combobox>
          </div>
          {chips.length > 0 ? <div className="mt-2"><ChoiceChips label={t('ledger.add.recentCategories')} choices={chips} value={choice.text === '' ? choice.id : ''} onChoose={(id) => setCategory({ id, text: '' })} /></div> : null}
          {errorFor('category') ? <ErrorMessage>{errorFor('category')}</ErrorMessage> : null}
        </Field>
      )}
      <div data-field="when">
        <InputField label={t('ledger.tx.when')} type="datetime-local" value={when} onChange={(e) => patch({ when: e.target.value })} error={errorFor('when')} />
      </div>
      {fieldsIn('main')}
      {layout.hasMore ? (
        <Disclosure
          title={t('ledger.add.more')} summary={t('ledger.add.moreSummary')} open={moreOpen}
          onOpenChange={(open) => { setMoreOpen(open); prefsStore.update((p) => (p.moreDetailsOpen === open ? p : { ...p, moreDetailsOpen: open })); }}
        >
          <div className="space-y-4">{fieldsIn('more')}</div>
        </Disclosure>
      ) : null}
      {error ? <p ref={intoView} role="alert" className="text-(--danger)">{error}</p> : null}
    </form>
  );
}

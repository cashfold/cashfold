'use client';

import { isAmountExpression } from '@cashfold/core';
import { useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { InputField } from '../forms/Field';
import { separatorsFor } from '../i18n/i18n';
import { useI18n } from '../i18n/I18nProvider';
import { Button } from '../kit';
import { decimalsOf, formatMoney } from '../ledger/format';
import { useLedger } from '../ledger/LedgerProvider';
import { amountProblem } from './draft';
import { focusInSheet, useCoarsePointer } from './useTouchFocus';

/** The operator row: what a button shows, the key of its spoken name, and what it inserts. A minus in front of a number must be the ASCII one. */
export const OPERATORS = [['+', 'plus', '+'], ['−', 'minus', '-'], ['×', 'times', '×'], ['÷', 'divide', '÷'], ['(', 'open', '('], [')', 'close', ')']] as const;

/**
 * The one money input. It parses what was typed exactly: "1.239" in a two-decimal currency is an error the person sees, never a silent rounding.
 * A sum such as "12.50 + 3.20 * 2" is worked out exactly (spec 020): the sum stays in the field as typed, the result is shown in the note under the
 * field (in a polite live region), and the result is what the form saves. A finger gets the decimal keypad with a row of the operators and the
 * app language's decimal mark, which it lacks (spec 023, research R5); a mouse and keyboard get the field as it was.
 */
export function AmountInput({ label, currency, value, onChange, hint, error, required, disabled, autoFocus, takeFocus, emphasis }: {
  label: string; currency: string; value: string; onChange: (text: string) => void; hint?: ReactNode | undefined; error?: ReactNode | undefined;
  required?: boolean | undefined; disabled?: boolean | undefined; autoFocus?: boolean;
  /** Focused when it first mounts while this holds true, which it then clears: once per opening of a sheet. */
  takeFocus?: MutableRefObject<boolean> | undefined;
  /** The sheet's main amount: the most prominent value on it. */
  emphasis?: boolean | undefined;
}) {
  const { t, locale } = useI18n();
  const ledger = useLedger();
  const known = currency !== '';
  const parsed = !known || value.trim() === '' ? undefined : ledger.parse(value, currency);
  const typedSum = parsed !== undefined && isAmountExpression(value);
  // Until the evaluator is loaded a sum is neither an error nor a result.
  const waiting = typedSum && !ledger.mathReady;
  const sum = typedSum && !waiting;
  // While the person is still typing, nothing is flagged (spec 023, FR-021). An empty field is left to the form, which knows if it is required.
  const [focused, setFocused] = useState(false);
  const found = parsed !== undefined && !waiting ? amountProblem(value, currency, locale, ledger.parse) : undefined;
  const problem: ReactNode = found && !focused ? t(found.key, found.params) : error;
  // A valid sum shows its result in place of the usual hint; a plain number shows the usual hint.
  const note: ReactNode = sum && parsed !== undefined && parsed.ok
    ? <span aria-live="polite" aria-atomic="true" data-testid="amount-result">{t('ledger.amount.result', { amount: formatMoney(parsed.value, currency, locale) })}</span>
    : hint ?? t('ledger.amount.hint', { decimals: decimalsOf(currency) });
  const coarse = useCoarsePointer();
  const input = useRef<HTMLInputElement | null>(null);
  const attach = (node: HTMLInputElement | null) => {
    input.current = node;
    if (node !== null && takeFocus?.current === true) {
      takeFocus.current = false;
      focusInSheet(node);
    }
  };

  function insert(text: string) {
    const field = input.current;
    const start = field?.selectionStart ?? value.length;
    const end = field?.selectionEnd ?? value.length;
    // The new value is in the field before the cursor is placed after what was inserted, so the next key lands there.
    flushSync(() => onChange(`${value.slice(0, start)}${text}${value.slice(end)}`));
    field?.focus();
    field?.setSelectionRange(start + text.length, start + text.length);
  }

  const mark = separatorsFor(locale).decimal;
  return (
    <div {...(emphasis ? { className: '[&_input]:text-2xl [&_input]:font-bold [&_input]:tabular-nums' } : {})}>
      <InputField
        label={known ? `${label} (${currency})` : label} value={value} onChange={(e) => onChange(e.target.value)} inputMode={coarse ? 'decimal' : 'text'} autoComplete="off" ref={attach} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        hint={note} error={problem} {...(required ? { required: true } : {})} {...(disabled ? { disabled: true } : {})} {...(autoFocus ? { autoFocus: true } : {})}
      />
      {coarse && !disabled ? (
        <div className="mt-2 flex flex-wrap gap-1.5" dir="ltr">
          {[...OPERATORS, [mark, 'decimal', mark] as const].map(([symbol, name, inserted]) => (
            <Button
              key={name} type="button" outline className="min-h-11 min-w-11" aria-label={t(`ledger.amount.op.${name}`)}
              // The field keeps its focus, and with it the keyboard.
              onPointerDown={(e: React.PointerEvent) => e.preventDefault()} onMouseDown={(e: React.MouseEvent) => e.preventDefault()}
              onClick={() => insert(inserted)}
            >
              {symbol}
            </Button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

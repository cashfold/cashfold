'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { EntryDraft, ErrorField, FieldError } from './draft';

/** What the draft holds at a field, so a message can go once the field is changed. */
function valueAt(draft: EntryDraft, field: ErrorField): string {
  if (field === 'account') return draft.accountId;
  if (field === 'category') return draft.kind === 'income' ? `${draft.category.income.id}\n${draft.category.income.text}` : `${draft.category.expense.id}\n${draft.category.expense.text}`;
  if (field === 'tags') return [...draft.tagNames, draft.tagText].join('\n');
  return draft[field];
}

/**
 * The messages a failed save puts at the fields of a form (spec 023, FR-020). The first failed field is scrolled into view and focused. A field is
 * found by the `data-field` on the element around it.
 */
export function useFieldErrors(draft: EntryDraft) {
  const { t } = useI18n();
  const formRef = useRef<HTMLFormElement>(null);
  const [failed, setFailed] = useState<{ errors: readonly FieldError[]; at: EntryDraft }>();

  // Runs after the render that shows the messages and opens whatever group holds the field.
  useEffect(() => {
    const first = failed?.errors[0];
    if (first === undefined) return;
    const control = formRef.current?.querySelector<HTMLElement>(`[data-field="${first.field}"] :is(input, textarea, select, button)`);
    control?.focus({ preventScroll: true });
    control?.closest('[data-field]')?.scrollIntoView({ block: 'center' });
  }, [failed]);

  return {
    formRef,
    errorFor(field: ErrorField): string | undefined {
      const found = failed?.errors.find((e) => e.field === field);
      return found && valueAt(draft, field) === valueAt(failed!.at, field) ? t(found.key, found.params) : undefined;
    },
    fail: (errors: readonly FieldError[]) => setFailed({ errors, at: draft }),
    forget: () => setFailed(undefined),
  };
}

/** Scrolls a message that belongs to no field into view when it appears (SC-006). A stable function, so it runs only then. */
export const intoView = (node: HTMLElement | null) => node?.scrollIntoView({ block: 'nearest' });

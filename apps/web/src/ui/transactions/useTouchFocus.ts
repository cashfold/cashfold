'use client';

// Touch devices (spec 023, research R4). iOS opens the keyboard only for focus made inside the tap, and the sheet mounts after a route change, so
// the tap first focuses an off-screen decimal input; the sheet then moves focus to its amount, which keeps the keyboard open.
import { useSyncExternalStore } from 'react';

const COARSE = '(pointer: coarse)';
const GHOST_MS = 3_000;

export const isCoarsePointer = (): boolean => typeof window !== 'undefined' && window.matchMedia?.(COARSE).matches === true;

function subscribe(changed: () => void): () => void {
  const query = window.matchMedia(COARSE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

/** True where the main pointer is a finger. */
export const useCoarsePointer = (): boolean => useSyncExternalStore(subscribe, isCoarsePointer, () => false);

/**
 * Focuses a field of a sheet that has just opened, and keeps it there: on a coarse pointer Headless UI skips initial focus and focuses the dialog
 * itself a moment later. Focus is handed back inside that same event, so there is no gap in which the keyboard closes.
 */
export function focusInSheet(field: HTMLElement): void {
  field.focus();
  const dialog = field.closest<HTMLElement>('[role="dialog"]');
  if (dialog === null || !isCoarsePointer()) return;
  const back = (event: FocusEvent) => {
    if (event.target === dialog) field.focus();
  };
  dialog.addEventListener('focusin', back);
  setTimeout(() => dialog.removeEventListener('focusin', back), 500);
}

/** Call inside the tap that opens the sheet. */
export function openKeyboardNow(): void {
  if (!isCoarsePointer()) return;
  const ghost = document.createElement('input');
  ghost.inputMode = 'decimal';
  ghost.tabIndex = -1;
  ghost.setAttribute('aria-hidden', 'true');
  ghost.className = 'sr-only fixed top-0';
  const remove = () => setTimeout(() => ghost.remove(), 0);
  ghost.addEventListener('blur', remove, { once: true });
  document.body.append(ghost);
  ghost.focus({ preventScroll: true });
  setTimeout(() => ghost.remove(), GHOST_MS);
}

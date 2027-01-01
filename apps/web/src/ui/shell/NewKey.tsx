'use client';

import { useEffect } from 'react';
import { useCore } from '../core/CoreProvider';
import { useDesktop } from '../desktop/useDesktop';
import { useAddSheet } from './add-context';
import { isNewKey } from './new-key';

/** Listens for N in a browser. Mounted in the unlocked shell, so a locked app has no listener; nothing happens under a dialog or the privacy cover. */
export function NewKey() {
  const { openAdd } = useAddSheet();
  const { isDesktop } = useDesktop();
  const { covered } = useCore();
  useEffect(() => {
    if (isDesktop || covered) return;
    const onKey = (event: KeyboardEvent) => {
      if (!isNewKey(event) || document.querySelector('[role="dialog"],[role="alertdialog"],dialog[open]') !== null) return;
      event.preventDefault();
      openAdd();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isDesktop, covered, openAdd]);
  return null;
}

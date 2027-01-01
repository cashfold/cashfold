import type { EntryDraft } from './draft';

/** Changes the sheet's draft. The function form reads the latest values, for changes made from an event that may be behind. */
export type PatchDraft = (change: Partial<EntryDraft> | ((draft: EntryDraft) => Partial<EntryDraft>)) => void;

// What a mode of the add sheet (transaction or transfer) tells the sheet around it. What is typed is not reported: it lives in the sheet's draft.
export interface ModeReport {
  /** Whether a save is running (the Save button waits). */
  busy(busy: boolean): void;
  /** Whether the sheet shows the inline exchange-rate prompt instead of the form. */
  rateMode(on: boolean): void;
  /** Saved: closes the sheet and announces `messageKey`. */
  done(messageKey: string): void;
}

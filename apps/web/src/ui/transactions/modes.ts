import type { EntryDraft } from './draft';
import type { SaveResult } from './save';

/** Changes the sheet's draft. The function form reads the latest values, for changes made from an event that may be behind. */
export type PatchDraft = (change: Partial<EntryDraft> | ((draft: EntryDraft) => Partial<EntryDraft>)) => void;

// What a mode of the add sheet (transaction or transfer) asks of the sheet around it. What is typed is not reported: it lives in the sheet's draft.
export interface ModeReport {
  /** Saves the draft. On success the sheet announces it and closes; any other result is the mode's to show. */
  save(): Promise<SaveResult>;
  /** Whether the sheet shows the inline exchange-rate prompt instead of the form. */
  rateMode(on: boolean): void;
  /** Something is being written outside `save`: the sheet cannot be closed or saved meanwhile. */
  busy(on: boolean): void;
}

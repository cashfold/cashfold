// The page refuses to unload while it holds an entry that is not saved (`beforeunload`). A browser asks the person about that; Electron does not, and
// silently refuses to close or quit. So the shell asks, in its own words, and the page is unloaded only when the person says to discard.

export interface UnloadGuardContents {
  on(event: 'will-prevent-unload', listener: (event: { preventDefault(): void }) => void): unknown;
}

export interface UnloadGuardDeps {
  /** Asks the person; true when they choose to discard. */
  confirmDiscard(): boolean;
  /** They chose to stay: a quit that was under way is off. */
  stay(): void;
}

export function guardUnload(contents: UnloadGuardContents, deps: UnloadGuardDeps): void {
  contents.on('will-prevent-unload', (event) => {
    // Preventing this event ignores the page's refusal, so the unload goes on.
    if (deps.confirmDiscard()) event.preventDefault();
    else deps.stay();
  });
}

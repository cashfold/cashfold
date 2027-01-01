'use client';

// Every way of closing the add sheet goes through here (spec 023, FR-012 to FR-015, FR-039; research R6). The sheet has its own history entry, so
// Back closes it; with unsaved input the entry is put back and the person is asked. Nothing about the entry is written to history or storage.
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef } from 'react';

export interface GuardEnv {
  state(): { dirty: boolean; busy: boolean; asking: boolean };
  /** Shows or hides the discard question. */
  ask(on: boolean): void;
  /** Puts the sheet's history entry back after it was popped. */
  restore(): void;
  /** Takes the sheet out of the address (a step back, or a rewrite), then calls `done`. */
  leaveEntry(done: () => void): void;
  /** Takes back a navigation that would leave the sheet behind. */
  undo(): void;
  goTo(url: string): void;
  /** Unmounts the sheet and drops the draft. */
  closed(): void;
}

export interface SheetGuard {
  /** Closes without asking (saved, or nothing left to keep), then runs `then`. */
  close(then?: () => void): void;
  /** Cancel, Escape or the backdrop. */
  requestClose(): void;
  /** The browser moved back. */
  popped(): void;
  /** The screen changed under the sheet. */
  navigated(url: string): void;
  /** Runs `run` once the sheet is out of the way: at once if clean, after a discard if dirty, never if a save is running. */
  leave(run: () => void): void;
  discard(): void;
  keep(): void;
}

export function createSheetGuard(env: GuardEnv): SheetGuard {
  let closing = false;
  let undoing = false;
  let pending: (() => void) | undefined;

  function close(then?: () => void): void {
    if (closing) return;
    closing = true;
    env.leaveEntry(() => {
      env.closed();
      then?.();
    });
  }
  function askFirst(then?: () => void): void {
    pending = then;
    env.ask(true);
  }
  function keep(): void {
    pending = undefined;
    env.ask(false);
  }
  /** The entry is already gone: there is nothing to take out of the address. */
  function gone(): void {
    closing = true;
    env.closed();
  }

  return {
    close,
    keep,
    requestClose() {
      const { dirty, busy } = env.state();
      if (busy) return;
      if (dirty) askFirst();
      else close();
    },
    popped() {
      if (closing) return;
      if (undoing) {
        undoing = false;
        return;
      }
      const { dirty, busy, asking } = env.state();
      if (!dirty && !busy && !asking) return gone();
      env.restore();
      if (busy) return;
      if (asking) keep();
      else askFirst();
    },
    navigated(url) {
      if (closing) return;
      const { dirty, busy } = env.state();
      if (!dirty && !busy) return gone();
      undoing = true;
      env.undo();
      if (!busy) askFirst(() => env.goTo(url));
    },
    leave(run) {
      const { dirty, busy } = env.state();
      if (busy || closing) return;
      if (dirty) askFirst(run);
      else close(run);
    },
    discard() {
      const then = pending;
      pending = undefined;
      env.ask(false);
      close(then);
    },
  };
}

// The one open sheet, so something outside it (the desktop menu's Fold switch) can ask it to get out of the way first.
let openSheet: SheetGuard | undefined;

export function registerSheet(guard: SheetGuard): () => void {
  openSheet = guard;
  return () => {
    if (openSheet === guard) openSheet = undefined;
  };
}

export function requestLeave(run: () => void): void {
  if (openSheet === undefined) run();
  else openSheet.leave(run);
}

/** How the sheet came to have (or not have) a history entry of its own. */
export type SheetEntry =
  /** The sheet adds one itself (editing an existing record). */
  | 'push'
  /** There is one already: `openAdd` added it, or the person arrived by Back or Forward. */
  | 'pushed'
  /** Opened from a link or a reload: closing rewrites the address. */
  | 'link';

/** The address without the parameters that hold the sheet open. `account` is a list filter on the transactions screen, so it stays there. */
export function withoutSheetParams(href: string): string {
  const url = new URL(href);
  url.searchParams.delete('new');
  if (url.pathname !== '/transactions/') url.searchParams.delete('account');
  return `${url.pathname}${url.search}`;
}

export function useSheetGuard({ entry, dirty, busy, asking, onAsk, onClosed }: { entry: SheetEntry; dirty: boolean; busy: boolean; asking: boolean; onAsk: (on: boolean) => void; onClosed: () => void }): SheetGuard {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const latest = useRef({ dirty, busy, asking, onAsk, onClosed, router });
  latest.current = { dirty, busy, asking, onAsk, onClosed, router };
  /** The sheet's own address, and whether there is a history entry to step back over. Kept in a ref: a re-run effect must not push twice. */
  const here = useRef({ href: '', hasEntry: entry === 'pushed' });

  const guard = useMemo(
    () =>
      createSheetGuard({
        state: () => latest.current,
        ask: (on) => {
          latest.current = { ...latest.current, asking: on };
          latest.current.onAsk(on);
        },
        restore: () => {
          window.history.pushState(null, '', here.current.href);
          here.current.hasEntry = true;
        },
        leaveEntry: (done) => {
          if (!here.current.hasEntry) {
            latest.current.router.replace(withoutSheetParams(window.location.href));
            return done();
          }
          window.addEventListener('popstate', () => done(), { once: true });
          window.history.back();
        },
        undo: () => window.history.back(),
        goTo: (url) => latest.current.router.push(url),
        closed: () => latest.current.onClosed(),
      }),
    [],
  );

  useEffect(() => {
    if (here.current.href === '') {
      here.current.href = window.location.href;
      if (entry === 'push') {
        window.history.pushState(null, '', here.current.href);
        here.current.hasEntry = true;
      }
    }
    const pop = () => guard.popped();
    window.addEventListener('popstate', pop);
    const release = registerSheet(guard);
    return () => {
      window.removeEventListener('popstate', pop);
      release();
    };
  }, [guard, entry]);

  // A route change that was not a step back (a menu shortcut, say) would leave the sheet over another screen.
  useEffect(() => {
    if (here.current.href === '' || window.location.href === here.current.href) return;
    const url = new URL(window.location.href);
    const own = new URL(here.current.href);
    if (url.pathname !== own.pathname) guard.navigated(`${url.pathname}${url.search}`);
  }, [pathname, params, guard]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, busy]);

  return guard;
}

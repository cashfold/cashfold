import { beforeEach, describe, expect, it } from 'vitest';
import { createSheetGuard, registerSheet, requestLeave, type GuardEnv, type SheetGuard } from './useSheetGuard';

// The web app cannot trigger a Fold switch from the desktop menu, so its rules (and the history rules under them) are proven here.

interface Fake extends GuardEnv {
  dirty: boolean;
  busy: boolean;
  asking: boolean;
  log: string[];
  /** Completes a pending step back, as the browser does a moment later. */
  settle(): void;
}

function fake(): { env: Fake; guard: SheetGuard } {
  let pending: (() => void) | undefined;
  const env: Fake = {
    dirty: false, busy: false, asking: false, log: [],
    state: () => ({ dirty: env.dirty, busy: env.busy, asking: env.asking }),
    ask: (on) => { env.asking = on; env.log.push(on ? 'ask' : 'unask'); },
    restore: () => env.log.push('restore'),
    leaveEntry: (done) => { env.log.push('back'); pending = done; },
    undo: () => env.log.push('undo'),
    goTo: (url) => env.log.push(`go ${url}`),
    closed: () => env.log.push('closed'),
    settle: () => { const done = pending; pending = undefined; done?.(); },
  };
  return { env, guard: createSheetGuard(env) };
}

let env: Fake;
let guard: SheetGuard;
let ran: number;
const run = () => { ran++; env.log.push('run'); };
beforeEach(() => {
  ({ env, guard } = fake());
  ran = 0;
});

describe('leaving for something else (a Fold switch)', () => {
  it('closes a clean sheet first and runs only after the step back has completed', () => {
    guard.leave(run);
    expect(ran).toBe(0);
    env.settle();
    expect(env.log).toEqual(['back', 'closed', 'run']);
  });

  it('asks while dirty; confirming closes and then runs', () => {
    env.dirty = true;
    guard.leave(run);
    expect(env.log).toEqual(['ask']);
    guard.discard();
    env.settle();
    expect(env.log).toEqual(['ask', 'unask', 'back', 'closed', 'run']);
  });

  it('keep editing stays, and a later discard does not switch', () => {
    env.dirty = true;
    guard.leave(run);
    guard.keep();
    guard.requestClose();
    guard.discard();
    env.settle();
    expect(ran).toBe(0);
  });

  it('is ignored while a save is in progress', () => {
    env.busy = true;
    guard.leave(run);
    env.busy = false;
    guard.close();
    env.settle();
    expect(ran).toBe(0);
  });

  it('runs at once when no sheet is open', () => {
    requestLeave(run);
    expect(ran).toBe(1);
    const release = registerSheet(guard);
    requestLeave(run);
    expect(ran).toBe(1);
    release();
    requestLeave(run);
    expect(ran).toBe(2);
  });
});

describe('Back', () => {
  it('closes a clean sheet without another step', () => {
    guard.popped();
    expect(env.log).toEqual(['closed']);
  });

  it('puts the entry back and asks when dirty; Back again keeps editing', () => {
    env.dirty = true;
    guard.popped();
    guard.popped();
    expect(env.log).toEqual(['restore', 'ask', 'restore', 'unask']);
  });

  it('only puts the entry back while saving', () => {
    env.dirty = true;
    env.busy = true;
    guard.popped();
    expect(env.log).toEqual(['restore']);
  });

  it('ignores the step back it took itself', () => {
    guard.close();
    guard.popped();
    env.settle();
    expect(env.log).toEqual(['back', 'closed']);
  });
});

describe('leaving the screen', () => {
  it('undoes the navigation, asks, and goes there after a discard', () => {
    env.dirty = true;
    guard.navigated('/overview/');
    guard.popped(); // from the undo
    expect(env.log).toEqual(['undo', 'ask']);
    guard.discard();
    env.settle();
    expect(env.log).toEqual(['undo', 'ask', 'unask', 'back', 'closed', 'go /overview/']);
  });

  it('lets a clean sheet go with the screen', () => {
    guard.navigated('/overview/');
    expect(env.log).toEqual(['closed']);
  });
});

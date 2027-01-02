import { describe, expect, it, vi } from 'vitest';
import { guardUnload } from './unload-guard';

function refuse(discard: boolean) {
  let listener: (event: { preventDefault(): void }) => void = () => undefined;
  const stay = vi.fn();
  const preventDefault = vi.fn();
  guardUnload({ on: (_name, next) => (listener = next) }, { confirmDiscard: () => discard, stay });
  listener({ preventDefault });
  return { stay, preventDefault };
}

describe('a page that refuses to unload', () => {
  it('is unloaded when the person chooses to discard', () => {
    const { stay, preventDefault } = refuse(true);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(stay).not.toHaveBeenCalled();
  });

  it('stays, and the quit is called off, when they keep editing', () => {
    const { stay, preventDefault } = refuse(false);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(stay).toHaveBeenCalledOnce();
  });
});

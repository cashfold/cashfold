import { describe, expect, it } from 'vitest';
import { isNewKey, type NewKeyEvent } from './new-key';

const press = (more: Partial<NewKeyEvent> = {}): NewKeyEvent => ({
  key: 'n', code: 'KeyN', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, repeat: false, defaultPrevented: false, target: null, ...more,
});

describe('isNewKey', () => {
  it('is n or N with no modifier', () => {
    expect(isNewKey(press())).toBe(true);
    expect(isNewKey(press({ key: 'N', shiftKey: true }))).toBe(true);
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const) expect(isNewKey(press({ [modifier]: true })), modifier).toBe(false);
  });

  it('is the same physical key on a layout that types no Latin letter there, and not on one that types another', () => {
    expect(isNewKey(press({ key: 'т' }))).toBe(true);
    expect(isNewKey(press({ key: 'b' }))).toBe(false);
    expect(isNewKey(press({ key: 'm', code: 'KeyM' }))).toBe(false);
    expect(isNewKey(press({ key: 'Dead' }))).toBe(false);
  });

  it('ignores a held key, one already handled and one being composed', () => {
    expect(isNewKey(press({ repeat: true }))).toBe(false);
    expect(isNewKey(press({ defaultPrevented: true }))).toBe(false);
    expect(isNewKey(press({ isComposing: true }))).toBe(false);
  });

  it('ignores a key typed into a field', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) expect(isNewKey(press({ target: { tagName } as never })), tagName).toBe(false);
    expect(isNewKey(press({ target: { tagName: 'DIV', isContentEditable: true } as never }))).toBe(false);
    expect(isNewKey(press({ target: { tagName: 'BUTTON' } as never }))).toBe(true);
  });
});

// The key that opens a new entry in a browser: N on its own (spec 023, FR-029). The desktop app has its own table entry, Command or Control+N.

export interface NewKeyEvent {
  readonly key: string;
  readonly code: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly shiftKey: boolean;
  readonly repeat: boolean;
  readonly defaultPrevented: boolean;
  readonly isComposing?: boolean;
  readonly target: unknown;
}

function typing(target: unknown): boolean {
  const element = target as { tagName?: string; isContentEditable?: boolean } | null;
  return element?.isContentEditable === true || /^(INPUT|TEXTAREA|SELECT)$/.test(element?.tagName ?? '');
}

export function isNewKey(event: NewKeyEvent): boolean {
  if (event.defaultPrevented || event.isComposing === true || event.repeat) return false;
  if (event.ctrlKey || event.metaKey || event.altKey || typing(event.target)) return false;
  if (event.key.toLowerCase() === 'n') return true;
  // On a layout with another alphabet (Ukrainian types т there) the key's place is what the person knows.
  return event.code === 'KeyN' && /^\p{Letter}$/u.test(event.key) && !/^\p{Script=Latin}$/u.test(event.key);
}

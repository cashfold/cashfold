import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { I18nProvider } from '../i18n/I18nProvider';
import { LedgerContext } from '../ledger/LedgerProvider';
import { RatePrompt } from './RatePrompt';

describe('the exchange-rate step', () => {
  it('says it is busy while the rate is being written, so the sheet cannot be discarded under it', async () => {
    let finish!: (r: { ok: true }) => void;
    const ledger = { run: () => new Promise((resolve) => { finish = resolve; }) } as never;
    const busy = vi.fn();
    const saved = vi.fn();
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    flushSync(() => root.render(
      <I18nProvider>
        <LedgerContext.Provider value={ledger}>
          <RatePrompt currency="EUR" asOfUtcS={1} formId="rate" onSaved={saved} onBack={() => undefined} onBusy={busy} />
          <button type="submit" form="rate">Save rate</button>
        </LedgerContext.Provider>
      </I18nProvider>,
    ));
    await userEvent.fill(host.querySelector('input')!, '0.9');
    await userEvent.click(host.querySelector('button[type="submit"]')!);
    expect(busy.mock.calls).toEqual([[true]]);
    expect(host.querySelector<HTMLButtonElement>('button[type="button"]')!.disabled).toBe(true);
    finish({ ok: true });
    await vi.waitFor(() => expect(saved).toHaveBeenCalled());
    expect(busy.mock.calls).toEqual([[true], [false]]);
    root.unmount();
    host.remove();
  });
});

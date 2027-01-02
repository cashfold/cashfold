import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import '../../app/globals.css';
import { Button, Sheet } from '.';

// The keyboard covers the bottom of the window without resizing it (Safari): the sheet and its footer stay above it at every width (spec 023, FR-006).

describe('a sheet over the on-screen keyboard', () => {
  for (const [name, width] of [['a phone', 390], ['a tablet or a phone on its side', 900]] as const) {
    it(`keeps its footer above the keyboard on ${name}`, async () => {
      await page.viewport(width, 700);
      const viewport = window.visualViewport!;
      const host = document.createElement('div');
      document.body.append(host);
      const root = createRoot(host);
      flushSync(() => root.render(
        <Sheet open onClose={() => undefined} title="Entry" footer={<Button>Save</Button>}>
          <div style={{ height: 900 }}>Fields</div>
        </Sheet>,
      ));
      const save = () => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Save')!;
      Object.defineProperty(viewport, 'height', { configurable: true, get: () => window.innerHeight - 300 });
      viewport.dispatchEvent(new Event('resize'));
      await vi.waitFor(() => expect(save().getBoundingClientRect().bottom).toBeLessThanOrEqual(window.innerHeight - 300));
      delete (viewport as { height?: number }).height;
      viewport.dispatchEvent(new Event('resize'));
      await vi.waitFor(() => expect(save().getBoundingClientRect().bottom).toBeGreaterThan(window.innerHeight - 300));
      root.unmount();
      host.remove();
    });
  }
});

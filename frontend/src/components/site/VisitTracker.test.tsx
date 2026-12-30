// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { startTracking } from './VisitTracker';

it('reports the page once, without what was searched for, then opened documents', () => {
  const sent = vi.fn<(url: string, body: string) => boolean>(() => true);
  const messages = () => sent.mock.calls.map(([, body]) => JSON.parse(body));
  Object.defineProperty(navigator, 'sendBeacon', { value: sent, configurable: true });
  window.history.replaceState(null, '', '/ru/?s=secret');

  startTracking();
  startTracking();
  expect(sent.mock.calls[0][0]).toBe('/api/visit/');
  expect(messages()).toEqual([{ path: '/ru/search/', referrer: '' }]);

  sent.mockClear();
  document.body.innerHTML = '<a href="/wp-content/uploads/2026/a.pdf"><b>PDF</b></a><a href="/ru/home/"><b>x</b></a>';
  for (const inner of document.querySelectorAll('b')) {
    inner.parentElement!.addEventListener('click', (e) => e.preventDefault());
    inner.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }
  expect(messages().map((m) => m.file)).toEqual(['/wp-content/uploads/2026/a.pdf']);
});

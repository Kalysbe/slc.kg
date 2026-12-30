import { describe, expect, it } from 'vitest';
import { servedPages } from '@/content/pages/served';
import { boundedText, deviceOf, parseBeacon, sameOrigin, sourceOf, visitOf, withinLimit } from './visits';

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const headers = (more: Record<string, string> = {}) => new Headers({ 'user-agent': CHROME, host: 'slc.kg', 'x-forwarded-for': '10.0.0.1, 203.0.113.7', ...more });
const now = new Date('2026-12-23T05:00:00Z');
const visit = (path: string, more?: Record<string, string>, at = now) => visitOf({ path, referrer: '' }, headers(more), at);

describe('visits', () => {
  it('accepts only messages of the tracker', () => {
    expect(parseBeacon('{"path":"/ru/home/","referrer":""}')).toEqual({ path: '/ru/home/', referrer: '' });
    for (const bad of ['', 'x', 'null', '[]', '{}', '{"path":1}', '{"path":"ru"}', '{"path":"/?s=secret"}', '{"path":"/","referrer":5}', '{"path":"/","file":"x"}']) {
      expect(parseBeacon(bad), bad).toBeNull();
    }
  });

  it('tells pages of the site from unknown addresses, in one spelling', () => {
    const ky = servedPages().find((p) => p.lang === 'ky' && p.url.includes('%'))!;
    expect(visit(ky.url)).toMatchObject({ kind: 'view', path: decodeURIComponent(ky.url).toLowerCase(), lang: 'ky' });
    expect(visit(ky.url.toUpperCase().slice(0, -1))?.path).toBe(visit(ky.url)?.path);
    expect(visit('/ru/home/')).toMatchObject({ kind: 'view', lang: 'ru' });
    expect(visit('/en/search/')).toMatchObject({ kind: 'view', lang: 'en' });
    expect(visit('/ru/no-such-page/')).toMatchObject({ kind: 'missing', lang: 'ru' });
    expect(visit('/%E0%A4%A/')).toMatchObject({ kind: 'missing' });
    expect(visit('/a%00b/')?.path).toBe('/ab/');
  });

  it('starts a new day at midnight in Bishkek, with new visitor hashes', () => {
    const before = visit('/', {}, new Date('2026-12-22T17:59:59Z'))!;
    const after = visit('/', {}, new Date('2026-12-22T18:00:00Z'))!;
    expect([before.day, after.day]).toEqual(['2026-12-22', '2026-12-23']);
    expect(before.visitor).not.toBe(after.visitor);
  });

  it('keeps no address and tells visitors apart', () => {
    const row = visit('/')!;
    expect(JSON.stringify(row)).not.toContain('203.0.113.7');
    expect(row.visitor).toMatch(/^[0-9a-f]{16}$/);
    expect(visit('/ru/home/')!.visitor).toBe(row.visitor);
    expect(visit('/', { 'x-forwarded-for': '203.0.113.8' })!.visitor).not.toBe(row.visitor);
  });

  it('skips robots, staff and files that are not on the site', () => {
    expect(visit('/', { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' })).toBeNull();
    expect(visit('/', { 'user-agent': '' })).toBeNull();
    expect(visit('/', { cookie: 'a=1; payload-token=x' })).toBeNull();
    for (const file of ['/wp-content/uploads/no-such.pdf', '/wp-content/uploads/../../package.pdf', '/etc/passwd', '/wp-content/uploads/a.php']) {
      expect(visitOf({ path: '/', referrer: '', file }, headers(), now), file).toBeNull();
    }
  });

  it('reads the source and the device', () => {
    expect(sourceOf('https://www.google.com/', 'slc.kg')).toBe('google.com');
    expect(sourceOf('https://www.slc.kg/ru/', 'slc.kg')).toBeNull();
    expect(sourceOf('http://localhost:3100/', 'localhost:3100')).toBeNull();
    expect(sourceOf('', 'slc.kg')).toBe('');
    expect(sourceOf('android-app://org.telegram.messenger/', 'slc.kg')).toBe('');
    expect([deviceOf(CHROME), deviceOf(IPHONE), deviceOf('Mozilla/5.0 (Linux; Android 15; SM-X710) Safari')]).toEqual(['desktop', 'phone', 'tablet']);
  });

  it('limits one visitor, the body size and foreign sites', async () => {
    const results = Array.from({ length: 121 }, () => withinLimit('v', 0));
    expect(results.filter(Boolean)).toHaveLength(120);
    expect(withinLimit('v', 10 * 60 * 1000)).toBe(true);
    expect(await boundedText(new Request('http://x/', { method: 'POST', body: 'a'.repeat(5000) }))).toBeNull();
    expect(await boundedText(new Request('http://x/', { method: 'POST', body: 'ok' }))).toBe('ok');
    expect(sameOrigin(new Headers({ 'sec-fetch-site': 'cross-site', origin: 'http://slc.kg', host: 'slc.kg' }))).toBe(false);
    expect(sameOrigin(new Headers({ origin: 'https://slc.kg', host: 'slc.kg' }))).toBe(true);
    expect(sameOrigin(new Headers({ host: 'slc.kg' }))).toBe(false);
  });
});

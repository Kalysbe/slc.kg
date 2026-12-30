import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import * as en from './generated/en/home';
import * as ky from './generated/ky/home';
import * as ru from './generated/ru/home';
import { captchaScripts, localScripts, localStyles, localUrl } from './localAssets';

const CDN = 'https://unpkg.com/leaflet@1.9.4/dist/';
const OWN = '/vendor/leaflet/1.9.4/';
const file = (url: string) => path.join(process.cwd(), 'public', url.split('?')[0]);

describe.each(Object.entries({ ky, ru, en }))('Leaflet on %s pages', (_, page) => {
  it('is loaded from the site, not from unpkg.com', () => {
    const src = localScripts(page.scripts).find((s) => s.id === 'leaflet-js-js')?.src ?? '';
    expect(src).toBe(`${OWN}leaflet.js?ver=1.9.4`);
    expect(fs.existsSync(file(src))).toBe(true);
  });

  it('keeps every stylesheet and their order; only the address changes', () => {
    const before = renderToStaticMarkup(createElement(page.HeadAssets));
    const after = renderToStaticMarkup(localStyles(page.HeadAssets()));
    expect(before).toContain(`${CDN}leaflet.css`);
    expect(after).toBe(before.replaceAll(CDN, OWN));
  });
});

it('ships the images leaflet.css refers to', () => {
  const css = fs.readFileSync(file(`${OWN}leaflet.css`), 'utf8');
  const images = [...css.matchAll(/url\((images\/[^)]+)\)/g)].map((m) => m[1]);
  expect(images.length).toBeGreaterThan(0);
  for (const i of images) expect(fs.existsSync(file(OWN + i)), i).toBe(true);
});

it('leaves other addresses alone', () => {
  expect(localUrl('https://www.google.com/recaptcha/api.js')).toBe('https://www.google.com/recaptcha/api.js');
  expect(localUrl('/wp-includes/js/jquery/jquery.min.js')).toBe('/wp-includes/js/jquery/jquery.min.js');
});

it('loads reCAPTCHA only when the server checks it', () => {
  const ids = (checked: boolean) => captchaScripts(ky.scripts, checked).map((s) => `${s.id} ${s.src ?? s.code}`).join(' ');
  expect(ids(true)).toContain('google.com/recaptcha');
  expect(ids(false)).not.toMatch(/recaptcha/i);
  expect(captchaScripts(ky.scripts, true)).toHaveLength(captchaScripts(ky.scripts, false).length + 3);
});

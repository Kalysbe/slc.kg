import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ownRoute } from '@/proxy';

// The site icon of the old WordPress site (gold mark, transparent background), unchanged.
// Next.js adds the <link> tags of these files to every page (file convention).
const file = (name: string) => fs.readFileSync(path.resolve(import.meta.dirname, name));
const pngSize = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

describe('site icons', () => {
  it('favicon.ico holds the 32 px image', () => {
    const ico = file('favicon.ico');
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6]]).toEqual([1, 1, 32]);
    expect(pngSize(ico.subarray(ico.readUInt32LE(18)))).toEqual([32, 32]);
  });

  it.each([['icon.png', 192], ['apple-icon.png', 180]])('%s is %i px', (name, size) => {
    expect(pngSize(file(name))).toEqual([size, size]);
  });

  it.each(['/favicon.ico', '/icon.png', '/apple-icon.png'])('%s is not answered with the 404 page', (p) => {
    expect(ownRoute(p)).toBe(true);
  });
});

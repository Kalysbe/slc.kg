import { describe, expect, it } from 'vitest';
import { projectTiles } from './projects';
import wordpress from '@/test/fixtures/projects.json';

// The tiles WordPress returned (scripts/legacy/extract-projects.mjs), now computed from the project posts.
describe('project tiles', () => {
  it.each(['ky', 'ru', 'en'] as const)('%s: equal to WordPress', (lang) => {
    expect(projectTiles(lang)).toEqual(wordpress[lang]);
  });
});

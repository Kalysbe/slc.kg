// Page content as Bold Builder shortcode trees, exported from WordPress by
// scripts/legacy/export-bb-pages.mjs. Rendered by src/components/bb/engine.
import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import type { Lang } from '../types';
import { readContent } from '../store';

export type BbPage = { wpId: number; content: BbNode[] };

export const homePage = (lang: Lang) => readContent<BbPage>(`pages/${lang}/home.json`);

/** Top-level sections of a page (text between them is whitespace). */
export const sectionsOf = (page: BbPage) => page.content.filter((n) => typeof n !== 'string');

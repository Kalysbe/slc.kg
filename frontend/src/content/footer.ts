// Published footer content, with the bundled JSON as the fallback.
import { readContent } from './store.ts';
import type { FooterContent, Lang } from './types.ts';

export const siteFooter = (lang: Lang): FooterContent => readContent<Record<Lang, FooterContent>>('footer.json')[lang];

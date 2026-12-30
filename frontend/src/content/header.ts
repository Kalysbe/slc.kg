// Published header content, with the bundled JSON as the fallback.
import { readContent } from './store.ts';
import type { HeaderContent, Lang, SocialLink } from './types.ts';

type HeaderFile = { header: Record<Lang, HeaderContent>; socialLinks: SocialLink[] };

export const siteHeader = (lang: Lang): HeaderContent => readContent<HeaderFile>('header.json').header[lang];
export const socialLinks = (): SocialLink[] => readContent<HeaderFile>('header.json').socialLinks;

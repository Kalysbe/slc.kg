// Server-only: tiles of the completed projects, newest first, computed from the project posts (src/content/cases).
import { attachment, constrain, imageSrc } from '@/components/bb/engine/media';
import { excerptText } from '@/lib/excerpt';
import { cases } from './cases/load';
import type { Post } from './posts/load';
import type { Lang, Project, ProjectCategory } from './types';

function projectTile(p: Post): Project {
  const a = p.thumbnail ? attachment(String(p.thumbnail)) : undefined;
  const full = a ? imageSrc(a, 'full')[0] : '';
  const large = a?.sizes.boldthemes_large_square;
  // WordPress limits the reported size to the theme's content width before the ratio is taken.
  const [w, h] = a ? constrain((large ?? a).width, (large ?? a).height, 1200) : [1, 1];
  return {
    title: p.title,
    href: p.url,
    categories: p.categories.map((c) => c.slug),
    image: large ? full.slice(0, full.lastIndexOf('/') + 1) + large.file : full,
    imageFull: full,
    hw: h / w,
    excerpt: excerptText(p, 100),
  };
}

export const projectTiles = (lang: Lang): Project[] => cases.ofLang(lang).map(projectTile);

/** Portfolio categories offered as a filter (the site has none). */
export const projectCategories: Record<Lang, ProjectCategory[]> = {
  "ky": [],
  "ru": [],
  "en": []
};

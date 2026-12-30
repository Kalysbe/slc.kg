// Home page blocks that have been rewritten as components (the rest is still imported markup).
import type { Lang, NewsSectionContent, ProjectsSectionContent } from './types';
import { latestNews } from './news';
import { projectTiles } from './projects';

const PROJECTS: Record<Lang, Omit<ProjectsSectionContent, 'projects'>> = {
  ky: {
    top: 'normal',
    title: { bold: 'Биз', underline: ['ишке ашырган', 'долбоорлор'] },
    more: { label: 'Кененирээк', href: '/ky/биздин-ишке-ашырылган-долбоорлор/' },
  },
  ru: {
    top: 'medium',
    title: { bold: 'Наши', underline: ['реализованные', 'проекты'] },
    // No trailing slash on the live site either; WordPress redirects it.
    more: { label: 'Еще', href: '/case-tiles-three-columns' },
  },
  en: {
    top: 'normal',
    title: { bold: 'Our', underline: ['completed projects'] },
    more: { label: 'More', href: '/en/our-completed-projects/' },
  },
};

/** The block shows the 6 latest. */
export const homeProjects = (lang: Lang): ProjectsSectionContent => ({ ...PROJECTS[lang], projects: projectTiles(lang).slice(0, 6) });

const NEWS: Record<Lang, Omit<NewsSectionContent, 'news'>> = {
  // The Kyrgyz headline has no bold part (an empty <b> on the live site).
  ky: { top: 'normal', title: { bold: '', underline: ['Жаңылыктар'] }, more: { label: 'Кененирээк', href: '/ky/жаңылыктар' } },
  ru: { top: 'normal', title: { bold: 'Последние', underline: ['новости'] }, more: { label: 'Еще', href: '/blog' } },
  en: { top: 'normal', title: { bold: 'Latest', underline: ['news'] }, more: { label: 'More', href: '/en/blogs/' } },
};

export const homeNews = (lang: Lang): NewsSectionContent => ({ ...NEWS[lang], news: latestNews(lang) });

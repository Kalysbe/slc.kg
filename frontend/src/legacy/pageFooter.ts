import { siteFooter } from '@/content/footer';
import type { FooterContent, Lang } from '@/content/types';

/** English logos made for the footer; WordPress showed the Russian ones on the English pages. */
const EN_LOGOS: Record<string, { src: string; width: number; height: number; title: string }> = {
  '/wp-content/uploads/2025/10/foo-e1759832613573.png': { src: '/wp-content/uploads/2025/10/fooen-e1759832763637.png', width: 165, height: 66, title: 'State Leasing Company' },
  '/wp-content/uploads/2025/10/-ogos-04-e1759494073565.png': { src: '/wp-content/uploads/2025/10/-ogos-05-e1759832486571.png', width: 160, height: 64, title: 'State Leasing Company' },
};

/** The footer as the pages show it: its published content with the logo in the page's language. */
export function pageFooter(lang: Lang): FooterContent {
  const footer = siteFooter(lang);
  if (lang !== 'en') return footer;
  return {
    ...footer,
    sections: footer.sections.map((s) => ({
      ...s,
      rows: s.rows.map((r) => ({
        ...r,
        columns: r.columns.map((c) => ({ ...c, elements: c.elements.map((el) => (el.type === 'image' ? { ...el, ...EN_LOGOS[el.src] } : el)) })),
      })),
    })),
  };
}
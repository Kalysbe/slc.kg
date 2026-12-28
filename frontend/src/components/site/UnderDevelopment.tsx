import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import type { BbPageFull } from '@/content/pages/load';
import { siteHeader } from '@/content/header';
import type { Lang } from '@/content/types';

/** Bold Builder elements that only lay out others. */
const LAYOUT = new Set(['bt_bb_section', 'bt_bb_row', 'bt_bb_row_inner', 'bt_bb_column', 'bt_bb_column_inner', 'bt_bb_separator']);
const noText = (s: string) => !s.replace(/&nbsp;|\u00a0/g, ' ').trim();
const nothingIn = (nodes: BbNode[]): boolean =>
  nodes.every((n) => (typeof n === 'string' ? noText(n) : LAYOUT.has(n.tag) && nothingIn(n.children ?? [])));

/** The sustainable development pages, and the empty pages WordPress had under the same name. */
const PAGES = new Set([6847, 7032, 7036, 7025, 7057, 7055]);

/** One of these pages, with nothing under its headline yet. */
export const isUnderDevelopment = (page: Pick<BbPageFull, 'wpId' | 'content' | 'text'>) =>
  PAGES.has(page.wpId) && noText(page.text ?? '') && nothingIn(page.content);

const TEXT: Record<Lang, { title: string; text: string; home: string; contacts: string; contactsHref: string }> = {
  ky: {
    title: 'Барак иштелип жатат',
    text: 'Бул барак үчүн материалдарды даярдап жатабыз. Даяр болгондо алар ушул жерге жарыяланат.',
    home: 'Башкы бет',
    contacts: 'Байланыш',
    contactsHref: '/байланыш/',
  },
  ru: {
    title: 'Страница в разработке',
    text: 'Мы готовим материалы для этой страницы. Как только они будут готовы, мы опубликуем их здесь.',
    home: 'На главную',
    contacts: 'Контакты',
    contactsHref: '/ru/contact/',
  },
  en: {
    title: 'This page is under development',
    text: 'We are preparing the materials for this page. They will be published here as soon as they are ready.',
    home: 'Home page',
    contacts: 'Contacts',
    contactsHref: '/en/contacts/',
  },
};

const CSS = `
.slc-soon{box-sizing:border-box;max-width:760px;margin:0 auto;padding:90px 30px 100px;text-align:center}
.slc-soon__icon{display:flex;align-items:center;justify-content:center;width:112px;height:112px;margin:0 auto 30px;border-radius:50%;background:#022068;color:#ca9e67}
.slc-soon__icon svg{width:56px;height:56px}
.slc-soon h2{margin:0;color:#022068;font-size:36px;font-weight:800;line-height:1.2}
.slc-soon h2:after{content:"";display:block;width:64px;height:3px;margin:22px auto;background:#ca9e67}
.slc-soon p{margin:0 auto;max-width:560px;font-size:18px;line-height:1.6}
.slc-soon__links{display:flex;flex-wrap:wrap;justify-content:center;gap:14px;margin-top:34px}
.slc-soon__links a{padding:13px 30px;border:2px solid #022068;border-radius:30px;background:#022068;color:#fff;font-size:16px;font-weight:700;line-height:1.25;text-decoration:none;transition:background .2s,color .2s,border-color .2s}
.slc-soon__links a+a{border-color:#ca9e67;background:#ca9e67;color:#022068}
.slc-soon__links a:hover{border-color:#022068;background:#fff;color:#022068}
.slc-soon__links a:focus-visible{outline:3px solid #ca9e67;outline-offset:2px}
@media(max-width:600px){.slc-soon{padding:60px 20px 70px}.slc-soon h2{font-size:27px}.slc-soon p{font-size:16px}}
`;

/** What a page without content shows; gone as soon as something is published on the page. */
export function UnderDevelopment({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  return (
    <section className="slc-soon">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="slc-soon__icon">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21v-9M12 14c0-4-2.5-6.5-7.5-6.5C4.500 11.500 7 14 12 14zM12 11c0-4 2.500-7 7.500-7.500C20 8 17 11 12 11zM7 21h10" />
        </svg>
      </div>
      <h2>{t.title}</h2>
      <p>{t.text}</p>
      <div className="slc-soon__links">
        <a href={siteHeader(lang).homeHref}>{t.home}</a>
        <a href={t.contactsHref}>{t.contacts}</a>
      </div>
    </section>
  );
}
// What search engines get instead of what the WordPress export says. Applied on the way to the browser: the
// exported content itself stays as it was (tests compare it with WordPress).
import type { BbPage } from '@/content/pages';
import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import { socialLinks } from '@/content/header';
import { pathKey } from '@/content/store';
import type { FooterContent, HeaderContent, Lang, Menu, MenuItem } from '@/content/types';

const SITE = 'https://slc.kg';
/** The contractor's test address the logo of the structured data was left on. */
const TEST_HOST = 'https://glk.quantex.kg';
const ORGANIZATION = `${SITE}/#organization`;

/** WordPress ended every title with the Russian name, whatever the language. */
const EXPORTED_NAME = 'ОАО ГЛК';
export const SHORT_NAME: Record<Lang, string> = { ky: 'МЛК ААК', ru: 'ОАО ГЛК', en: 'State Leasing Company' };
const FULL_NAME: Record<Lang, string> = {
  ky: '«Мамлекеттик лизинг компаниясы» ААК',
  ru: 'ОАО «Государственная лизинговая компания»',
  en: 'State Leasing Company OJSC',
};

/** The home pages were called "Главная", "Home" and "Башчы" (a chief). */
const HOME_TITLE: Record<string, string> = {
  '/': 'Мамлекеттик лизинг компаниясы — Кыргызстандагы лизинг',
  '/ru/home/': 'Государственная лизинговая компания — лизинг в Кыргызстане',
  '/en/home-english/': 'State Leasing Company — Leasing in Kyrgyzstan',
};

/** Path of an address of this site, comparable whatever its encoding. */
export const pathOf = (url: string) => pathKey(url.replace(/^https?:\/\/[^/]+/, '') || '/');
export const langOf = (url: string): Lang => (/^\/(ru|en)\//.exec(pathOf(url))?.[1] ?? 'ky') as Lang;

const EXPORTED_END = ` - ${EXPORTED_NAME}`;

/** A title written by hand in the admin panel does not end with the exported name and stays as it is. */
export function seoTitle(title: string, url: string): string {
  if (!title.endsWith(EXPORTED_END)) return title;
  const own = title.slice(0, -EXPORTED_END.length).replace(/^Архивы /, '').replace(/\.$/, '');
  return HOME_TITLE[pathOf(url)] ?? `${own} - ${SHORT_NAME[langOf(url)]}`;
}

/** For pages that are a list, a form or a calculator, so without a text to take a description from. */
const DESCRIPTIONS: Record<string, string> = {
  '/жаңылыктар/': 'Мамлекеттик лизинг компаниясынын жаңылыктары: техниканы тапшыруу, жаңы долбоорлор, кызматташтык жана лизинг шарттары.',
  '/ru/blog/': 'Новости Государственной лизинговой компании: передача техники, новые проекты, сотрудничество и условия лизинга в Кыргызстане.',
  '/en/blogs/': 'News of the State Leasing Company: equipment handed over, new projects, cooperation and leasing terms in Kyrgyzstan.',
  '/тапшыруу/': 'Мамлекеттик лизинг компаниясына лизинг боюнча онлайн арыз калтырыңыз: уюмдун аталышын, жетекчинин аты-жөнүн жана телефонду жазыңыз.',
  '/ru/submit-a-request/': 'Оставьте онлайн-заявку на лизинг в Государственной лизинговой компании: укажите организацию, ФИО руководителя и телефон.',
  '/en/apply-now/': 'Apply online for leasing from the State Leasing Company: enter your organisation, the name of its head and a phone number.',
  '/лизинг-калькулятору/': 'Лизинг калькулятору: лизинг төлөмдөрүн жана төлөө графигин онлайн алдын ала эсептеңиз.',
  '/ru/cost-calculator/': 'Лизинговый калькулятор: предварительно рассчитайте онлайн лизинговые платежи и график их погашения.',
  '/en/leasing-calculator/': 'Leasing calculator: get an online estimate of your leasing payments and the payment schedule.',
  '/биздин-ишке-ашырылган-долбоорлор/': 'Мамлекеттик лизинг компаниясы ишке ашырган долбоорлор: мамлекеттик органдар, муниципалитеттер жана бизнес үчүн техника.',
  '/ru/case-tiles-three-columns/': 'Реализованные проекты Государственной лизинговой компании: техника для государственных органов, муниципалитетов и бизнеса.',
  '/en/our-completed-projects/': 'Completed projects of the State Leasing Company: machinery for government agencies, municipalities and businesses.',
  '/өнөктөштөр/': 'Мамлекеттик лизинг компаниясынын өнөктөштөрү.',
  '/ru/partners/': 'Партнёры Государственной лизинговой компании Кыргызстана.',
  '/en/partners-2/': 'Partners of the State Leasing Company of Kyrgyzstan.',
  '/жеткирүүчүлөрдүн-реестри/': 'Мамлекеттик лизинг компаниясынын техника жана жабдууларды жеткирүүчүлөрүнүн реестри.',
  '/ru/clients/': 'Реестр поставщиков техники и оборудования Государственной лизинговой компании.',
  '/en/supplier-registry/': 'Register of machinery and equipment suppliers of the State Leasing Company.',
  '/каржылык-отчеттуулук/': 'Мамлекеттик лизинг компаниясынын каржылык отчеттуулугу: отчетторду көрүү жана жүктөп алуу.',
  '/ru/финансовая-отчетность/': 'Финансовая отчётность Государственной лизинговой компании: отчёты для просмотра и скачивания.',
  '/en/financial-statements/': 'Financial statements of the State Leasing Company to view and download.',
  '/нормативдик-укуктук-актылар/': 'Мамлекеттик лизинг компаниясынын ишин жөнгө салган нормативдик укуктук актылар.',
  '/ru/normative-legal-acts/': 'Нормативные правовые акты, регулирующие деятельность Государственной лизинговой компании.',
  '/en/regulatory-legal-acts/': 'Regulatory legal acts governing the work of the State Leasing Company.',
  '/сатып-алуу-планы/': 'Мамлекеттик лизинг компаниясынын сатып алуу планы.',
  '/ru/план-закупок/': 'План закупок Государственной лизинговой компании.',
  '/en/purchase-plan/': 'Purchase plan of the State Leasing Company.',
  '/аукцион-2/': 'Мамлекеттик лизинг компаниясынын аукциондору жөнүндө маалымат.',
  '/ru/аукцион/': 'Информация об аукционах Государственной лизинговой компании.',
  '/en/auction/': 'Information about auctions of the State Leasing Company.',
  '/en/green-leasing/': 'Green leasing from the State Leasing Company of Kyrgyzstan: environmentally friendly machinery and equipment on lease.',
  '/ru/карта-кыргызстан/': 'Карта проектов Государственной лизинговой компании по регионам Кыргызстана.',
};

export const seoDescription = (url: string): string | undefined => DESCRIPTIONS[pathOf(url)];

/** The Kyrgyz block of the footer, a page only for WordPress (its Russian and English versions are not served). */
const FOOTER_BLOCK = '/буюм/';
/** Categories and tags repeat the news pages under other addresses. */
export const isRepeat = (url: string) => /^\/(?:(?:ru|en)\/)?(?:category|tag)\//.test(pathOf(url)) || pathOf(url) === FOOTER_BLOCK;

type Node = Record<string, unknown>;

/** Structured data: one organisation for all pages, named in the page's language, as the author of its news. */
export function seoJsonLd(json: string, lang: Lang): string {
  let data: { '@graph'?: Node[] };
  try {
    data = JSON.parse(json.replaceAll(TEST_HOST, SITE).replace(/https:\/\/slc\.kg\/[^"#]*#organization/g, ORGANIZATION));
  } catch {
    return json;
  }
  if (!data['@graph']) return json;
  const graph = data['@graph'].filter((n) => n['@type'] !== 'Person');
  for (const n of graph) {
    if (n['@type'] === 'Organization') {
      Object.assign(n, { name: FULL_NAME[lang], alternateName: SHORT_NAME[lang], url: `${SITE}/`, sameAs: socialLinks().map((s) => s.href).filter((h) => /^https:\/\//.test(h)) });
      n.logo ??= { '@type': 'ImageObject', url: `${SITE}/wp-content/uploads/2025/08/ru-dark.png`, width: 1634, height: 418 };
    } else if (n['@type'] === 'WebSite') Object.assign(n, { name: FULL_NAME[lang], alternateName: SHORT_NAME[lang] });
    else if (n['@type'] === 'Article') n.author = { '@id': ORGANIZATION };
    else if (typeof n.name === 'string' && typeof n.url === 'string') n.name = seoTitle(n.name, n.url);
    if ('author' in n && n['@type'] !== 'Article') delete n.author;
  }
  // "<" escaped: the text goes into a <script> element, which "</script>" in a title would end.
  return JSON.stringify({ ...data, '@graph': graph }).replace(/</g, '\\u003c');
}

/** The page with its first headline as <h1>, for pages without the theme's headline section. The theme styles both alike. */
export function withMainHeading<P extends BbPage>(page: P): P {
  let done = false;
  const walk = (nodes: BbNode[]): BbNode[] =>
    nodes.map((n) => {
      if (done || typeof n === 'string') return n;
      if (n.tag === 'bt_bb_headline') {
        done = true;
        return { ...n, atts: { ...n.atts, html_tag: 'h1' } };
      }
      return n.children ? { ...n, children: walk(n.children) } : n;
    });
  return { ...page, content: walk(page.content) };
}

/** The Kyrgyz menu has addresses from when the language had a prefix; each was a redirect. */
const direct = (href: string) => (href === '/ky/главная-кыргызча/' ? '/' : href.replace(/^\/ky(?=\/)/, ''));
const directItems = (items: MenuItem[]): MenuItem[] =>
  items.map((i) => ({ ...i, href: i.href && direct(i.href), ...(i.children && { children: directItems(i.children) }) }));
const directMenu = (menu: Menu): Menu => ({ ...menu, items: directItems(menu.items) });
export const directFooter = (footer: FooterContent): FooterContent => (footer.menu ? { ...footer, menu: directMenu(footer.menu) } : footer);
export const directHeader = (header: HeaderContent): HeaderContent => ({ ...header, menu: directMenu(header.menu) });

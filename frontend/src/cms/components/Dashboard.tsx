// /admin: what a member of staff needs first — new applications, drafts, the latest edits and the site's visits.
import { Gutter } from '@payloadcms/ui';
import Link from 'next/link';
import type { AdminViewServerProps, PayloadRequest } from 'payload';
import { hasRole, ROLES } from '../access.ts';
import { num } from '../analytics/format.ts';
import { buildReport } from '../analytics/report.ts';
import { TIME_ZONE } from '../analytics/types.ts';
import { StatTiles } from './StatTiles.tsx';
import { VisitsChart } from './VisitsChart.tsx';

const CONTENT = ['news', 'projects', 'pages'] as const;
const KIND = { news: { ru: 'Новость', en: 'News' }, projects: { ru: 'Проект', en: 'Project' }, pages: { ru: 'Страница', en: 'Page' } };

type Row = { href: string; title: string; note: string; at: string };
type Doc = { id: number | string; title?: string | null; lang?: string | null; updatedAt: string };

async function contentRows(req: PayloadRequest, lang: 'ru' | 'en', draftsOnly: boolean): Promise<Row[]> {
  const found = await Promise.all(CONTENT.map(async (collection) => {
    const { docs } = await req.payload.find({
      collection, req, overrideAccess: false, user: req.user, draft: true, depth: 0, limit: 6, sort: '-updatedAt',
      select: { title: true, lang: true, updatedAt: true },
      ...(draftsOnly && { where: { _status: { equals: 'draft' } } }),
    });
    return (docs as unknown as Doc[]).map((d) => ({
      href: `/admin/collections/${collection}/${d.id}`,
      title: d.title || (lang === 'en' ? 'Untitled' : 'Без названия'),
      note: `${KIND[collection][lang]}${d.lang ? ` · ${d.lang.toUpperCase()}` : ''}`,
      at: d.updatedAt,
    }));
  }));
  return found.flat().sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6);
}

async function newApplications(req: PayloadRequest): Promise<{ total: number; rows: Row[] }> {
  const { docs, totalDocs } = await req.payload.find({
    collection: 'applications', req, overrideAccess: false, user: req.user, depth: 0, limit: 6, sort: '-submittedAt',
    where: { status: { equals: 'new' } }, select: { organization: true, lang: true, submittedAt: true },
  });
  const rows = docs.map((d) => ({ href: `/admin/collections/applications/${d.id}`, title: d.organization, note: d.lang.toUpperCase(), at: d.submittedAt }));
  return { total: totalDocs, rows };
}

function Rows({ title, count, rows, empty, lang }: { title: string; count?: number; rows: Row[]; empty: string; lang: 'ru' | 'en' }) {
  const time = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'ru-RU', { timeZone: TIME_ZONE, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <section className="glk-card">
      <h2>{title}{count ? <b className="glk-count">{num(count, lang)}</b> : null}</h2>
      {rows.length === 0 ? <p className="glk-empty">{empty}</p> : (
        <ul className="glk-rows">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} prefetch={false}><strong>{r.title}</strong><span>{r.note}</span></Link>
              <time dateTime={r.at}>{time.format(new Date(r.at))}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export async function Dashboard({ initPageResult }: AdminViewServerProps) {
  const { req } = initPageResult;
  const user = req.user as ({ name?: string | null } & Parameters<typeof hasRole>[0]) | null;
  const lang = req.i18n.language === 'en' ? 'en' : 'ru';
  const t = (ru: string, en: string) => (lang === 'en' ? en : ru);
  const writes = hasRole(user, 'admin', 'editor', 'author');
  const handles = hasRole(user, 'admin', 'operator');

  // A failing part leaves the others on the screen.
  const part = async <V,>(allowed: boolean, load: () => Promise<V>): Promise<V | null> => {
    if (!allowed) return null;
    try {
      return await load();
    } catch (error) {
      req.payload.logger.error({ err: error, msg: 'Dashboard' });
      return null;
    }
  };
  const [report, applications, drafts, recent] = await Promise.all([
    part(hasRole(user, ...ROLES), () => buildReport(req.payload, 30)),
    part(handles, () => newApplications(req)),
    part(writes, () => contentRows(req, lang, true)),
    part(writes, () => contentRows(req, lang, false)),
  ]);
  const failed = t('Не удалось загрузить. Обновите страницу.', 'Could not be loaded. Reload the page.');

  const actions = [
    ...(writes ? [
      { href: '/admin/collections/news/create', label: t('Добавить новость', 'Add news'), main: true },
      { href: '/admin/collections/projects/create', label: t('Добавить проект', 'Add a project') },
      { href: '/admin/collections/pages', label: t('Изменить страницу', 'Edit a page') },
      { href: '/admin/collections/media/create', label: t('Загрузить изображение', 'Upload an image') },
    ] : []),
    ...(handles ? [{ href: '/admin/collections/applications', label: t('Все заявки', 'All applications') }] : []),
  ];

  return (
    <Gutter className="glk-screen">
      <header className="glk-head">
        <div>
          <h1>{user?.name ? t(`Здравствуйте, ${user.name}!`, `Hello, ${user.name}!`) : t('Здравствуйте!', 'Hello!')}</h1>
          <p className="glk-note">{t('Что происходит на сайте', 'What is happening on the site')}</p>
        </div>
        <a className="glk-button" href="/ru/home/" target="_blank" rel="noreferrer">{t('Открыть сайт ↗', 'Open the site ↗')}</a>
      </header>
      {actions.length > 0 && (
        <nav className="glk-actions" aria-label={t('Быстрые действия', 'Quick actions')}>
          {actions.map((a) => <Link key={a.href} href={a.href} prefetch={false} className={`glk-button${a.main ? ' glk-button--main' : ''}`}>{a.label}</Link>)}
        </nav>
      )}
      {report && (
        <>
          <StatTiles report={report} en={lang === 'en'} />
          <section className="glk-card">
            <h2>{t('Посещаемость за 30 дней', 'Visits in the last 30 days')}<Link href="/admin/analytics" prefetch={false}>{t('Вся аналитика →', 'All analytics →')}</Link></h2>
            <VisitsChart series={report.series} en={lang === 'en'} table={false} />
          </section>
        </>
      )}
      <div className="glk-columns">
        {handles && <Rows title={t('Новые заявки', 'New applications')} count={applications?.total} rows={applications?.rows ?? []} lang={lang} empty={applications ? t('Новых заявок нет', 'No new applications') : failed} />}
        {writes && <Rows title={t('Черновики', 'Drafts')} rows={drafts ?? []} lang={lang} empty={drafts ? t('Неопубликованных черновиков нет', 'No unpublished drafts') : failed} />}
        {writes && <Rows title={t('Последние изменения', 'Latest changes')} rows={recent ?? []} lang={lang} empty={recent ? t('Изменений пока нет', 'No changes yet') : failed} />}
      </div>
    </Gutter>
  );
}

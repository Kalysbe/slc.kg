// /admin/analytics: visits of the site for a chosen period (src/cms/analytics).
import { DefaultTemplate } from '@payloadcms/next/templates';
import { Gutter, SetStepNav } from '@payloadcms/ui';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { AdminViewServerProps } from 'payload';
import { hasRole, ROLES } from '../access.ts';
import { dayLabel, num } from '../analytics/format.ts';
import { buildReport } from '../analytics/report.ts';
import { PERIODS, type AnalyticsReport, type Period, type ReportRow } from '../analytics/types.ts';
import { StatTiles } from './StatTiles.tsx';
import { VisitsChart } from './VisitsChart.tsx';

type T = (ru: string, en: string) => string;

const EN_LABELS: Record<string, string> = { '': 'Direct visit', ky: 'Kyrgyz', ru: 'Russian', en: 'English', phone: 'Phone', tablet: 'Tablet', desktop: 'Computer' };

type ListProps = { title: string; note?: string; rows: ReportRow[]; t: T; link?: boolean; visitors?: boolean; translate?: boolean; count?: string };

function List({ title, note, rows, t, link, visitors = true, translate, count }: ListProps) {
  const en = t('ru', 'en') === 'en';
  const lang = en ? 'en' : 'ru';
  const max = Math.max(...rows.map((r) => r.views), 1);
  return (
    <section className="glk-card">
      <h2>{title}</h2>
      {note && <p className="glk-note">{note}</p>}
      {rows.length === 0 ? <p className="glk-empty">{t('За этот период данных нет', 'Nothing in this period')}</p> : (
        <table className="glk-table glk-table--bars">
          <thead><tr><th><span className="sr-only">{title}</span></th>{visitors && <th>{t('Посетители', 'Visitors')}</th>}<th>{count ?? t('Просмотры', 'Views')}</th></tr></thead>
          <tbody>
            {rows.map((r) => {
              const label = (en && translate && EN_LABELS[r.key]) || r.label;
              return (
                <tr key={r.key}>
                  <td>
                    {link ? <a href={encodeURI(r.key)} target="_blank" rel="noreferrer" title={r.key}>{label}</a> : <span title={r.key}>{label}</span>}
                    <i className="glk-bar" style={{ width: `${(r.views / max) * 100}%` }} />
                  </td>
                  {visitors && <td>{num(r.visitors, lang)}</td>}
                  <td>{num(r.views, lang)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Report({ report, t }: { report: AnalyticsReport; t: T }) {
  const en = t('ru', 'en') === 'en';
  return (
    <>
      {!report.since && (
        <p className="glk-card glk-banner">
          {t('Посещений пока нет: счётчик начинает с нуля, данные старого сайта в него не попадают. Ваши заходы не считаются, пока вы вошли в админку.',
            'No visits yet: counting starts from zero and does not include the old site. Your own visits are not counted while you are signed in.')}
        </p>
      )}
      <StatTiles report={report} en={en} />
      <section className="glk-card">
        <h2>{t('Посещаемость по дням', 'Visits by day')}</h2>
        <VisitsChart series={report.series} en={en} />
      </section>
      <div className="glk-columns">
        <List title={t('Популярные страницы', 'Popular pages')} rows={report.pages} t={t} link />
        <List title={t('Откуда приходят', 'Where visitors come from')} rows={report.sources} t={t} translate count={t('Заходы', 'Visits')} />
        <List title={t('Язык сайта', 'Site language')} rows={report.languages} t={t} translate />
        <List title={t('Устройства', 'Devices')} rows={report.devices} t={t} translate />
        <List title={t('Документы', 'Documents')} rows={report.files} t={t} link visitors={false} count={t('Открытия', 'Opened')} />
        <List title={t('Ненайденные страницы', 'Pages not found')} note={t('Адреса, которых нет на сайте: возможно, где-то осталась старая ссылка.', 'Addresses the site does not have: an old link may be left somewhere.')} rows={report.missing} t={t} visitors={false} count={t('Заходы', 'Visits')} />
      </div>
      <p className="glk-note">
        {t('Посетитель считается заново каждый день, поэтому за период показана сумма по дням. Сайт считает сам: без cookie, без сторонних сервисов и без хранения IP-адресов.',
          'A visitor is counted anew every day, so a period shows the sum of its days. The site counts by itself: no cookies, no outside services, no stored IP addresses.')}
        {report.since && ` ${t('Счёт идёт с', 'Counting since')} ${dayLabel(report.since, en ? 'en' : 'ru', true)}.`}
      </p>
    </>
  );
}

export async function AnalyticsView({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult;
  // Payload leaves the check of custom screens to them.
  if (!req.user) redirect('/admin/login?redirect=%2Fadmin%2Fanalytics');
  const en = req.i18n.language === 'en';
  const t: T = (ru, english) => (en ? english : ru);
  const days = Number(searchParams?.days);
  const period: Period = PERIODS.find((p) => p === days) ?? 30;
  const allowed = hasRole(req.user as never, ...ROLES);
  let report: AnalyticsReport | null = null;
  if (allowed) {
    try {
      report = await buildReport(req.payload, period);
    } catch (error) {
      req.payload.logger.error({ err: error, msg: 'Site analytics failed' });
    }
  }
  return (
    <DefaultTemplate
      i18n={req.i18n} locale={locale} params={params} payload={req.payload} permissions={permissions} req={req}
      searchParams={searchParams} user={req.user ?? undefined} visibleEntities={visibleEntities}
    >
      <SetStepNav nav={[{ label: t('Аналитика сайта', 'Site analytics') }]} />
      <Gutter className="glk-screen">
        <header className="glk-head">
          <h1>{t('Аналитика сайта', 'Site analytics')}</h1>
          <nav className="glk-periods" aria-label={t('Период', 'Period')}>
            {PERIODS.map((p) => (
              <Link key={p} href={`/admin/analytics?days=${p}`} prefetch={false} aria-current={p === period ? 'true' : undefined}>
                {p === 365 ? t('Год', 'Year') : t(`${p} дней`, `${p} days`)}
              </Link>
            ))}
          </nav>
        </header>
        {report ? <Report report={report} t={t} /> : (
          <p className="glk-card glk-banner">
            {allowed ? t('Не удалось получить статистику. Обновите страницу; если не поможет, сообщите разработчику.', 'The statistics could not be loaded. Reload the page; if that does not help, tell the developer.')
              : t('У вас нет доступа к этому разделу.', 'You do not have access to this section.')}
          </p>
        )}
      </Gutter>
    </DefaultTemplate>
  );
}

import type { AnalyticsReport, Totals } from '../analytics/types.ts';
import { change, num } from '../analytics/format.ts';

const LABELS: Record<keyof Totals, { ru: string; en: string }> = {
  visitors: { ru: 'Посетители', en: 'Visitors' },
  views: { ru: 'Просмотры страниц', en: 'Page views' },
  files: { ru: 'Открытые документы', en: 'Documents opened' },
  applications: { ru: 'Заявки', en: 'Applications' },
};

/** The period's four numbers with their change against the same number of days before. */
export function StatTiles({ report, en }: { report: AnalyticsReport; en: boolean }) {
  const lang = en ? 'en' : 'ru';
  return (
    <div className="glk-tiles">
      {(['visitors', 'views', 'files', 'applications'] as const).map((key) => {
        const diff = change(report.totals[key], report.previous?.[key], lang);
        return (
          <div className="glk-card glk-tile" key={key}>
            <span className="glk-tile__label">{LABELS[key][lang]}</span>
            <span className="glk-tile__value">{num(report.totals[key], lang)}</span>
            <span className={`glk-tile__change glk-tile__change--${diff?.trend ?? 'none'}`}>
              {diff
                ? <>{diff.trend === 'up' ? '▲ ' : diff.trend === 'down' ? '▼ ' : ''}{diff.text}<small> {en ? `vs previous ${report.period} days` : `к прошлым ${report.period} дням`}</small></>
                : <small>{en ? 'nothing to compare with yet' : 'сравнивать пока не с чем'}</small>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

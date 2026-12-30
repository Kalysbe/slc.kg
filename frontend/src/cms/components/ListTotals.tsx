// Under the title of a list: the section's description and its totals. Payload shows the same slot in forms: there, only the description.
import type { ListViewServerProps, StaticDescription } from 'payload';
import { num } from '../analytics/format.ts';
import { filterGroups, hasFilters, type FilterGroup } from '../listFilters.ts';
import { sectionTotals, type Total } from '../sectionTotals.ts';
import { FilterLink } from './FilterLink.tsx';

type Props = Partial<Pick<ListViewServerProps, 'data' | 'i18n' | 'payload' | 'searchParams' | 'user'>> & { collectionSlug: string; description?: StaticDescription };

export async function ListTotals({ collectionSlug, description, data, i18n, payload, searchParams, user }: Props) {
  const lang = i18n?.language === 'en' ? 'en' : 'ru';
  const text = typeof description === 'object' ? (description[lang] ?? description.ru) : description;
  let totals: Total[] = [];
  let groups: FilterGroup[] = [];
  if (data && payload && user) {
    try {
      if (hasFilters(collectionSlug)) groups = await filterGroups(payload, user, collectionSlug, lang, searchParams ?? {});
      else totals = await sectionTotals(payload, user, collectionSlug, lang);
    } catch (error) {
      payload.logger.error({ err: error, msg: 'List totals' }); // the list itself still works
    }
  }
  return (
    <>
      {text && <div className="custom-view-description">{text}</div>}
      {groups.length > 0 && (
        <div className="glk-filters">
          {groups.map((g) => (
            <nav key={g.label} className="glk-filter" aria-label={g.label}>
              <span aria-hidden="true">{g.label}</span>
              {g.tabs.map((t) => (
                <FilterLink key={t.label} href={t.href} active={t.active}>
                  {t.label}{t.count !== undefined && <b>{num(t.count, lang)}</b>}
                </FilterLink>
              ))}
            </nav>
          ))}
        </div>
      )}
      {totals.length > 0 && (
        <ul className="glk-totals" aria-label={lang === 'en' ? 'Totals' : 'Итоги'}>
          {totals.map((t) => (
            <li key={t.label}>
              {t.href
                ? <FilterLink href={t.href}><b>{t.value}</b><span>{t.label}</span></FilterLink>
                : <div><b>{t.value}</b><span>{t.label}</span></div>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

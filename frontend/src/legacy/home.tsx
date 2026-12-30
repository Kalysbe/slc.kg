import type { ReactNode } from 'react';
import type { Lang } from '@/content/types';
import { homeNews, homeProjects } from '@/content/home';
import { homePage, sectionsOf } from '@/content/pages';
import { ProjectsSection } from '@/components/site/ProjectsSection';
import { NewsSection } from '@/components/site/NewsSection';
import { BbSection } from '@/components/bb/engine/BbSection';
import type { PageReplacements } from './legacyRoute';
import { withMainHeading } from './seo';

/**
 * One home section. A component, not a ready element: the routes below are set up once per server start,
 * and the content must be read on each render to show what the admin panel published since.
 */
function HomeSection({ lang, index }: { lang: Lang; index: number }) {
  // Sections built from live data (WordPress filled them with queries / AJAX).
  if (index === 5) return <ProjectsSection content={homeProjects(lang)} />;
  if (index === 6) return <NewsSection content={homeNews(lang)} />;
  return <BbSection page={withMainHeading(homePage(lang))} lang={lang} index={index} />;
}

/**
 * The home pages no longer use imported markup for their content: every section is rendered from the
 * page's Bold Builder content (src/content/pages) by the engine, except the two built from live data.
 */
export function homeReplacements(lang: Lang): PageReplacements {
  const replace: Record<string, ReactNode> = {};
  sectionsOf(homePage(lang)).forEach((_, i) => {
    replace[`Section${String(i + 1).padStart(2, '0')}`] = <HomeSection lang={lang} index={i} />;
  });
  return {
    replace,
    // Would delete the server-rendered tiles and refetch them by AJAX (see PortfolioTiles).
    dropScripts: ['bt_bb_portfolio_tiles-js'],
  };
}

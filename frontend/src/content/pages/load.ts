// Server-only (reads the exported JSON from disk).
import type { BbNode } from '@/components/bb/engine/shortcodes.mjs';
import type { LangLink } from '@/components/site/BodyTail';
import type { legacyMetadata } from '@/legacy/metadata';
import { readContent } from '@/content/store';
import { servedPages, type PageEntry } from './served';

/** An exported page with what WordPress put around its content. */
export type BbPageFull = {
  wpId: number;
  url: string;
  content: BbNode[];
  /** Pages not made with Bold Builder: their text (HTML, WordPress adds the paragraphs); content is empty. */
  text?: string;
  head: {
    /** Theme markup before the content holder (page headline), see PageContent. */
    contentPrefix: string | null;
    meta: Parameters<typeof legacyMetadata>[0];
    jsonLd: string[];
    htmlAttrs: Record<string, string>;
    bodyClass: string;
    pageWrapAttrs: Record<string, string>;
    langLinks: LangLink[];
  };
};

export function servedPage(id: number): { entry: PageEntry; page: BbPageFull } | null {
  const entry = servedPages().find((e) => e.wpId === id);
  if (!entry) return null;
  return { entry, page: readContent<BbPageFull>(`pages/${entry.lang}/${entry.name}.json`) };
}

import type { Metadata } from 'next';
import { feedLinks } from '@/lib/feeds';
import { defaultImage, shortDescription } from './metaFallback';

type LegacyMeta = {
  title: string;
  description: string;
  robots: string;
  canonical: string;
  alternates: Record<string, string>;
  openGraph: Record<string, string>;
  twitter: Record<string, string>;
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://slc.kg';

/**
 * Maps the Yoast SEO tags captured from WordPress to the Next.js Metadata API. A description written by hand is kept;
 * without one it is the start of the text (allback: of a page, whose text Yoast did not use).
 */
export function legacyMetadata(meta: LegacyMeta, fallback?: string): Metadata {
  // Two Russian pages still have the theme's English sample text here: it is not a description.
  const sample = !/^(?:https?:\/\/[^/]+)?\/en\//.test(meta.canonical) && !/[а-яё]/i.test(meta.openGraph.description ?? '');
  const og: Record<string, string | undefined> = sample ? { ...meta.openGraph, description: undefined } : meta.openGraph;
  const description = meta.description || shortDescription(og.description) || fallback;
  const rss = meta.canonical ? feedLinks(meta.canonical) : [];
  // Polylang uses "kir" for Kyrgyz; the standard language tag is "ky".
  const languages = Object.fromEntries(
    Object.entries(meta.alternates).map(([lang, href]) => [lang === 'kir' ? 'ky' : lang, href]),
  );
  return {
    metadataBase: new URL(SITE_URL),
    title: meta.title,
    description,
    robots: meta.robots || undefined,
    alternates: {
      canonical: meta.canonical || undefined,
      languages,
      // RSS links WordPress puts in <head> (site, comments, and post/category/tag feed).
      types: rss.length ? { 'application/rss+xml': rss.map(({ title, href }) => ({ title, url: href })) } : undefined,
    },
    openGraph: {
      locale: og.locale,
      type: (og.type as 'website') ?? 'website',
      title: og.title,
      description: og.description || description,
      url: og.url,
      siteName: og.site_name,
      images: og.image ? [{ url: og.image, width: Number(og['image:width']) || undefined, height: Number(og['image:height']) || undefined }] : [defaultImage(meta.canonical)],
    },
    twitter: meta.twitter.card ? { card: meta.twitter.card as 'summary_large_image' } : undefined,
  };
}

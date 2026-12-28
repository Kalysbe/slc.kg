'use client';

import { useEffect } from 'react';

const DOCUMENT = /^\/wp-content\/uploads\/.*\.(pdf|docx?|xlsx?)$/i;

/** Address to report: without the query, so that what visitors search for is not stored. */
function page(): string {
  const { pathname, search } = window.location;
  if (!new URLSearchParams(search).has('s')) return pathname;
  return `${/^\/(ru|en)\//.exec(pathname)?.[0] ?? '/'}search/`;
}

function send(file?: string) {
  try {
    const body = JSON.stringify({ path: page(), referrer: document.referrer.split(/[?#]/)[0], file });
    if (!navigator.sendBeacon?.('/api/visit/', body)) void fetch('/api/visit/', { method: 'POST', body, keepalive: true }).catch(() => {});
  } catch {} // statistics never disturb the page
}

export function startTracking() {
  const w = window as unknown as { __visitTracked?: boolean };
  if (w.__visitTracked || window.location.pathname.startsWith('/bb-preview/')) return; // StrictMode runs effects twice; previews are not visits
  w.__visitTracked = true;
  if ((document as { prerendering?: boolean }).prerendering) document.addEventListener('prerenderingchange', () => send(), { once: true });
  else send();
  // "Back" to a page the browser kept in memory.
  window.addEventListener('pageshow', (e) => { if (e.persisted) send(); });
  const onClick = (e: MouseEvent) => {
    const link = e.button < 2 && e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null;
    if (link && link.origin === window.location.origin && DOCUMENT.test(link.pathname)) send(link.pathname);
  };
  document.addEventListener('click', onClick, true);
  document.addEventListener('auxclick', onClick, true);
}

/** Tells the site's own statistics (/admin/analytics) about the visit; shows nothing. */
export default function VisitTracker() {
  useEffect(startTracking, []);
  return null;
}

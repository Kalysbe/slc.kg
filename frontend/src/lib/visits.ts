// Counts visits of the site without cookies, outside services or stored addresses (src/cms/analytics).
import { createHmac } from 'node:crypto';
import type { Payload } from 'payload';
import { sql } from '@payloadcms/db-postgres';
import { bishkekDay } from '@/cms/analytics/days';
import { pathKey } from '@/content/store';
import { cmsMediaFile, mediaFile, uploadsDir } from '@/lib/media';
import { servedPath } from '@/lib/sitemap';

const MAX_BODY = 4096;
const MAX_PATH = 300;
const KEEP_DAYS = 800;
const UPLOADS = '/wp-content/uploads/';
const SEARCH = /^\/(?:ru\/|en\/)?search\/$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|uptime|pingdom|facebookexternalhit|whatsapp|curl|wget|python|java\/|go-http|axios|node|phantom|playwright/i;

export type Beacon = { path: string; referrer: string; file?: string };
export type Visit = {
  at: string; day: string; kind: 'view' | 'file' | 'missing'; path: string; lang: 'ky' | 'ru' | 'en';
  source: string | null; device: 'phone' | 'tablet' | 'desktop'; visitor: string;
};

/** What the page sent, or null when it is not a message of VisitTracker. */
export function parseBeacon(body: string): Beacon | null {
  let data: unknown;
  try { data = JSON.parse(body); } catch { return null; }
  if (typeof data !== 'object' || data === null) return null;
  const { path, referrer = '', file } = data as Record<string, unknown>;
  const isPath = (v: unknown): v is string => typeof v === 'string' && v.startsWith('/') && !/[?#\0]/.test(v);
  if (!isPath(path) || typeof referrer !== 'string' || (file !== undefined && !isPath(file))) return null;
  return { path, referrer, ...(file !== undefined && { file }) };
}

export function deviceOf(agent: string): Visit['device'] {
  if (/ipad|tablet|kindle|silk/i.test(agent) || (/android/i.test(agent) && !/mobile/i.test(agent))) return 'tablet';
  return /mobi|iphone|ipod|android/i.test(agent) ? 'phone' : 'desktop';
}

/** Host of another site, '' for a direct visit, null when the visitor was on this site already. */
export function sourceOf(referrer: string, ownHost: string): string | null {
  const bare = (host: string) => host.toLowerCase().replace(/^www\./, '');
  let url: URL;
  try { url = new URL(referrer); } catch { return ''; }
  if (!/^https?:$/.test(url.protocol)) return '';
  return bare(url.host) === bare(ownHost) ? null : bare(url.hostname).slice(0, 200);
}

function documentPath(file: string): string | null {
  let path: string;
  try { path = decodeURIComponent(file); } catch { return null; }
  if (!path.startsWith(UPLOADS) || !/\.(pdf|docx?|xlsx?)$/i.test(path)) return null;
  const segments = path.slice(UPLOADS.length).split('/');
  return (segments[0] === 'cms' ? cmsMediaFile(segments.slice(1)) : mediaFile(uploadsDir(), segments)) ? path : null;
}

/** The row to store, or null for what is not counted: robots, staff, unknown documents. */
export function visitOf(beacon: Beacon, headers: Headers, now: Date): Visit | null {
  const agent = headers.get('user-agent') ?? '';
  if (!agent || BOT.test(agent)) return null;
  if (/(?:^|;\s*)payload-token=/.test(headers.get('cookie') ?? '')) return null;
  // PostgreSQL refuses a zero character.
  const page = pathKey(beacon.path).replaceAll('\0', '');
  const file = beacon.file === undefined ? undefined : documentPath(beacon.file);
  if (file === null) return null;
  const day = bishkekDay(now);
  // As in src/lib/applications.ts: the last address is the one our own proxy added.
  const address = headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || headers.get('x-real-ip') || 'unknown';
  return {
    at: now.toISOString(), day,
    kind: file ? 'file' : SEARCH.test(page) || servedPath(page) ? 'view' : 'missing',
    path: (file ?? page).slice(0, MAX_PATH),
    lang: page.startsWith('/ru/') ? 'ru' : page.startsWith('/en/') ? 'en' : 'ky',
    source: sourceOf(beacon.referrer, headers.get('host') ?? ''),
    device: deviceOf(agent),
    visitor: createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`${day}\n${address}\n${agent}`).digest('hex').slice(0, 16),
  };
}

const recent = new Map<string, { count: number; until: number }>();
/** At most 120 records per visitor in 10 minutes. */
export function withinLimit(visitor: string, now: number): boolean {
  if (recent.size > 5000) for (const [key, value] of recent) if (value.until <= now) recent.delete(key);
  if (recent.size > 20000) recent.clear();
  let entry = recent.get(visitor);
  if (!entry || entry.until <= now) recent.set(visitor, (entry = { count: 0, until: now + 10 * 60 * 1000 }));
  return ++entry.count <= 120;
}

let cleaned = '';
async function forgetOld(payload: Payload, now: Date, day: string) {
  if (cleaned === day) return;
  cleaned = day;
  const oldest = bishkekDay(new Date(now.getTime() - KEEP_DAYS * 24 * 60 * 60 * 1000));
  await payload.db.drizzle.execute(sql`DELETE FROM "visits" WHERE "day" < ${oldest}`);
}

export async function saveVisit(payload: Payload, visit: Visit, now: Date) {
  await payload.create({ collection: 'visits', data: visit, overrideAccess: true, depth: 0 });
  await forgetOld(payload, now, visit.day);
}

/** The body as text, or null when it is larger than a message of VisitTracker can be. */
export async function boundedText(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks).toString('utf8');
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
}

export function sameOrigin(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  try { return new URL(headers.get('origin') ?? '').host === headers.get('host'); } catch { return false; }
}

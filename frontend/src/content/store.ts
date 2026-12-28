// Server-only: where the site's content files are read from.
//
// The exported content ships with the site in src/content. What the admin panel publishes goes to
// CMS_CONTENT_DIR (default ./cms-content; empty = switched off) as releases:
//
//   current.json            {"release": "<name>"}, replaced last, so readers never see half a release
//   releases/<name>/…       the files that replace those of src/content (same relative paths)
//
// A file missing from the release is read from src/content. (No "@/" imports: CMS scripts load this too.)
import fs from 'node:fs';
import path from 'node:path';

const BUNDLED = path.join(process.cwd(), 'src', 'content');

export const cmsContentDir = (): string | null => {
  const dir = process.env.CMS_CONTENT_DIR ?? 'cms-content';
  return dir ? path.resolve(/* turbopackIgnore: true */ process.cwd(), dir) : null;
};

let current = { stamp: '', dir: null as string | null };
let cache = new Map<string, unknown>();
let version = 0;

/** Notices a new release (one stat call) and forgets what was read from the previous one. */
function refresh(): void {
  const root = cmsContentDir();
  const file = root && path.join(root, 'current.json');
  let stamp = '';
  try {
    if (file) {
      const st = fs.statSync(/* turbopackIgnore: true */ file);
      stamp = `${file}:${st.mtimeMs}:${st.size}`;
    }
  } catch {} // nothing published yet
  if (stamp === current.stamp) return;
  const dir = stamp ? path.join(root!, 'releases', path.basename(JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file!, 'utf8')).release)) : null;
  current = { stamp, dir };
  cache = new Map();
  version++;
}

/** A JSON content file, by its path below src/content ("posts/manifest.json"). */
export function readContent<T>(rel: string): T {
  refresh();
  if (!cache.has(rel)) {
    const published = current.dir && path.join(/* turbopackIgnore: true */ current.dir, rel);
    const file = published && fs.existsSync(/* turbopackIgnore: true */ published) ? published : path.join(BUNDLED, rel);
    cache.set(rel, JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return cache.get(rel) as T;
}

/** The file as it ships with the site, whatever has been published. */
export const readBundled = <T>(rel: string): T => JSON.parse(fs.readFileSync(path.join(BUNDLED, rel), 'utf8'));

/** A value computed from content files, computed again after each publication. */
export function derived<T>(make: () => T): () => T {
  let at = -1;
  let value: T;
  return () => {
    refresh();
    if (at !== version) {
      value = make();
      at = version;
    }
    return value;
  };
}

/** Path with percent-encoding, case and trailing slash normalised. */
export function pathKey(p: string): string {
  const s = p.endsWith('/') ? p : `${p}/`;
  try {
    return decodeURIComponent(s).toLowerCase();
  } catch {
    return s.toLowerCase();
  }
}

/** Lookup by address over a list of entries. */
export function pathIndex<E extends { url: string }, V>(entries: () => E[], value: (e: E) => V): (pathname: string) => V | undefined {
  const index = derived(() => new Map(entries().map((e) => [pathKey(e.url), value(e)])));
  return (pathname) => index().get(pathKey(pathname));
}

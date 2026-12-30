// Server-only: completed projects ("portfolio" posts) exported by
// `node scripts/legacy/export-posts.mjs portfolio` (src/content/cases/<lang>/<id>.json).
import { postStore } from '@/content/posts/load';

export const cases = postStore('cases');

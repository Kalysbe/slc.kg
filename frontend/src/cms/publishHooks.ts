// Collection hooks that put saved changes on the site (src/cms/publish.ts).
import { APIError, type CollectionAfterChangeHook, type CollectionAfterDeleteHook, type GlobalAfterChangeHook, type PayloadRequest } from 'payload';
import { cmsContentDir } from '../content/store.ts';
import { publishSite, readSite, siteFiles } from './publish.ts';

/** Only inside the running site: import scripts save many documents and publish once at the end. */
const inSite = () => process.env.NEXT_RUNTIME === 'nodejs' && cmsContentDir() !== null;

async function publish(req: PayloadRequest): Promise<void> {
  if (!inSite()) return;
  // Built once inside the save, so that content the site cannot show is refused with a message…
  try {
    siteFiles(await readSite(req.payload, req));
  } catch (e) {
    throw new APIError(`Не опубликовано: ${(e as Error).message}`, 400, undefined, true);
  }
  // …and written after the response, when the save is committed.
  if (req.context.publishing) return;
  req.context.publishing = true;
  const [{ after }, { revalidatePath }] = await Promise.all([import('next/server'), import('next/cache')]);
  after(async () => {
    try {
      await publishSite(req.payload);
      // Every page: menus, lists, sidebars and home page blocks show the changed content too.
      revalidatePath('/', 'layout');
    } catch (e) {
      req.payload.logger.error({ err: e }, 'Publishing to the site failed');
    }
  });
}

type Doc = { _status?: string | null };
/** Collections with drafts: a draft changes nothing on the site unless it replaces a published version. */
const shown = (doc?: Doc) => doc !== undefined && (doc._status === undefined || doc._status === 'published');

export const publishAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  if (shown(doc) || shown(previousDoc?.id ? previousDoc : undefined)) await publish(req);
  return doc;
};

export const publishAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  if (shown(doc)) await publish(req);
  return doc;
};

export const publishGlobal: GlobalAfterChangeHook = async ({ doc, req }) => {
  await publish(req);
  return doc;
};

export const publishHooks = { afterChange: [publishAfterChange], afterDelete: [publishAfterDelete] };

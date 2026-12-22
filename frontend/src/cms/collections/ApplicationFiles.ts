import path from 'node:path';
import type { CollectionConfig } from 'payload';
import { isAdmin } from '../access.ts';
import { applicationStaff } from './Applications.ts';

const frontend = /* turbopackIgnore: true */ process.cwd();

export function applicationFilesDir(directory = process.env.CMS_PRIVATE_DIR): string {
  const resolved = path.resolve(/* turbopackIgnore: true */ directory || path.join(frontend, 'cms-private/applications'));
  const publicDir = path.join(frontend, 'public');
  const relative = path.relative(publicDir, resolved);
  if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))) {
    throw new Error('Application files must be outside public/');
  }
  return resolved;
}

export const ApplicationFiles: CollectionConfig = {
  slug: 'application-files',
  labels: { singular: { ru: 'Документ заявки', en: 'Application file' }, plural: { ru: 'Документы заявок', en: 'Application files' } },
  admin: { group: { ru: 'Заявки', en: 'Applications' }, useAsTitle: 'filename' },
  access: { read: applicationStaff, create: () => false, update: () => false, delete: isAdmin },
  upload: {
    staticDir: applicationFilesDir(),
    bulkUpload: false, pasteURL: false, crop: false, focalPoint: false,
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, no-store');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Content-Disposition', 'attachment');
      return headers;
    },
  },
  fields: [],
};

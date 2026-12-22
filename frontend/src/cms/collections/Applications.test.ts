import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Applications } from './Applications.ts';
import { ApplicationFiles, applicationFilesDir } from './ApplicationFiles.ts';

const req = (role?: string) => ({ req: { user: role ? { roles: [role] } : null } }) as never;

describe('application access', () => {
  it.each(['admin', 'operator', 'editor', 'author', undefined])('restricts %s at both collections', async (role) => {
    for (const collection of [Applications, ApplicationFiles]) {
      expect(await collection.access!.read!(req(role))).toBe(role === 'admin' || role === 'operator');
      expect(await collection.access!.create!(req(role))).toBe(false);
      expect(await collection.access!.delete!(req(role))).toBe(role === 'admin');
    }
    expect(await Applications.access!.update!(req(role))).toBe(role === 'admin' || role === 'operator');
    expect(await ApplicationFiles.access!.update!(req(role))).toBe(false);
  });
  it('allows staff to edit only status and note', async () => {
    const serverNames = ['organization', 'director', 'phone', 'lang', 'files', 'mailStatus', 'submittedAt'];
    for (const field of Applications.fields) {
      if (!('name' in field) || !serverNames.includes(field.name)) continue;
      expect(field.admin).toHaveProperty('readOnly', true);
      if (!('access' in field)) throw new Error('Missing field access');
      for (const role of ['admin', 'operator']) {
        expect(await field.access!.update!(req(role))).toBe(false);
        expect(await field.access!.create!(req(role))).toBe(false);
      }
    }
    expect(Applications.fields.filter((f) => 'name' in f && (!f.admin || !('readOnly' in f.admin) || !f.admin.readOnly)).map((f) => 'name' in f && f.name)).toEqual(['status', 'note']);
    expect(Applications.fields.some((f) => 'name' in f && /ip|address/i.test(f.name))).toBe(false);
  });
  it('stores private files outside public and prevents a public directory configuration', () => {
    expect(applicationFilesDir('')).toBe(path.resolve('cms-private/applications'));
    expect(applicationFilesDir(path.resolve('cms-private/custom'))).toBe(path.resolve('cms-private/custom'));
    expect(() => applicationFilesDir(path.resolve('public'))).toThrow('outside public');
    expect(() => applicationFilesDir(path.resolve('public/uploads/applications'))).toThrow('outside public');
  });
  it('protects downloads against caching and inline rendering', () => {
    const upload = ApplicationFiles.upload;
    if (!upload || upload === true) throw new Error('Missing upload configuration');
    const headers = upload.modifyResponseHeaders!({ headers: new Headers() }) as Headers;
    expect(headers.get('cache-control')).toBe('private, no-store');
    expect(headers.get('content-disposition')).toBe('attachment');
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(upload.pasteURL).toBe(false);
  });
});

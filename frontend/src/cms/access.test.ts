import { describe, expect, it } from 'vitest';
import { canPublish, canWrite, hasRole, publishedOrWriter } from './access';
import { firstUserIsAdmin } from './collections/Users';
import { News } from './collections/News';

const req = (roles?: string[]) => ({ req: { user: roles ? { roles } : null } }) as never;

describe('roles', () => {
  it.each([
    [['admin'], true, true],
    [['editor'], true, true],
    [['author'], true, false],
    [['operator'], false, false],
    [undefined, false, false],
  ])('%j: write=%s publish=%s', (roles, write, publish) => {
    expect(canWrite(req(roles))).toBe(write);
    expect(canPublish(req(roles))).toBe(publish);
  });

  it('the public reads only published news', () => {
    expect(publishedOrWriter(req())).toEqual({ _status: { equals: 'published' } });
    expect(publishedOrWriter(req(['author']))).toBe(true);
  });

  it('hasRole', () => expect(hasRole({ roles: ['editor'] }, 'admin', 'editor')).toBe(true));
});

describe('first user', () => {
  const run = (totalDocs: number, operation = 'create') =>
    firstUserIsAdmin({ data: { roles: ['author'] }, operation, req: { payload: { count: async () => ({ totalDocs }) } } } as never);
  it('becomes an administrator', async () => expect(await run(0)).toEqual({ roles: ['admin'] }));
  it('later users keep the role given', async () => expect(await run(3)).toEqual({ roles: ['author'] }));
  it('updates are untouched', async () => expect(await run(0, 'update')).toEqual({ roles: ['author'] }));
});

describe('authors cannot publish', () => {
  const hook = News.hooks!.beforeChange![0];
  const save = (roles: string[], status: 'draft' | 'published', wasPublished = false) =>
    hook({ data: { _status: status }, req: { user: { roles } }, originalDoc: wasPublished ? { _status: 'published' } : undefined } as never);
  it('an author saving "published" gets a draft', () => expect(save(['author'], 'published')).toEqual({ _status: 'draft' }));
  it('an editor publishes', () => expect(save(['editor'], 'published')).toEqual({ _status: 'published' }));
  it('an author editing a published post does not unpublish it', () => expect(save(['author'], 'published', true)).toEqual({ _status: 'published' }));
});

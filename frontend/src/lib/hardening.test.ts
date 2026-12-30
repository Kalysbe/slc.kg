// Limits that keep the public addresses and the admin panel safe.
import { describe, expect, it } from 'vitest';
import { POST } from '@/app/api/leasing-schedule/route';
import { longPassword, MIN_PASSWORD, Users } from '@/cms/collections/Users';
import { Media } from '@/cms/collections/Media';

const schedule = (term: string, headers: Record<string, string> = {}) => {
  const body = new URLSearchParams({ cost: '1000', dpAmount: '0', rate: '10', term, frequency: 'monthly', mode: 'diff' }).toString();
  return POST(new Request('http://x/api/leasing-schedule/', { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded', 'content-length': String(body.length), ...headers } }));
};
const rows = async (r: Response) => (await r.text()).match(/<tr>/g)!.length - 1;

describe('payment schedule download', () => {
  it('answers as before within the form limits', async () => expect(await rows(await schedule('12'))).toBe(12));
  it('never makes more rows than the form allows', async () => expect(await rows(await schedule('999999999'))).toBe(360));
  it('refuses large bodies', async () => expect((await schedule('12', { 'content-length': '99999999' })).status).toBe(413));
});

describe('admin accounts', () => {
  const run = (operation: string, password?: string) => longPassword({ operation, args: { data: { password } } } as never);
  it.each(['create', 'update', 'resetPassword'])('refuses a short password on %s', (operation) => {
    expect(() => run(operation, 'a'.repeat(MIN_PASSWORD - 1))).toThrow(/12/);
    expect(() => run(operation, 'a'.repeat(MIN_PASSWORD))).not.toThrow();
  });
  it('lets existing short passwords sign in, and other changes through', () => {
    expect(() => run('login', 'abc')).not.toThrow();
    expect(() => run('update')).not.toThrow();
  });
  it('locks after repeated wrong passwords', () => expect(Users.auth).toMatchObject({ maxLoginAttempts: 5 }));
  it('the image library is listed for staff only', () => {
    const read = (roles?: string[]) => Media.access!.read!({ req: { user: roles && { roles } } } as never);
    expect(read()).toBe(false);
    expect(read(['author'])).toBe(true);
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applicationFeedback, applicationMessages, MAX_FILE_SIZE, MAX_REQUEST_SIZE, safeApplicationFilename, validateApplication } from './applications';
import { POST } from '../app/wp-json/contact-form-7/v1/contact-forms/[id]/feedback/route';
import { GET } from '../app/wp-json/contact-form-7/v1/contact-forms/[id]/feedback/schema/route';

const cms = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), delete: vi.fn(), sendEmail: vi.fn(), getPayload: vi.fn() }));
vi.mock('payload', () => ({ getPayload: cms.getPayload }));
vi.mock('../payload.config.ts', () => ({ default: {} }));
vi.mock('@payloadcms/email-nodemailer', () => ({ nodemailerAdapter: vi.fn() }));

let address = 0;
let client = '';
const unit = 'wpcf7-f1521-p3821-o1';
function form(file = new File(['%PDF-1.7\n'], 'document.pdf')) {
  const data = new FormData();
  for (const [name, value] of Object.entries({ 'org-name': 'Organization', 'director-name': 'Director', contact: '+996 (555) 123-456', _wpcf7_unit_tag: unit })) data.set(name, value);
  data.append('multilinefile-41[]', file);
  return data;
}
function request(data = form(), forwarded = client) {
  return new Request('https://example.test/wp-json/contact-form-7/v1/contact-forms/1521/feedback', {
    method: 'POST', body: data, headers: { 'x-forwarded-for': forwarded },
  });
}
const submit = async (data = form(), id = '1521', forwarded = client) => (await applicationFeedback(request(data, forwarded), id)).json();
const smtp = () => {
  vi.stubEnv('SMTP_HOST', 'smtp.example.test'); vi.stubEnv('SMTP_FROM', 'forms@example.test'); vi.stubEnv('APPLICATIONS_EMAIL', 'operator@example.test');
};

beforeEach(() => {
  vi.clearAllMocks();
  client = `192.0.2.${++address}`;
  for (const key of ['SMTP_HOST', 'SMTP_FROM', 'APPLICATIONS_EMAIL', 'RECAPTCHA_SECRET', 'NEXT_PUBLIC_SITE_URL']) vi.stubEnv(key, '');
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request'); }));
  cms.getPayload.mockResolvedValue({ ...cms, config: { routes: { admin: '/admin' } } });
  cms.create.mockImplementation(async ({ collection }) => ({ id: collection === 'applications' ? 99 : 10 }));
  cms.update.mockResolvedValue({ id: 99 }); cms.delete.mockResolvedValue({ id: 10 }); cms.sendEmail.mockResolvedValue({});
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('CF7 field validation', () => {
  it.each(['org-name', 'director-name', 'contact'])('requires %s with CF7 error references', async (field) => {
    const data = form(); data.set(field, '  ');
    expect(await submit(data)).toMatchObject({
      contact_form_id: 1521, status: 'validation_failed', posted_data_hash: '', into: `#${unit}`,
      message: applicationMessages.ru.validation,
      invalid_fields: [{ field, message: applicationMessages.ru.required, idref: null, error_id: `${unit}-ve-${field}` }],
    });
    expect(cms.getPayload).not.toHaveBeenCalled();
  });
  it.each(['org-name', 'director-name', 'contact'])('limits %s to 400 characters', async (field) => {
    const data = form(); data.set(field, 'x'.repeat(401));
    expect((await submit(data)).invalid_fields[0].message).toBe(applicationMessages.ru.tooLong);
  });
  it('counts Unicode code points and accepts 400 characters', async () => {
    const data = form(); data.set('org-name', '😀'.repeat(400));
    expect((await submit(data)).status).toBe('mail_sent');
  });
  it.each(['abc', '12345', '+123456789012345', '+996abc', '12+3456'])('rejects telephone %s', async (phone) => {
    const data = form(); data.set('contact', phone);
    expect((await submit(data)).invalid_fields[0].message).toBe(applicationMessages.ru.tel);
  });
  it.each(['123456', '+996 (555) 123-456', '00996 555 123456#123', '++123456'])('accepts CF7 telephone %s', async (phone) => {
    const data = form(); data.set('contact', phone);
    expect((await submit(data)).status).toBe('mail_sent');
  });
  it('rejects duplicate and file-valued text fields', async () => {
    const data = form(); data.append('org-name', 'Other'); data.set('director-name', new File(['x'], 'x.txt'));
    expect((await submit(data)).invalid_fields.map((f: { field: string }) => f.field)).toEqual(['org-name', 'director-name']);
  });
  it.each([['1521', 'ru'], ['4480', 'ky'], ['4481', 'en']] as const)('uses %s language regardless of posted locale', async (id, lang) => {
    const data = form(); data.set('_wpcf7_locale', 'wrong'); data.delete('org-name');
    expect((await submit(data, id)).invalid_fields[0].message).toBe(applicationMessages[lang].required);
  });
});

describe('uploads', () => {
  it('requires an actual selected file (ignores empty browser placeholders)', async () => {
    const data = form(new File([], ''));
    expect((await submit(data)).invalid_fields).toEqual([{ field: 'multilinefile-41', message: applicationMessages.ru.required, idref: 'docs-files', error_id: `${unit}-ve-multilinefile-41` }]);
  });
  it.each([
    ['fake.pdf', 'not PDF'], ['fake.docx', 'not ZIP'], ['fake.xlsx', 'not ZIP'], ['fake.pptx', 'not ZIP'],
    ['binary.txt', 'a\0b'], ['payload.php', '%PDF-1.7'], ['document.pdf.exe', '%PDF-1.7'],
  ])('rejects %s by extension and signature', async (name, bytes) => {
    expect((await submit(form(new File([bytes], name)))).invalid_fields[0].message).toBe(applicationMessages.ru.type);
  });
  it.each([['document.PDF', '%PDF-1.7'], ['unicode.txt', 'Текст'], ['slides.pptx', 'PK\x03\x04'], ['book.xlsx', 'PK\x03\x04'], ['doc.docx', 'PK\x03\x04']])('accepts %s and supplies its MIME type', async (name, bytes) => {
    expect((await submit(form(new File([bytes], name, { type: 'application/x-wrong' })))).status).toBe('mail_sent');
    expect(cms.create.mock.calls[0][0].file.mimetype).not.toBe('application/x-wrong');
  });
  it('rejects empty named files and non-file parts', async () => {
    expect((await submit(form(new File([], 'empty.txt')))).invalid_fields[0].message).toBe(applicationMessages.ru.upload);
    const data = form(); data.set('multilinefile-41[]', 'fake');
    expect((await submit(data)).invalid_fields[0].message).toBe(applicationMessages.ru.upload);
  });
  it('rejects more than 20 files', async () => {
    const data = form(); for (let i = 1; i < 21; i++) data.append('multilinefile-41[]', new File(['x'], `${i}.txt`));
    expect((await submit(data)).invalid_fields[0].message).toBe(applicationMessages.ru.upload);
  });
  it('counts uploaded files even under unexpected field names', async () => {
    const data = form(); for (let i = 0; i < 20; i++) data.append('other[]', new File(['x'], `${i}.txt`));
    expect((await submit(data)).invalid_fields[0].message).toBe(applicationMessages.ru.upload);
  });
  it('accepts 20 files', async () => {
    const data = form(); for (let i = 1; i < 20; i++) data.append('multilinefile-41[]', new File(['x'], `${i}.txt`));
    expect((await submit(data)).status).toBe('mail_sent'); expect(cms.create).toHaveBeenCalledTimes(21);
  });
  it('limits each file to 30 MiB', async () => {
    const data = form(new File([new Uint8Array(MAX_FILE_SIZE + 1)], 'huge.pdf'));
    expect((await validateApplication(data, 'ru', unit)).errors[0].message).toBe(applicationMessages.ru.tooLarge);
  });
  it('accepts the 30 MiB boundary', async () => {
    const bytes = new Uint8Array(MAX_FILE_SIZE); bytes.set(new TextEncoder().encode('%PDF-'));
    expect((await validateApplication(form(new File([bytes], 'big.pdf')), 'ru', unit)).errors).toEqual([]);
  });
  it('reports unreadable file data', async () => {
    const file = new File(['x'], 'x.txt'); vi.spyOn(file, 'arrayBuffer').mockRejectedValue(new Error('Read error'));
    const data = form(); vi.spyOn(data, 'getAll').mockImplementation((name) => name === 'multilinefile-41[]' ? [file] : [name === 'contact' ? '123456' : 'value']);
    expect((await validateApplication(data, 'ru', unit)).errors[0].message).toBe(applicationMessages.ru.upload);
  });
  it.each([['../../CON.pdf', 'document.pdf'], ['C:\\private\\report.PDF', 'report.pdf'], ['документ.pdf', 'document.pdf'], ['a\r\n/b c.txt', 'b-c.txt']])('makes %s a safe ASCII basename', (input, output) => {
    expect(safeApplicationFilename(input)).toBe(output);
  });
});

describe('request protocol and limits', () => {
  it('returns the CF7 unknown-form and content-type errors', async () => {
    expect(await (await applicationFeedback(request(), '999')).json()).toEqual({ code: 'wpcf7_not_found', message: 'The requested contact form was not found.', data: { status: 404 } });
    expect((await applicationFeedback(new Request('https://example.test', { method: 'POST', body: '{}' }), '1521')).status).toBe(415);
    expect((await applicationFeedback(request(), 'constructor')).status).toBe(404);
  });
  it('requires and sanitizes the unit tag', async () => {
    const data = form(); data.delete('_wpcf7_unit_tag'); expect((await applicationFeedback(request(data), '1521')).status).toBe(400);
    data.set('_wpcf7_unit_tag', '<tag>'); expect((await submit(data)).into).toBe('#tag');
  });
  it('rejects requests advertised above 100 MiB before reading them', async () => {
    const req = request(); req.headers.set('content-length', String(MAX_REQUEST_SIZE + 1));
    expect((await (await applicationFeedback(req, '1521')).json()).invalid_fields[0].message).toBe(applicationMessages.ru.tooLarge);
    expect(req.bodyUsed).toBe(false); expect(cms.getPayload).not.toHaveBeenCalled();
  });
  it('enforces the 100 MiB cap while reading even with a false length', async () => {
    const req = request(); req.headers.set('content-length', '1');
    const chunk = new Uint8Array(1024 * 1024); let chunks = 0; const cancel = vi.fn();
    Object.defineProperty(req, 'body', { value: new ReadableStream({ pull(controller) { chunks++; controller.enqueue(chunk); }, cancel }) });
    expect((await (await applicationFeedback(req, '1521')).json()).status).toBe('validation_failed');
    expect(chunks).toBeLessThanOrEqual(102); expect(cancel).toHaveBeenCalled(); expect(cms.getPayload).not.toHaveBeenCalled();
  });
  it('returns a CF7 validation error for malformed multipart', async () => {
    const req = new Request('https://example.test', { method: 'POST', body: 'broken', headers: { 'content-type': 'multipart/form-data; boundary=x', 'x-forwarded-for': client } });
    expect((await (await applicationFeedback(req, '1521')).json()).status).toBe('validation_failed');
  });
  it('exposes localized SWV schemas and a 404 for unknown forms', async () => {
    for (const [id, lang] of [['1521', 'ru'], ['4480', 'ky'], ['4481', 'en']] as const) {
      const schema = await (await GET(request(), { params: Promise.resolve({ id }) })).json();
      expect(schema.version).toBe('Contact Form 7 SWV Schema 2024-10');
      expect(schema.rules).toContainEqual({ rule: 'requiredfile', field: 'multilinefile-41', error: applicationMessages[lang].required });
      expect(schema.rules).not.toContainEqual(expect.objectContaining({ rule: 'maxfilesize' }));
    }
    expect((await GET(request(), { params: Promise.resolve({ id: '999' }) })).status).toBe(404);
  });
});

describe('spam', () => {
  it('allows five attempts and limits by the last forwarded address across forms', async () => {
    for (let i = 0; i < 5; i++) expect((await submit(form(), '1521', `spoof-${i}, ${client}`)).status).toBe('mail_sent');
    expect(await submit(form(), '4481', `different, ${client}`)).toMatchObject({ status: 'spam', posted_data_hash: '' });
    expect(cms.create).toHaveBeenCalledTimes(10);
  });
  it('does not count corrected mistakes as applications', async () => {
    const wrong = () => { const data = form(); data.set('contact', ''); return data; };
    for (let i = 0; i < 10; i++) expect((await submit(wrong())).status).toBe('validation_failed');
    expect((await submit()).status).toBe('mail_sent');
    for (let i = 0; i < 19; i++) await submit(wrong());
    expect((await submit()).status).toBe('spam');
  });
  it('expires rate entries after ten minutes', async () => {
    for (let i = 0; i < 5; i++) await submit();
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 10 * 60 * 1000 + 1);
    expect((await submit()).status).toBe('mail_sent');
  });
  it.each([{ success: true, score: 0.49 }, { success: false, score: 0.9 }, { success: true }])('rejects reCAPTCHA %j', async (response) => {
    vi.stubEnv('RECAPTCHA_SECRET', 'test-secret'); const data = form(); data.set('_wpcf7_recaptcha_response', 'test-token');
    vi.mocked(fetch).mockResolvedValue(Response.json(response));
    expect((await submit(data)).status).toBe('spam'); expect(cms.getPayload).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith('https://www.google.com/recaptcha/api/siteverify', expect.objectContaining({ method: 'POST', signal: expect.any(AbortSignal) }));
    const body = vi.mocked(fetch).mock.calls[0][1]?.body as URLSearchParams;
    expect(body.get('response')).toBe('test-token'); expect(body.has('remoteip')).toBe(false);
  });
  it('rejects a missing token only when verification is configured', async () => {
    vi.stubEnv('RECAPTCHA_SECRET', 'test-secret'); expect((await submit()).status).toBe('spam'); expect(fetch).not.toHaveBeenCalled();
  });
  it.each(['threshold', 'network', 'http'])('allows reCAPTCHA %s', async (scenario) => {
    vi.stubEnv('RECAPTCHA_SECRET', 'test-secret'); const data = form(); data.set('_wpcf7_recaptcha_response', 'token');
    if (scenario === 'network') vi.mocked(fetch).mockRejectedValue(new Error('Network failure'));
    else vi.mocked(fetch).mockResolvedValue(scenario === 'http' ? new Response('', { status: 503 }) : Response.json({ success: true, score: 0.5 }));
    expect((await submit(data)).status).toBe('mail_sent');
  });
});

describe('CMS persistence and mail', () => {
  it('saves through the Local API, with mail off and no visitor address', async () => {
    const response = await POST(request(), { params: Promise.resolve({ id: '1521' }) });
    expect(await response.json()).toMatchObject({ status: 'mail_sent', invalid_fields: [], posted_data_hash: expect.stringMatching(/^[a-f0-9]{32}$/) });
    const saved = cms.create.mock.calls[1][0];
    expect(saved).toEqual({ collection: 'applications', overrideAccess: true, data: { organization: 'Organization', director: 'Director', phone: '+996 (555) 123-456', lang: 'ru', files: [10], status: 'new', mailStatus: 'off', submittedAt: expect.any(String) } });
    expect(cms.sendEmail).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  });
  it('keeps the application and marks failed mail without failing the visitor', async () => {
    smtp(); cms.sendEmail.mockRejectedValue(new Error('SMTP down'));
    expect((await submit()).status).toBe('mail_sent');
    expect(cms.create.mock.calls[1][0].data.mailStatus).toBe('failed');
    expect(cms.delete).not.toHaveBeenCalled(); expect(cms.update).not.toHaveBeenCalled();
  });
  it.each([['1521', 'От Organization', 'Наименование организации'], ['4480', 'Organization', 'Уюмдун аталышы'], ['4481', 'Organization', 'Organization name']])('sends %s notification with an admin link and no attachments', async (id, subject, label) => {
    smtp(); vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://site.example.test');
    expect((await submit(form(), id)).status).toBe('mail_sent');
    expect(cms.sendEmail).toHaveBeenCalledWith({ from: 'forms@example.test', to: 'operator@example.test', subject, text: expect.stringContaining(`${label}: Organization`) });
    expect(cms.sendEmail.mock.calls[0][0].text).toContain('https://site.example.test/admin/collections/applications/99');
    expect(cms.update).toHaveBeenCalledWith({ collection: 'applications', id: 99, data: { mailStatus: 'sent' }, overrideAccess: true });
  });
  it('falls back to the submission origin for the admin link', async () => {
    smtp(); await submit(); expect(cms.sendEmail.mock.calls[0][0].text).toContain('https://example.test/admin/collections/applications/99');
  });
  it('returns mail_failed when initialization, uploads, or application saving fails', async () => {
    cms.getPayload.mockRejectedValueOnce(new Error('CMS unavailable')); expect((await submit()).status).toBe('mail_failed');
    cms.create.mockRejectedValueOnce(new Error('Disk unavailable')); expect((await submit()).status).toBe('mail_failed');
    cms.create.mockImplementation(async ({ collection }) => { if (collection === 'applications') throw new Error('DB unavailable'); return { id: 10 }; });
    expect((await submit()).status).toBe('mail_failed');
    expect(cms.delete).toHaveBeenCalledWith({ collection: 'application-files', id: 10, overrideAccess: true });
    expect(cms.sendEmail).not.toHaveBeenCalled();
  });
  it('does not ask to send again when only the mail status could not be saved', async () => {
    smtp(); cms.update.mockRejectedValue(new Error('DB unavailable'));
    expect((await submit()).status).toBe('mail_sent'); expect(cms.delete).not.toHaveBeenCalled();
  });
});

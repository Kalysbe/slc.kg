import { randomUUID } from 'node:crypto';
import type { CollectionSlug, Payload } from 'payload';
import { applicationMailEnabled, notifyApplication } from '../cms/email.ts';

export const MAX_FILE_SIZE = 30 * 1024 * 1024;
export const MAX_REQUEST_SIZE = 100 * 1024 * 1024;
export const MAX_FILES = 20;
export const formLanguages: Record<string, 'ru' | 'ky' | 'en'> = { '1521': 'ru', '4480': 'ky', '4481': 'en' };
const formLanguage = (id: string) => Object.hasOwn(formLanguages, id) ? formLanguages[id] : undefined;
const FILE_FIELD = 'multilinefile-41';
const TEXT_FIELDS = ['org-name', 'director-name', 'contact'];
const MIME: Record<string, string> = {
  pdf: 'application/pdf', txt: 'text/plain',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const applicationMessages = {
  ru: {
    ok: 'Спасибо за ваше сообщение. Оно успешно отправлено',
    ng: 'При попытке отправить ваше сообщение произошла ошибка. Пожалуйста, повторите попытку позже',
    validation: 'В одном или нескольких полях указана ошибка. Пожалуйста, проверьте и повторите попытку',
    required: 'Это поле является обязательным для заполнения', tooLong: 'Поле слишком длинное',
    type: 'Допустимый формат файлов: pdf,txt,pptx,xlsx,docx', tooLarge: 'Файл слишком большой.',
    upload: 'Произошла неизвестная ошибка при загрузке файла.', tel: 'Номер телефона введен некорректно',
  },
  ky: {
    ok: 'Билдирүүңүз үчүн рахмат. Ал ийгиликтүү жөнөтүлдү',
    ng: 'Билдирүүңүздү жөнөтүүгө аракет кылып жатканда ката кетти. Сураныч, кийинчерээк кайра аракет кылыңыз',
    validation: 'Бир же бир нече талаада ката көрсөтүлгөн. Сураныч, текшерип көрүңүз',
    required: 'Бул талаа толтуруу үчүн милдеттүү болуп саналат', tooLong: 'Чети өтө узун',
    type: 'Файлдын уруксат берилген форматы: pdf,txt,pptx,xlsx,docx', tooLarge: 'Файл өтө чоң.',
    upload: 'Файлды жүктөөдө белгисиз ката кетти.', tel: 'Телефон номери туура эмес киргизилген',
  },
  en: {
    ok: 'Thank you for your message. It has been sent successfully.',
    ng: 'An error occurred when sending the message. Please try again later.',
    validation: 'One or more fields contain erroneous data. Please check them and try again.',
    required: 'It is important to fill in this field.', tooLong: 'There is too much data inserted in this field.',
    type: 'You are not allowed to upload files of this type.', tooLarge: 'Uploaded file is too big.',
    upload: 'There was an error uploading the file to the server.', tel: 'Enter the phone number.',
  },
};

export function applicationSchema(id: string) {
  const lang = formLanguage(id);
  if (!lang) return null;
  const m = applicationMessages[lang];
  return {
    version: 'Contact Form 7 SWV Schema 2024-10', locale: 'en_US',
    rules: [
      ...TEXT_FIELDS.flatMap((field) => [
        { rule: 'required', field, error: m.required },
        ...(field === 'contact' ? [{ rule: 'tel', field, error: m.tel }] : []),
        { rule: 'maxlength', field, threshold: 400, error: m.tooLong },
      ]),
      { rule: 'requiredfile', field: FILE_FIELD, error: m.required },
      { rule: 'file', field: FILE_FIELD, accept: Object.keys(MIME).map((ext) => `.${ext}`), error: m.type },
      // SWV maxfilesize sums all files, whereas the multiline plugin limits each file separately.
      // Per-file limits and signatures are checked by the feedback endpoint.
    ],
  };
}

export function safeApplicationFilename(filename: string): string {
  const basename = filename.replace(/\\/g, '/').split('/').pop() || 'document';
  const extension = /\.([a-z0-9]+)$/i.exec(basename)?.[1].toLowerCase();
  const stem = basename.slice(0, extension ? -extension.length - 1 : undefined)
    .normalize('NFKD').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 80);
  const name = !stem || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(stem) ? 'document' : stem;
  return extension ? `${name}.${extension}` : name;
}

function isTel(value: string) {
  let phone = value.replace(/[#*].*$/, '').replace(/[()/.*#\s-]+/g, '');
  if (phone.startsWith('+') || phone.startsWith('00')) phone = `+${phone.replace(/^[+0]+/, '')}`;
  return /^[+]?[0-9]+$/.test(phone) && phone.length > 5 && phone.length < 16;
}

type InvalidField = { field: string; message: string; idref: string | null; error_id: string };
type Upload = { data: Buffer; name: string; mimetype: string; size: number };
const fieldError = (field: string, message: string, unit: string): InvalidField => ({
  field, message, idref: field === FILE_FIELD ? 'docs-files' : null, error_id: `${unit}-ve-${field}`,
});

export async function validateApplication(data: FormData, lang: 'ru' | 'ky' | 'en', unit: string) {
  const m = applicationMessages[lang];
  const errors: InvalidField[] = [];
  const values = TEXT_FIELDS.map((field) => {
    const entries = data.getAll(field);
    const value = entries.length === 1 && typeof entries[0] === 'string' ? entries[0].replace(/\0/g, '').trim() : '';
    const error = !value ? m.required : Array.from(value).length > 400 ? m.tooLong : field === 'contact' && !isTel(value) ? m.tel : '';
    if (error) errors.push(fieldError(field, error, unit));
    return value;
  });
  const entries = data.getAll(`${FILE_FIELD}[]`);
  const files = entries.filter((entry): entry is File => typeof entry !== 'string' && !!entry.name);
  const count = Array.from(data.values()).filter((entry) => typeof entry !== 'string' && !!entry.name).length;
  const uploads: Upload[] = [];
  let fileError = entries.some((entry) => typeof entry === 'string' && entry !== '') ? m.upload : !files.length ? m.required : count > MAX_FILES ? m.upload : '';
  if (!fileError) {
    for (const file of files) {
      const ext = /\.([a-z0-9]+)$/i.exec(file.name)?.[1].toLowerCase() || '';
      if (!Object.hasOwn(MIME, ext)) { fileError = m.type; break; }
      if (file.size > MAX_FILE_SIZE) { fileError = m.tooLarge; break; }
      try {
        const bytes = Buffer.from(await file.arrayBuffer());
        if (!bytes.length) { fileError = m.upload; break; }
        const valid = ext === 'pdf' ? bytes.subarray(0, 5).toString() === '%PDF-'
          : ext === 'txt' ? !bytes.includes(0) : bytes[0] === 0x50 && bytes[1] === 0x4b;
        if (!valid) { fileError = m.type; break; }
        uploads.push({ data: bytes, name: safeApplicationFilename(file.name), mimetype: MIME[ext], size: bytes.length });
      } catch { fileError = m.upload; break; }
    }
  }
  if (fileError) errors.push(fieldError(FILE_FIELD, fileError, unit));
  return { errors, uploads, application: { organization: values[0], director: values[1], phone: values[2], lang } };
}

const attempts = new Map<string, { tries: number; sent: number; until: number }>();
/** Per address and 10 minutes: 5 correctly filled applications, 30 requests of any kind (corrections included). */
function rateLimit(request: Request) {
  const now = Date.now();
  for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
  const address = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim() || request.headers.get('x-real-ip') || 'unknown';
  const entry = attempts.get(address) || { tries: 0, sent: 0, until: now + 10 * 60 * 1000 };
  attempts.set(address, entry);
  entry.tries++;
  return entry;
}

async function recaptchaSpam(data: FormData) {
  if (!process.env.RECAPTCHA_SECRET) return false;
  const token = data.get('_wpcf7_recaptcha_response');
  if (typeof token !== 'string' || !token) return true;
  try {
    const response = await fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'POST', signal: AbortSignal.timeout(5000),
      body: new URLSearchParams({ secret: process.env.RECAPTCHA_SECRET, response: token }),
    });
    if (!response.ok) return false;
    const result = await response.json();
    return result.success !== true || typeof result.score !== 'number' || result.score < 0.5;
  } catch { return false; }
}

async function boundedFormData(request: Request) {
  if (Number(request.headers.get('content-length')) > MAX_REQUEST_SIZE) throw new RangeError('Request too large');
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  let size = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) { controller.close(); return; }
        size += value.byteLength;
        if (size > MAX_REQUEST_SIZE) throw new RangeError('Request too large');
        controller.enqueue(value);
      } catch (error) {
        controller.error(error);
        await reader.cancel().catch(() => {});
      }
    },
    cancel: () => reader.cancel(),
  });
  return new Response(body, { headers: { 'Content-Type': request.headers.get('content-type') || '' } }).formData();
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export const cf7Error = (code: string, message: string, status: number) => json({ code, message, data: { status } }, status);
export const missingApplicationForm = () => cf7Error('wpcf7_not_found', 'The requested contact form was not found.', 404);

export async function applicationFeedback(request: Request, id: string) {
  const lang = formLanguage(id);
  if (!lang) return missingApplicationForm();
  if (!/^multipart\/form-data\b/i.test(request.headers.get('content-type') || '')) {
    return cf7Error('wpcf7_unsupported_media_type', 'The request payload format is not supported.', 415);
  }
  const m = applicationMessages[lang];
  let unit = '';
  const reply = (status: 'mail_sent' | 'mail_failed' | 'validation_failed' | 'spam', invalid_fields: InvalidField[] = []) => json({
    contact_form_id: Number(id), status,
    message: status === 'mail_sent' ? m.ok : status === 'validation_failed' ? m.validation : m.ng,
    posted_data_hash: status === 'mail_sent' || status === 'mail_failed' ? randomUUID().replace(/-/g, '') : '',
    into: `#${unit}`, invalid_fields,
  });
  const limit = rateLimit(request);
  let data: FormData;
  try { data = await boundedFormData(request); }
  catch (error) {
    return reply('validation_failed', [fieldError(FILE_FIELD, error instanceof RangeError ? m.tooLarge : m.upload, unit)]);
  }
  const tag = data.get('_wpcf7_unit_tag');
  unit = typeof tag === 'string' ? tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 200) : '';
  if (!unit) return cf7Error('wpcf7_unit_tag_not_found', 'There is no valid unit tag.', 400);
  if (limit.tries > 30 || limit.sent >= 5) return reply('spam');
  const { errors, uploads, application } = await validateApplication(data, lang, unit);
  if (errors.length) return reply('validation_failed', errors);
  limit.sent++;
  if (await recaptchaSpam(data)) return reply('spam');
  let payload: Payload | undefined;
  const savedFiles: (string | number)[] = [];
  let applicationId: string | number;
  try {
    const { getPayload } = await import('payload');
    const { default: config } = await import('../payload.config.ts');
    payload = await getPayload({ config });
    for (const file of uploads) {
      const saved = await payload.create({ collection: 'application-files' as CollectionSlug, data: {} as never, file, overrideAccess: true });
      savedFiles.push(saved.id);
    }
    const saved = await payload.create({
      collection: 'applications' as CollectionSlug, overrideAccess: true,
      data: { ...application, files: savedFiles, status: 'new', mailStatus: applicationMailEnabled() ? 'failed' : 'off', submittedAt: new Date().toISOString() } as never,
    });
    applicationId = saved.id;
  } catch (error) {
    console.error('Application not saved:', error);
    if (payload) await Promise.allSettled(savedFiles.map((fileId) => payload!.delete({ collection: 'application-files' as never, id: fileId, overrideAccess: true })));
    return reply('mail_failed');
  }
  const mailStatus = await notifyApplication(payload, application, applicationId, new URL(request.url).origin);
  if (mailStatus === 'sent') {
    try {
      await payload.update({ collection: 'applications' as never, id: applicationId, data: { mailStatus } as never, overrideAccess: true });
    } catch (error) { console.error('Application saved and mailed, its mail status was not:', error); }
  }
  return reply('mail_sent');
}

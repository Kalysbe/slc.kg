import { randomUUID } from 'node:crypto';
import type { CollectionSlug, Payload } from 'payload';
import { applicationMailEnabled, notifyApplication } from '../cms/email.ts';

/** Three short text fields and a reCAPTCHA token; the form takes no files. */
export const MAX_REQUEST_SIZE = 64 * 1024;
export const formLanguages: Record<string, 'ru' | 'ky' | 'en'> = { '1521': 'ru', '4480': 'ky', '4481': 'en' };
const formLanguage = (id: string) => Object.hasOwn(formLanguages, id) ? formLanguages[id] : undefined;
const TEXT_FIELDS = ['org-name', 'director-name', 'contact'];

export const applicationMessages = {
  ru: {
    ok: 'Спасибо за ваше сообщение. Оно успешно отправлено',
    ng: 'При попытке отправить ваше сообщение произошла ошибка. Пожалуйста, повторите попытку позже',
    validation: 'В одном или нескольких полях указана ошибка. Пожалуйста, проверьте и повторите попытку',
    required: 'Это поле является обязательным для заполнения', tooLong: 'Поле слишком длинное',
    tel: 'Номер телефона введен некорректно',
  },
  ky: {
    ok: 'Билдирүүңүз үчүн рахмат. Ал ийгиликтүү жөнөтүлдү',
    ng: 'Билдирүүңүздү жөнөтүүгө аракет кылып жатканда ката кетти. Сураныч, кийинчерээк кайра аракет кылыңыз',
    validation: 'Бир же бир нече талаада ката көрсөтүлгөн. Сураныч, текшерип көрүңүз',
    required: 'Бул талаа толтуруу үчүн милдеттүү болуп саналат', tooLong: 'Чети өтө узун',
    tel: 'Телефон номери туура эмес киргизилген',
  },
  en: {
    ok: 'Thank you for your message. It has been sent successfully.',
    ng: 'An error occurred when sending the message. Please try again later.',
    validation: 'One or more fields contain erroneous data. Please check them and try again.',
    required: 'It is important to fill in this field.', tooLong: 'There is too much data inserted in this field.',
    tel: 'Enter the phone number.',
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
    ],
  };
}

function isTel(value: string) {
  let phone = value.replace(/[#*].*$/, '').replace(/[()/.*#\s-]+/g, '');
  if (phone.startsWith('+') || phone.startsWith('00')) phone = `+${phone.replace(/^[+0]+/, '')}`;
  return /^[+]?[0-9]+$/.test(phone) && phone.length > 5 && phone.length < 16;
}

type InvalidField = { field: string; message: string; idref: null; error_id: string };
const fieldError = (field: string, message: string, unit: string): InvalidField => ({
  field, message, idref: null, error_id: `${unit}-ve-${field}`,
});

function validateApplication(data: FormData, lang: 'ru' | 'ky' | 'en', unit: string) {
  const m = applicationMessages[lang];
  const errors: InvalidField[] = [];
  const values = TEXT_FIELDS.map((field) => {
    const entries = data.getAll(field);
    const value = entries.length === 1 && typeof entries[0] === 'string' ? entries[0].replace(/\0/g, '').trim() : '';
    const error = !value ? m.required : Array.from(value).length > 400 ? m.tooLong : field === 'contact' && !isTel(value) ? m.tel : '';
    if (error) errors.push(fieldError(field, error, unit));
    return value;
  });
  return { errors, application: { organization: values[0], director: values[1], phone: values[2], lang } };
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
  // Far past the limits below: do not even read the request.
  if (limit.tries > 60) return cf7Error('wpcf7_too_many_requests', 'Too many requests.', 429);
  let data: FormData;
  try { data = await boundedFormData(request); }
  catch (error) {
    return error instanceof RangeError
      ? cf7Error('wpcf7_request_too_large', 'The request is too large.', 413)
      : cf7Error('wpcf7_bad_request', 'The request could not be read.', 400);
  }
  // Browsers send an empty, nameless file for a file field left blank.
  if (Array.from(data.values()).some((entry) => typeof entry !== 'string' && (entry.name || entry.size))) {
    return cf7Error('wpcf7_files_not_accepted', 'Files are not accepted.', 400);
  }
  const tag = data.get('_wpcf7_unit_tag');
  unit = typeof tag === 'string' ? tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 200) : '';
  if (!unit) return cf7Error('wpcf7_unit_tag_not_found', 'There is no valid unit tag.', 400);
  if (limit.tries > 30 || limit.sent >= 5) return reply('spam');
  const { errors, application } = validateApplication(data, lang, unit);
  if (errors.length) return reply('validation_failed', errors);
  limit.sent++;
  if (await recaptchaSpam(data)) return reply('spam');
  let payload: Payload;
  let applicationId: string | number;
  try {
    const { getPayload } = await import('payload');
    const { default: config } = await import('../payload.config.ts');
    payload = await getPayload({ config });
    const saved = await payload.create({
      collection: 'applications' as CollectionSlug, overrideAccess: true,
      data: { ...application, status: 'new', mailStatus: applicationMailEnabled() ? 'failed' : 'off', submittedAt: new Date().toISOString() } as never,
    });
    applicationId = saved.id;
  } catch (error) {
    console.error('Application not saved:', error);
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

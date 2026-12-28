import { nodemailerAdapter } from '@payloadcms/email-nodemailer';
import type { Payload } from 'payload';

export function emailAdapter() {
  if (!process.env.SMTP_HOST) return undefined;
  const port = Number(process.env.SMTP_PORT || 587);
  if (!process.env.SMTP_FROM || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('SMTP_FROM and a valid SMTP_PORT are required for SMTP');
  }
  return nodemailerAdapter({
    defaultFromAddress: process.env.SMTP_FROM, defaultFromName: '', skipVerify: true,
    transportOptions: {
      host: process.env.SMTP_HOST, port, secure: port === 465,
      ...(process.env.SMTP_USER ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } } : {}),
    },
  });
}

export type ApplicationNotification = {
  organization: string; director: string; phone: string; lang: 'ru' | 'ky' | 'en';
};

export const applicationMailEnabled = () => !!(process.env.SMTP_HOST && process.env.SMTP_FROM && process.env.APPLICATIONS_EMAIL);

export async function notifyApplication(payload: Pick<Payload, 'sendEmail' | 'config'>, application: ApplicationNotification, id: number | string, origin: string) {
  if (!applicationMailEnabled()) return 'off' as const;
  const { organization, director, phone, lang } = application;
  const messages = {
    ru: {
      subject: `От ${organization}`,
      text: `Новая заявка с сайта ГЛК\n\nНаименование организации: ${organization}\nФИО руководителя: ${director}\nКонтактный номер: ${phone}\n---\nЭто письмо отправлено с формы Вашего сайта ОАО ГЛК`,
    },
    ky: {
      subject: organization,
      text: `Сайттан жаңы өтүнмө (ГЛК)\n\nУюмдун аталышы: ${organization}\nЖетекчинин аты-жөнү: ${director}\nБайланыш номери: ${phone}\n---\nБул кат ОАО ГЛК сайтындагы формадан жөнөтүлдү`,
    },
    en: {
      subject: organization,
      text: `New application from the GLC website\n\nOrganization name: ${organization}\nDirector’s full name: ${director}\nContact number: ${phone}\n---\nThis email was sent from the OJSC GLC website form`,
    },
  }[lang];
  const admin = `${payload.config.routes.admin}/collections/applications/${encodeURIComponent(id)}`;
  try {
    await payload.sendEmail({
      to: process.env.APPLICATIONS_EMAIL, from: process.env.SMTP_FROM,
      subject: messages.subject.replace(/[\r\n]/g, ' '),
      text: `${messages.text}\n\n${new URL(admin, process.env.NEXT_PUBLIC_SITE_URL || origin).href}`,
    });
    return 'sent' as const;
  } catch {
    return 'failed' as const;
  }
}

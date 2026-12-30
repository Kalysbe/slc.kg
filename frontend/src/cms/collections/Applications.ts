import type { Access, CollectionConfig, Field } from 'payload';
import { hasRole, isAdmin } from '../access.ts';

export const applicationStaff: Access = ({ req }) => hasRole(req.user as never, 'admin', 'operator');
const serverField = (field: Field): Field => {
  field.admin = { readOnly: true };
  return Object.assign(field, { access: { create: () => false, update: () => false } });
};

export const Applications: CollectionConfig = {
  slug: 'applications',
  labels: { singular: { ru: 'Заявка', en: 'Application' }, plural: { ru: 'Заявки', en: 'Applications' } },
  admin: {
    useAsTitle: 'organization', group: { ru: 'Заявки', en: 'Applications' },
    defaultColumns: ['organization', 'lang', 'status', 'mailStatus', 'submittedAt'],
  },
  access: { read: applicationStaff, create: () => false, update: applicationStaff, delete: isAdmin },
  fields: [
    serverField({ name: 'organization', type: 'text', required: true, maxLength: 400, label: { ru: 'Наименование организации', en: 'Organization' } }),
    serverField({ name: 'director', type: 'text', required: true, maxLength: 400, label: { ru: 'ФИО руководителя', en: 'Director' } }),
    serverField({ name: 'phone', type: 'text', required: true, maxLength: 400, label: { ru: 'Телефон', en: 'Phone' } }),
    serverField({
      name: 'lang', type: 'select', required: true, label: { ru: 'Язык', en: 'Language' },
      options: [
        { value: 'ru', label: { ru: 'Русский', en: 'Russian' } },
        { value: 'ky', label: { ru: 'Кыргызский', en: 'Kyrgyz' } },
        { value: 'en', label: { ru: 'Английский', en: 'English' } },
      ],
    }),
    // Only on applications sent while the form still took documents.
    serverField({ name: 'files', type: 'relationship', relationTo: 'application-files' as never, hasMany: true, label: { ru: 'Документы', en: 'Documents' } }),
    {
      name: 'status', type: 'select', required: true, defaultValue: 'new', label: { ru: 'Статус', en: 'Status' },
      options: [
        { value: 'new', label: { ru: 'Новая', en: 'New' } },
        { value: 'in progress', label: { ru: 'В работе', en: 'In progress' } },
        { value: 'done', label: { ru: 'Завершена', en: 'Done' } },
        { value: 'rejected', label: { ru: 'Отклонена', en: 'Rejected' } },
      ],
    },
    { name: 'note', type: 'textarea', label: { ru: 'Заметка', en: 'Note' } },
    serverField({
      name: 'mailStatus', type: 'select', required: true, defaultValue: 'off', label: { ru: 'Уведомление', en: 'Notification' },
      options: [
        { value: 'sent', label: { ru: 'Отправлено', en: 'Sent' } },
        { value: 'failed', label: { ru: 'Ошибка', en: 'Failed' } },
        { value: 'off', label: { ru: 'Отключено', en: 'Off' } },
      ],
    }),
    serverField({ name: 'submittedAt', type: 'date', required: true, label: { ru: 'Дата подачи', en: 'Submitted at' } }),
  ],
};

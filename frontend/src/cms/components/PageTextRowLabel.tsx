'use client';

import { FieldDescription, FieldError, FieldLabel, RowLabelProvider, useField, useRowLabel, useTranslation } from '@payloadcms/ui';
import type { ArrayFieldClientComponent } from 'payload';
import type { PageTextRow } from '../pagesMapping.ts';
import { PageTextValue } from './HtmlField.tsx';
import { RowImage } from './ImagePicker.tsx';

const KINDS = {
  heading: { ru: 'Заголовок', en: 'Heading' },
  text: { ru: 'Текст', en: 'Text' },
  button: { ru: 'Кнопка', en: 'Button' },
  link: { ru: 'Ссылка', en: 'Link' },
  image: { ru: 'Изображение', en: 'Image' },
};

export function PageTextRowLabel() {
  const { data } = useRowLabel<PageTextRow>();
  const { i18n } = useTranslation();
  const language = i18n.language === 'ru' ? 'ru' : 'en';
  const kind = KINDS[data?.kind]?.[language] ?? KINDS.text[language];
  if (data?.kind === 'image') return <span className="page-row-image">{kind}: <RowImage value={data.value} /></span>;
  const value = (data?.value ?? '').replace(/<\/(?:p|div|h\d|li)>|<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return <span>{kind}: {value.slice(0, 90)}{value.length > 90 ? '…' : ''}</span>;
}

/** Payload 3 arrays have sorting settings, but no separate disable-add/remove settings.
 * Render the value of each row directly: no add, delete, duplicate, paste or reorder controls.
 * The other fields of a row and its id remain in Payload's form state and are checked again on the server.
 */
export const PageTextsField: ArrayFieldClientComponent = ({ field, path, readOnly }) => {
  const { rows, showError, errorMessage, disabled } = useField({ path, hasRows: true });
  const { i18n } = useTranslation();
  return (
    <div className="field-type" id={`field-${path.replaceAll('.', '__')}`}>
      <FieldLabel label={field.label} path={path} />
      <FieldDescription description={field.admin?.description} path={path} />
      <FieldError path={path} showError={showError} message={errorMessage} />
      {(rows ?? []).map((row, i) => (
        <details key={row.id}>
          <summary>
            <RowLabelProvider path={`${path}.${i}`} rowNumber={i}><PageTextRowLabel /></RowLabelProvider>
          </summary>
          <PageTextValue path={`${path}.${i}`} label={i18n.language === 'ru' ? 'Значение' : 'Value'} readOnly={readOnly || disabled} />
        </details>
      ))}
    </div>
  );
};

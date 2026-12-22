'use client';

import { FieldDescription, FieldError, FieldLabel, RenderFields, RowLabelProvider, useField, useRowLabel, useTranslation } from '@payloadcms/ui';
import type { ArrayFieldClientComponent } from 'payload';
import type { PageTextRow } from '../pagesMapping.ts';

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
  const value = (data?.value ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
  return <span>{kind}: {value.slice(0, 90)}{value.length > 90 ? '…' : ''}</span>;
}

/** Payload 3 arrays have sorting settings, but no separate disable-add/remove settings.
 * Render their existing row fields directly: no add, delete, duplicate, paste or reorder controls.
 * Hidden fields and row ids remain in Payload's form state and are checked again on the server.
 */
export const PageTextsField: ArrayFieldClientComponent = ({ field, path, schemaPath, permissions, readOnly }) => {
  const { rows, showError, errorMessage, disabled } = useField({ path, hasRows: true });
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
          <RenderFields
            fields={field.fields}
            parentPath={`${path}.${i}`}
            parentSchemaPath={schemaPath ?? field.name}
            parentIndexPath=""
            permissions={permissions === true ? true : permissions?.fields ?? {}}
            readOnly={readOnly || disabled}
            forceRender
          />
        </details>
      ))}
    </div>
  );
};

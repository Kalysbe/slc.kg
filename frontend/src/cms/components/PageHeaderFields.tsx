'use client';

import { FieldError, FieldLabel, useField, useFormFields, useTranslation } from '@payloadcms/ui';
import type { TextFieldClientComponent } from 'payload';
import { ImagePicker, usePageForm, usePickerTexts } from './ImagePicker.tsx';

const T = {
  ru: {
    view: 'Посмотреть на сайте', published: 'Откроется опубликованная версия, без несохранённых правок', hidden: 'Этой страницы нет на сайте',
    title: 'Крупный заголовок в шапке страницы', titleOnly: 'На этой странице нет шапки с заголовком: это название видно в админке и в поиске по сайту. Заголовок на самой странице меняется ниже, в текстах',
    own: 'Вернуть исходное фото', none: 'Фото нет: белый заголовок на светлом фоне почти не виден',
  },
  en: {
    view: 'View on the site', published: 'Opens the published version, without unsaved changes', hidden: 'This page is not on the site',
    title: 'The large title in the page header', titleOnly: 'This page has no header with a title: this name is seen in the admin panel and the site search. The title on the page itself is among the texts below',
    own: 'Back to the original photo', none: 'No photo: the white title is hardly visible on the light background',
  },
};
const useTexts = () => T[useTranslation().i18n.language === 'ru' ? 'ru' : 'en'];

export function ViewOnSite() {
  const form = usePageForm();
  const t = useTexts();
  if (!form) return null;
  if (!form.view) return <p className="image-value__note">{t.hidden}</p>;
  return (
    <div className="field-type view-on-site">
      <a className="image-pick" href={form.view} target="_blank" rel="noopener noreferrer">{t.view} ↗</a>
      <p className="image-value__note">{t.published}</p>
    </div>
  );
}

export function TitleNote() {
  const form = usePageForm();
  const t = useTexts();
  return form ? <div className="field-description">{form.header === null ? t.titleOnly : t.title}</div> : null;
}

/** Empty value: the page's own photo. */
export const HeaderPhotoField: TextFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, showError, errorMessage, disabled } = useField<string | null>({ path });
  const title = useFormFields(([fields]) => fields.title?.value as string | undefined);
  const form = usePageForm();
  const t = useTexts();
  const p = usePickerTexts();
  if (!form || form.header === null) return null;
  const url = value || form.header;
  return (
    <div className="field-type image-value">
      <FieldLabel label={field.label} path={path} />
      <FieldError path={path} showError={showError} message={errorMessage} />
      <div className="header-photo" style={url ? { backgroundImage: `url("${url}")` } : undefined}>
        {url ? <span>{title}</span> : t.none}
      </div>
      {!readOnly && !disabled && (
        <div>
          <ImagePicker images={form.images} current={url} button={url ? p.change : p.choose} onPick={(i) => setValue(i.url === form.header ? null : i.url)} />
          {value && <button type="button" className="image-pick" onClick={() => setValue(null)}>{t.own}</button>}
        </div>
      )}
    </div>
  );
};

'use client';

import { useEffect, useRef, useState } from 'react';
import { FieldError, useDocumentDrawer, useField, useFormFields, useTranslation } from '@payloadcms/ui';
import type { FormImage, PageForm } from '../pageForm.ts';
import { mediaToAttachment, siteMediaId, type MediaDoc } from '../mediaMapping.ts';

const T = {
  ru: {
    choose: 'Выбрать картинку', change: 'Заменить', upload: 'Загрузить новую', close: 'Закрыть', find: 'Найти по названию',
    missing: 'картинки нет — она была удалена ещё на старом сайте', loading: 'Загрузка…', failed: 'Не удалось загрузить список картинок. Обновите страницу',
    library: 'Медиатека', site: 'Картинки сайта', nothing: 'Ничего не найдено',
  },
  en: {
    choose: 'Choose an image', change: 'Replace', upload: 'Upload a new one', close: 'Close', find: 'Find by name',
    missing: 'no image: it was deleted on the old site', loading: 'Loading…', failed: 'The images could not be loaded. Reload the page',
    library: 'Media library', site: 'Images of the site', nothing: 'Nothing found',
  },
};
export const usePickerTexts = () => T[useTranslation().i18n.language === 'ru' ? 'ru' : 'en'];

/** One request per opened page, shared by all its rows. Uploads made in the form are added to it. */
let shared: { page: unknown; form: Promise<PageForm> } | null = null;
const listeners = new Set<() => void>();

function load(page: unknown): Promise<PageForm> {
  if (shared?.page !== page) {
    const form = fetch(`/cms-api/page-form/?page=${Number(page)}`, { credentials: 'same-origin' }).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<PageForm>;
    });
    form.catch(() => { if (shared?.form === form) shared = null; });
    shared = { page, form };
  }
  return shared!.form;
}

/** undefined: loading; null: failed. */
export function usePageForm(): PageForm | null | undefined {
  const page = useFormFields(([fields]) => fields.wpId?.value);
  const [form, setForm] = useState<PageForm | null>();
  useEffect(() => {
    if (!page) return;
    let live = true;
    const read = () => load(page).then((f) => { if (live) setForm(f); }, () => { if (live) setForm(null); });
    void read();
    listeners.add(read);
    return () => { live = false; listeners.delete(read); };
  }, [page]);
  // Another page was opened after this one: the list is asked for again.
  useEffect(() => () => { if (!listeners.size) shared = null; }, []);
  return form;
}

function addUpload(doc: MediaDoc): FormImage {
  const a = mediaToAttachment(doc);
  const url = `/wp-content/uploads/${a.file}`;
  const image = { id: String(siteMediaId(doc)), url, thumb: url, title: doc.alt, own: true };
  if (shared) {
    const { page, form } = shared;
    shared = { page, form: form.then((f) => ({ ...f, images: [image, ...f.images.filter((i) => i.id !== image.id)] })) };
    listeners.forEach((read) => read());
  }
  return image;
}

type PickerProps = { images: FormImage[]; current?: string; button: string; onPick: (image: FormImage) => void };

export function ImagePicker({ images, current, button, onPick }: PickerProps) {
  const t = usePickerTexts();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [UploadDrawer, , { openDrawer, closeDrawer }] = useDocumentDrawer({ collectionSlug: 'media' });

  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);
  const close = () => { dialog.current?.close(); setOpen(false); };
  const q = query.trim().toLowerCase();
  const found = images.filter((i) => !i.copy || current === i.id || current === i.url).filter((i) => !q || i.title.toLowerCase().includes(q) || i.url.toLowerCase().includes(q));
  const groups = [[t.library, found.filter((i) => i.own)], [t.site, found.filter((i) => !i.own)]] as const;

  return (
    <>
      <button type="button" className="image-pick" onClick={() => setOpen(true)}>{button}</button>
      <button type="button" className="image-pick" onClick={openDrawer}>{t.upload}</button>
      <UploadDrawer onSave={({ doc }) => { closeDrawer(); onPick(addUpload(doc as unknown as MediaDoc)); }} />
      {open && (
        <dialog ref={dialog} className="image-picker" aria-label={t.choose} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === dialog.current) close(); }}>
          <div className="image-picker__head">
            <strong>{t.choose}</strong>
            <input
              type="search" value={query} placeholder={t.find} aria-label={t.find} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }}
            />
            <button type="button" className="image-pick" onClick={close}>{t.close}</button>
          </div>
          <div className="image-picker__list">
            {!found.length && <p>{t.nothing}</p>}
            {groups.map(([name, list]) => list.length > 0 && (
              <section key={name}>
                <h4>{name}</h4>
                <div className="image-picker__grid">
                  {list.map((i) => (
                    <button key={i.url} type="button" title={i.title} aria-pressed={current === i.id || current === i.url} onClick={() => { onPick(i); close(); }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={i.thumb} alt="" loading="lazy" />
                      <span>{i.title}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </dialog>
      )}
    </>
  );
}

/** An image inside the page: its id is stored, the picture is shown. */
export function ImageValue({ path, readOnly }: { path: string; readOnly?: boolean }) {
  const { value, setValue, showError, errorMessage, disabled } = useField<string>({ path });
  const form = usePageForm();
  const t = usePickerTexts();
  if (!form) return <p className="image-value__note">{form === null ? t.failed : t.loading}</p>;
  const image = form.images.find((i) => i.id === value);
  return (
    <div className="field-type image-value">
      <FieldError path={path} showError={showError} message={errorMessage} />
      {image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={image.url} alt={image.title} />
        : <p className="image-value__note">{t.missing}</p>}
      {!readOnly && !disabled && <div><ImagePicker images={form.images.filter((i) => i.id)} current={value} button={image ? t.change : t.choose} onPick={(i) => setValue(i.id)} /></div>}
    </div>
  );
}

/** The image in the line of the list. */
export function RowImage({ value }: { value?: string }) {
  const form = usePageForm();
  const t = usePickerTexts();
  if (!form) return null;
  const image = form.images.find((i) => i.id === value);
  if (!image) return <em>{t.missing}</em>;
  // eslint-disable-next-line @next/next/no-img-element
  return <><img src={image.thumb} alt="" /> {image.title}</>;
}

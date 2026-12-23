'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react';
import { FieldError, FieldLabel, TextareaInput, useField, useFormFields, useTranslation } from '@payloadcms/ui';
import type { CodeFieldClientComponent, StaticLabel } from 'payload';
import { wpautop } from '../../components/bb/engine/formatting.ts';
import { ImageValue } from './ImagePicker.tsx';
import { editedHtml, hasBlocks, hasMarkup, isPassive, layoutIntact, LINK, pastedHtml } from './htmlEditing.ts';

const T = {
  ru: {
    visual: 'Визуально', html: 'HTML', bold: 'Жирный (Ctrl+B)', italic: 'Курсив (Ctrl+I)', underline: 'Подчёркнутый (Ctrl+U)',
    link: 'Ссылка', bullets: 'Список', numbers: 'Нумерованный список', undo: 'Отменить (Ctrl+Z)', redo: 'Вернуть (Ctrl+Y)',
    address: 'https://… или /ru/страница/', apply: 'Готово', unlink: 'Убрать ссылку',
    select: 'Сначала выделите текст, который станет ссылкой',
    badLink: 'Адрес начинается с https://, /, #, mailto: или tel:',
    layout: 'Этот блок — часть вёрстки страницы, удалить его нельзя. Текст возвращён',
    active: 'В тексте есть код, который нельзя показать визуально',
  },
  en: {
    visual: 'Visual', html: 'HTML', bold: 'Bold (Ctrl+B)', italic: 'Italic (Ctrl+I)', underline: 'Underline (Ctrl+U)',
    link: 'Link', bullets: 'List', numbers: 'Numbered list', undo: 'Undo (Ctrl+Z)', redo: 'Redo (Ctrl+Y)',
    address: 'https://… or /en/page/', apply: 'Done', unlink: 'Remove the link',
    select: 'First select the text to link',
    badLink: 'An address starts with https://, /, #, mailto: or tel:',
    layout: 'This block is part of the page layout and cannot be deleted. The text was restored',
    active: 'The text contains code that cannot be shown visually',
  },
};

type Props = {
  path: string;
  label: StaticLabel;
  readOnly?: boolean;
  /** The page's own version of the text, whose classes and containers are kept. Default: the text as opened. */
  original?: string;
  /** Visual even when the text has no markup yet. */
  always?: boolean;
  /** The site turns line breaks of this text into paragraphs (wpautop): show them so. */
  autop?: boolean;
};

const never = () => () => {};

/** The text is examined with the browser's own HTML parser, so nothing is rendered on the server. */
export function HtmlField(props: Props) {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? <Field {...props} /> : null;
}

function Field({ path, label, readOnly, original, always, autop }: Props) {
  const { value, setValue, initialValue, showError, errorMessage, disabled } = useField<string>({ path });
  const { i18n } = useTranslation();
  const t = T[i18n.language === 'ru' ? 'ru' : 'en'];
  const text = value ?? '';
  const base = original || (typeof initialValue === 'string' ? initialValue : '');
  const locked = Boolean(readOnly || disabled);
  // Decided by the text as opened, so that typing "<" does not switch editors.
  const [rich] = useState(() => always || hasMarkup(text) || hasMarkup(base));
  const [mode, setMode] = useState<'visual' | 'html'>(() => (rich && isPassive(text) ? 'visual' : 'html'));
  const [note, setNote] = useState('');

  const show = (next: 'visual' | 'html') => {
    if (next === 'visual' && !isPassive(text)) return setNote(t.active);
    setNote('');
    setMode(next);
  };

  if (!rich) {
    return <TextareaInput path={path} label={label} value={text} rows={2} readOnly={locked} showError={showError} Error={<FieldError path={path} showError={showError} message={errorMessage} />} onChange={(e) => setValue(e.target.value)} />;
  }
  return (
    <div className={`field-type html-field${showError ? ' error' : ''}`}>
      <div className="html-field__head">
        <FieldLabel label={label} path={path} />
        <div className="html-field__modes" role="group">
          {(['visual', 'html'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => show(m)}>{t[m]}</button>
          ))}
        </div>
      </div>
      <FieldError path={path} showError={showError} message={errorMessage} />
      {mode === 'visual' ? (
        <Visual value={text} base={base} always={always} autop={autop} locked={locked} t={t} onChange={setValue} onNote={setNote} />
      ) : (
        <TextareaInput path={path} value={text} rows={8} readOnly={locked} onChange={(e) => setValue(e.target.value)} />
      )}
      {note && <p className="html-field__note" role="status">{note}</p>}
    </div>
  );
}

type VisualProps = { value: string; base: string; always?: boolean; autop?: boolean; locked: boolean; t: (typeof T)['ru']; onChange: (v: string) => void; onNote: (s: string) => void };

function Visual({ value, base, always, autop, locked, t, onChange, onNote }: VisualProps) {
  const box = useRef<HTMLDivElement>(null);
  /** The value as it came, and how the box reads it back untouched. */
  const opened = useRef({ value: '', clean: '' });
  /** The value the box shows; null: none yet. */
  const shown = useRef<string | null>(null);
  const lastGood = useRef('');
  const range = useRef<Range | null>(null);
  const [blocks, setBlocks] = useState(false);
  const [link, setLink] = useState<{ url: string; existing: boolean } | null>(null);

  // The box is the browser's while typing; it is filled only when the value comes from elsewhere.
  useEffect(() => {
    const el = box.current!;
    if (shown.current === value || !isPassive(value)) return;
    el.innerHTML = (autop ? wpautop(value) : value) || (always ? '<p><br></p>' : '');
    opened.current = { value, clean: editedHtml(el, base) };
    shown.current = value;
    lastGood.current = el.innerHTML;
    setBlocks(Boolean(always) || hasBlocks(el));
  }, [value, base, always, autop]);

  const changed = () => {
    const el = box.current!;
    if (!layoutIntact(el, base)) {
      el.innerHTML = lastGood.current;
      onNote(t.layout);
      return;
    }
    const html = editedHtml(el, base);
    onNote('');
    lastGood.current = el.innerHTML;
    // Back to the text as it came: exactly that text, not the browser's spelling of it.
    shown.current = html === opened.current.clean ? opened.current.value : html;
    onChange(shown.current);
  };

  const run = (command: string, arg?: string) => {
    box.current!.focus();
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand('defaultParagraphSeparator', false, 'p');
    document.execCommand(command, false, arg);
  };

  const current = () => {
    const s = window.getSelection();
    return s?.rangeCount && box.current!.contains(s.anchorNode) ? s.getRangeAt(0) : null;
  };
  const closest = (selector: string) => {
    const n = current()?.startContainer;
    const el = n instanceof Element ? n : n?.parentElement;
    const found = el?.closest(selector);
    return found && found !== box.current && box.current!.contains(found) ? found : null;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    // In a line of prose, or directly in a container of the layout, a new paragraph would break the layout.
    const inBlock = closest('p,li,h1,h2,h3,h4,h5,h6');
    const paragraph = !e.shiftKey && (inBlock || (blocks && !closest('div,section,aside,td,th')));
    run(paragraph ? 'insertParagraph' : 'insertLineBreak');
  };

  const openLink = () => {
    const a = closest('a');
    const r = current();
    if (!a && (!r || r.collapsed)) return onNote(t.select);
    onNote('');
    range.current = r!.cloneRange();
    if (a) range.current.selectNodeContents(a);
    setLink({ url: a?.getAttribute('href') ?? '', existing: Boolean(a) });
  };
  const applyLink = (url: string | null) => {
    if (url !== null && !LINK.test(url.trim())) return onNote(t.badLink);
    onNote('');
    setLink(null);
    box.current!.focus();
    const s = window.getSelection()!;
    s.removeAllRanges();
    s.addRange(range.current!);
    if (url === null) run('unlink');
    else run('createLink', url.trim());
  };

  // mousedown would take the selection away from the text.
  const hold = (e: MouseEvent) => e.preventDefault();
  const button = (title: string, face: React.ReactNode, action: () => void) => (
    <button type="button" title={title} aria-label={title} disabled={locked} onMouseDown={hold} onClick={action}>{face}</button>
  );

  return (
    <div className="html-field__editor">
      <div className="html-field__bar" role="toolbar">
        {button(t.bold, <b>Ж</b>, () => run('bold'))}
        {button(t.italic, <i>К</i>, () => run('italic'))}
        {button(t.underline, <u>Ч</u>, () => run('underline'))}
        {button(t.link, '🔗', openLink)}
        {blocks && button(t.bullets, '•—', () => run('insertUnorderedList'))}
        {blocks && button(t.numbers, '1.', () => run('insertOrderedList'))}
        {button(t.undo, '↶', () => run('undo'))}
        {button(t.redo, '↷', () => run('redo'))}
      </div>
      {link && (
        <div className="html-field__link">
          <input
            type="text" autoFocus value={link.url} placeholder={t.address} aria-label={t.link}
            onChange={(e) => setLink({ ...link, url: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); applyLink(link.url); }
              if (e.key === 'Escape') setLink(null);
            }}
          />
          <button type="button" onClick={() => applyLink(link.url)}>{t.apply}</button>
          {link.existing && <button type="button" onClick={() => applyLink(null)}>{t.unlink}</button>}
        </div>
      )}
      <div
        ref={box} className="html-field__text" role="textbox" aria-multiline="true" contentEditable={!locked} suppressContentEditableWarning
        onInput={changed}
        onKeyDown={onKeyDown}
        onPaste={(e) => {
          e.preventDefault();
          const inItem = closest('li,h1,h2,h3,h4,h5,h6');
          run('insertHTML', pastedHtml(e.clipboardData.getData('text/html'), e.clipboardData.getData('text/plain'), blocks && !inItem));
        }}
        onDrop={(e) => e.preventDefault()}
      />
    </div>
  );
}

/** One value of "Page texts": the page's own version of it is in the same row. */
export function PageTextValue({ path, label, readOnly }: { path: string; label: StaticLabel; readOnly?: boolean }) {
  const original = useFormFields(([fields]) => fields[`${path}.original`]?.value as string | undefined);
  // Text blocks go through wpautop, attributes of other elements do not (engine/content.tsx).
  const place = useFormFields(([fields]) => fields[`${path}.path`]?.value as string | undefined);
  const kind = useFormFields(([fields]) => fields[`${path}.kind`]?.value as string | undefined);
  if (kind === 'image') return <ImageValue path={`${path}.value`} readOnly={readOnly} />;
  return <HtmlField path={`${path}.value`} label={label} original={original} readOnly={readOnly} autop={!place?.includes('.atts.')} />;
}

/** The text of a page without page builder blocks. */
export const PageBodyField: CodeFieldClientComponent = ({ field, path, readOnly }) => <HtmlField path={path} label={field.label as StaticLabel} readOnly={readOnly} always autop />;

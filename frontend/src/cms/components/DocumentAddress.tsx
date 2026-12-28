'use client';

import { useState } from 'react';
import { useDocumentInfo, useTranslation } from '@payloadcms/ui';

/** The document's address on the site, to be used as a link. */
export function DocumentAddress() {
  const en = useTranslation().i18n.language === 'en';
  const { savedDocumentData } = useDocumentInfo();
  const [copied, setCopied] = useState(false);
  const filename = savedDocumentData?.filename as string | undefined;
  if (!filename) return <p className="glk-note">{en ? 'The address appears after saving.' : 'Адрес документа появится после сохранения.'}</p>;
  const url = `/wp-content/uploads/cms/documents/${filename}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {} // the address is on the screen and can be selected by hand
  };
  return (
    <div className="field-type">
      <div className="field-label">{en ? 'Address on the site' : 'Адрес на сайте'}</div>
      <code className="glk-address">{url}</code>
      <div>
        <button type="button" className="image-pick" onClick={copy}>{copied ? (en ? 'Copied' : 'Скопировано') : (en ? 'Copy the address' : 'Скопировать адрес')}</button>
        <a className="image-pick" href={url} target="_blank" rel="noreferrer">{en ? 'Open ↗' : 'Открыть ↗'}</a>
      </div>
    </div>
  );
}

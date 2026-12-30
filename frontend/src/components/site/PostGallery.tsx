'use client';

import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react';

export type GalleryPhoto = { src: string; full: string; thumb: string; alt: string };
type Text = { of: string; prev: string; next: string; open: string; close: string; photo: string };

const Icon = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/* eslint-disable @next/next/no-img-element */

/** Photos inside a text: one large, arrows, a counter, full screen, thumbnails below. */
export default function PostGallery({ photos, text }: { photos: GalleryPhoto[]; text: Text }) {
  const [current, setCurrent] = useState(0);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const touch = useRef<number | null>(null);
  const many = photos.length > 1;
  const go = (step: number) => setCurrent((i) => (i + step + photos.length) % photos.length);
  const photo = photos[current];

  const onKeyDown = (e: KeyboardEvent) => {
    if (!many || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    go(e.key === 'ArrowLeft' ? -1 : 1);
  };
  const onTouchEnd = (e: TouchEvent) => {
    const moved = touch.current === null ? 0 : e.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (many && Math.abs(moved) > 40) go(moved > 0 ? -1 : 1);
  };

  const stage = (full: boolean) => (
    <div className="slc-gallery__stage" onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={onTouchEnd}>
      <img className="slc-gallery__blur" src={photo.thumb} alt="" aria-hidden="true" loading="lazy" />
      <img className="slc-gallery__photo" src={full ? photo.full : photo.src} alt={photo.alt} loading="lazy" />
      {many && (
        <>
          <button type="button" className="slc-gallery__arrow slc-gallery__arrow--prev" aria-label={text.prev} onClick={() => go(-1)}><Icon d="M15 5l-7 7 7 7" /></button>
          <button type="button" className="slc-gallery__arrow slc-gallery__arrow--next" aria-label={text.next} onClick={() => go(1)}><Icon d="M9 5l7 7-7 7" /></button>
          <span className="slc-gallery__count" aria-live="polite">{`${current + 1} ${text.of} ${photos.length}`}</span>
        </>
      )}
      {full ? (
        <button type="button" className="slc-gallery__zoom" aria-label={text.close} onClick={() => dialog.current?.close()}><Icon d="M6 6l12 12M18 6L6 18" /></button>
      ) : (
        <button type="button" className="slc-gallery__zoom" aria-label={text.open} onClick={() => { setOpen(true); dialog.current?.showModal(); }}><Icon d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></button>
      )}
    </div>
  );

  return (
    <div className="slc-gallery" onKeyDown={onKeyDown}>
      {stage(false)}
      {many && (
        <div className="slc-gallery__thumbs">
          {photos.map((p, i) => (
            <button key={i} type="button" aria-label={`${text.photo} ${i + 1}`} aria-current={i === current} onClick={() => setCurrent(i)}>
              <img src={p.thumb} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {/* The large files are loaded only when asked for. */}
      <dialog ref={dialog} aria-label={text.open} onClose={() => setOpen(false)}>{open && stage(true)}</dialog>
    </div>
  );
}

'use client';

import { useState } from 'react';

/** Nothing is asked from YouTube until the visitor presses play. */
export default function PostVideo({ id, title, play }: { id: string; title: string; play: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="slc-video">
      {playing ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label={`${play}: ${title}`}>
          <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="36" fill="#ca9e67" /><path d="M29 22l24 14-24 14z" fill="#fff" /></svg>
          <span>{title}</span>
        </button>
      )}
    </div>
  );
}

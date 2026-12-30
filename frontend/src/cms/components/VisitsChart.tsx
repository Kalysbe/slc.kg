'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { DayPoint } from '../analytics/types.ts';
import { dayLabel, niceTicks, num } from '../analytics/format.ts';

const HEIGHT = 260;
const PAD = { top: 12, right: 12, bottom: 28, left: 48 };

/** Views and visitors by day: two lines on one axis, a crosshair for reading a day, the same numbers as a table below. */
export function VisitsChart({ series, en, table = true }: { series: DayPoint[]; en: boolean; table?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const lines = [
    { key: 'views' as const, label: en ? 'Page views' : 'Просмотры' },
    { key: 'visitors' as const, label: en ? 'Visitors' : 'Посетители' },
  ];
  const lang = en ? 'en' : 'ru';
  const last = series.length - 1;
  const ticks = niceTicks(Math.max(...series.map((d) => d.views), 0));
  const plot = { w: Math.max(width - PAD.left - PAD.right, 1), h: HEIGHT - PAD.top - PAD.bottom };
  const x = (i: number) => PAD.left + (last > 0 ? (i / last) * plot.w : plot.w / 2);
  const y = (v: number) => PAD.top + plot.h - (v / ticks[ticks.length - 1]) * plot.h;
  // Evenly spaced dates, counted back from today.
  const every = Math.max(1, Math.ceil(series.length / Math.max(2, Math.floor(plot.w / 80))));
  const dayTicks = series.map((_, i) => i).filter((i) => (last - i) % every === 0);

  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left;
    setAt(Math.min(last, Math.max(0, Math.round((px / plot.w) * last))));
  };
  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? last) - 1, ArrowRight: (at ?? last) + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.min(last, Math.max(0, to)));
  };
  const point = at === null ? null : series[at];

  return (
    <div className="glk-chart">
      <div className="glk-legend">
        {lines.map((l) => <span key={l.key}><i className={`glk-key glk-key--${l.key}`} />{l.label}</span>)}
      </div>
      <div className="glk-chart__plot" ref={box} style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            width={width} height={HEIGHT} role="img" tabIndex={0}
            aria-label={en ? 'Page views and visitors by day. Use the left and right arrow keys to read the days.' : 'Просмотры и посетители по дням. Дни переключаются стрелками влево и вправо.'}
            onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setAt(null)}
            onKeyDown={onKey} onFocus={() => setAt((v) => v ?? last)} onBlur={() => setAt(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line className="glk-grid" x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} />
                <text className="glk-tick" x={PAD.left - 8} y={y(t)} dy="0.35em" textAnchor="end">{num(t, lang)}</text>
              </g>
            ))}
            {dayTicks.map((i) => (
              <text key={i} className="glk-tick" x={x(i)} y={HEIGHT - 6} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}>{dayLabel(series[i].day, lang)}</text>
            ))}
            <path className="glk-area" d={`M${x(0)} ${y(0)}${series.map((d, i) => `L${x(i)} ${y(d.views)}`).join('')}L${x(last)} ${y(0)}Z`} />
            {lines.map((l) => <polyline key={l.key} className={`glk-line glk-line--${l.key}`} points={series.map((d, i) => `${x(i)},${y(d[l.key])}`).join(' ')} />)}
            {point && at !== null && (
              <g>
                <line className="glk-crosshair" x1={x(at)} x2={x(at)} y1={PAD.top} y2={PAD.top + plot.h} />
                {lines.map((l) => <circle key={l.key} className={`glk-dot glk-dot--${l.key}`} cx={x(at)} cy={y(point[l.key])} r={5} />)}
              </g>
            )}
          </svg>
        )}
        {point && at !== null && (
          <div className="glk-tooltip" role="status" style={x(at) > width / 2 ? { right: width - x(at) + 12 } : { left: x(at) + 12 }}>
            <div>{dayLabel(point.day, lang, true)}</div>
            {lines.map((l) => <div key={l.key}><i className={`glk-key glk-key--${l.key}`} /><strong>{num(point[l.key], lang)}</strong> {l.label.toLowerCase()}</div>)}
          </div>
        )}
      </div>
      {table && (
        <details className="glk-details">
          <summary>{en ? 'Show as a table' : 'Показать таблицей'}</summary>
          <div className="glk-details__scroll">
            <table className="glk-table">
              <thead><tr><th>{en ? 'Day' : 'День'}</th>{lines.map((l) => <th key={l.key}>{l.label}</th>)}</tr></thead>
              <tbody>{[...series].reverse().map((d) => <tr key={d.day}><td>{dayLabel(d.day, lang, true)}</td><td>{num(d.views, lang)}</td><td>{num(d.visitors, lang)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

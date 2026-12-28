/** A chart from figures typed in the admin panel. Plain HTML: text stays readable on a phone, every value is written out. */
import type { ChartData, ChartRow } from '@/cms/blockMarks';
import type { Lang } from '@/content/types';

const COLORS = ['#2456b8', '#c08a43'];

export default function PostChart({ data, lang }: { data: ChartData; lang: Lang }) {
  const two = data.rows.some((r) => r.value2 !== undefined);
  const series = two ? [0, 1] : [0];
  const valueOf = (r: ChartRow, s: number) => (s ? r.value2 : r.value);
  const all = data.rows.flatMap((r) => series.map((s) => valueOf(r, s))).filter((v) => v !== undefined);
  const max = Math.max(...all) || 1;
  const number = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: 2 });
  const sign = /^[%‰°]/.test(data.unit ?? '');
  // Beside every value where there is room; above narrow columns and points, once.
  const once = data.type !== 'bars' && data.unit && !sign ? data.unit : undefined;
  const unit = !data.unit || once ? '' : sign ? data.unit : `\u00a0${data.unit}`;
  const label = (r: ChartRow, s: number) => (s === 0 && r.text ? r.text : `${number.format(valueOf(r, s)!)}${unit}`);

  const bars = () => (
    <div className="slc-chart__bars">
      {data.rows.map((r, i) => (
        <div key={i} className="slc-chart__row">
          <div className="slc-chart__label">
            {r.label}
            {r.note && <small>{r.note}</small>}
          </div>
          <div className="slc-chart__tracks">
            {series.map((s) => valueOf(r, s) !== undefined && (
              <div key={s} className="slc-chart__track">
                <i style={{ width: `calc((100% - 7em) * ${valueOf(r, s)! / max})`, background: COLORS[s] }} />
                <b>{label(r, s)}</b>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const axis = (r: ChartRow) => (
    <span className="slc-chart__label">
      {r.label}
      {r.note && <small>{r.note}</small>}
    </span>
  );
  // Wide data scrolls inside the chart, not the page.
  const wide = { minWidth: data.rows.length * (two ? 104 : 64) };

  const columns = () => (
    <div className="slc-chart__scroll">
      <div className="slc-chart__columns" style={wide}>
        {data.rows.map((r, i) => (
          <div key={i} className="slc-chart__column">
            <div className="slc-chart__stand">
              {series.map((s) => valueOf(r, s) !== undefined && (
                <span key={s}>
                  <b>{label(r, s)}</b>
                  <i style={{ height: (valueOf(r, s)! / max) * 190, background: COLORS[s] }} />
                </span>
              ))}
            </div>
            {axis(r)}
          </div>
        ))}
      </div>
    </div>
  );

  const line = () => {
    const min = Math.min(...all);
    // From zero, unless the changes would then be too small to see.
    const from = min > max / 2 ? Math.max(0, min - (max - min) * 0.4) : 0;
    const x = (i: number) => ((i + 0.5) / data.rows.length) * 100;
    const y = (v: number) => (max === from ? 50 : 100 - ((v - from) / (max - from)) * 100);
    return (
      <div className="slc-chart__scroll">
        <div style={wide}>
          <div className="slc-chart__plot">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              {series.map((s) => (
                <polyline key={s} fill="none" stroke={COLORS[s]} strokeWidth="2.5" vectorEffect="non-scaling-stroke" points={data.rows.flatMap((r, i) => (valueOf(r, s) === undefined ? [] : [`${x(i)},${y(valueOf(r, s)!)}`])).join(' ')} />
              ))}
            </svg>
            {data.rows.flatMap((r, i) => series.map((s) => {
              const v = valueOf(r, s);
              if (v === undefined) return null;
              const other = valueOf(r, 1 - s);
              const below = two && other !== undefined && (v < other || (v === other && s === 1));
              return <span key={`${i}-${s}`} className={`slc-chart__point${below ? ' slc-chart__point--below' : ''}`} style={{ left: `${x(i)}%`, top: `${y(v)}%`, color: COLORS[s] }}><b>{label(r, s)}</b></span>;
            }))}
          </div>
          <div className="slc-chart__axis">{data.rows.map((r, i) => <span key={i}>{axis(r)}</span>)}</div>
        </div>
      </div>
    );
  };

  return (
    <figure className="slc-chart">
      <figcaption>
        <strong>{data.title}</strong>
        {(data.subtitle || once) && <span>{[data.subtitle, once].filter(Boolean).join(', ')}</span>}
      </figcaption>
      {two && data.names && (
        <div className="slc-chart__legend">
          {data.names.map((n, s) => <span key={s}><i style={{ background: COLORS[s] }} />{n}</span>)}
        </div>
      )}
      {data.type === 'columns' ? columns() : data.type === 'line' ? line() : bars()}
      {data.source && <p className="slc-chart__source">{data.source}</p>}
    </figure>
  );
}

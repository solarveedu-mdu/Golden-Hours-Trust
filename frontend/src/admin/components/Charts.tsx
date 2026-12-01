import { memo, useState } from 'react';
import { cn } from '@/utils';

/**
 * Lightweight, dependency-free SVG charts (keeps the admin bundle small).
 * All charts scale via viewBox and expose an accessible text summary.
 */

const fmtShort = (n: number) =>
  n >= 1e7 ? `${(n / 1e7).toFixed(1)}Cr` : n >= 1e5 ? `${(n / 1e5).toFixed(1)}L` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(Math.round(n));
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' });

export const BarChart = memo(function BarChart({ data, valueLabel = (v: number) => `₹${v.toLocaleString('en-IN')}` }: { data: { month: string; total: number; count: number }[]; valueLabel?: (v: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640;
  const H = 240;
  const pad = { l: 44, r: 8, t: 16, b: 28 };
  const max = Math.max(...data.map((d) => d.total), 1);
  const bw = (W - pad.l - pad.r) / data.length;
  const ticks = [0, 0.5, 1].map((t) => t * max);
  const total = data.reduce((s, d) => s + d.total, 0);

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Monthly donations chart. Total ${valueLabel(total)} over ${data.length} months.`}>
        {ticks.map((t, i) => {
          const y = pad.t + (H - pad.t - pad.b) * (1 - t / max);
          return (
            <g key={i}>
              <line x1={pad.l} x2={W - pad.r} y1={y} y2={y} stroke="#123B2A" strokeOpacity="0.07" />
              <text x={pad.l - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#5f625d">
                {fmtShort(t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = ((H - pad.t - pad.b) * d.total) / max;
          const x = pad.l + i * bw + bw * 0.18;
          const y = H - pad.b - h;
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              <rect x={x} y={y} width={bw * 0.64} height={Math.max(h, d.total ? 2 : 0)} rx="5" fill={hover === i ? '#D4AF65' : '#176B4D'} className="transition-colors" />
              <text x={x + bw * 0.32} y={H - 8} textAnchor="middle" fontSize="11" fill="#5f625d">
                {monthLabel(d.month)}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 h-5 text-center text-xs text-muted" aria-live="polite">
        {hover !== null && data[hover] ? `${new Date(`${data[hover].month}-01`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}: ${valueLabel(data[hover].total)} · ${data[hover].count} donations` : 'Hover a bar for details'}
      </figcaption>
    </figure>
  );
});

export const TrendChart = memo(function TrendChart({ data }: { data: { month: string; total: number }[] }) {
  const W = 640;
  const H = 200;
  const pad = 20;
  let run = 0;
  const cum = data.map((d) => (run += d.total));
  const max = Math.max(...cum, 1);
  const pts = cum.map((v, i) => [pad + (i * (W - pad * 2)) / Math.max(data.length - 1, 1), H - pad - ((H - pad * 2) * v) / max] as const);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts.at(-1)![0]},${H - pad} L${pts[0]![0]},${H - pad} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Cumulative donations trend, reaching ₹${run.toLocaleString('en-IN')}.`}>
      <defs>
        <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#D4AF65" stopOpacity="0.35" />
          <stop offset="1" stopColor="#D4AF65" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#trend-fill)" />
      <path d={line} fill="none" stroke="#B8933F" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r="3.5" fill="#fff" stroke="#B8933F" strokeWidth="2">
          <title>{`${data[i]!.month}: ₹${cum[i]!.toLocaleString('en-IN')} cumulative`}</title>
        </circle>
      ))}
    </svg>
  );
});

const PALETTE = ['#123B2A', '#176B4D', '#D4AF65', '#E8D5A5', '#24614A', '#8A6A24', '#5F625D', '#B8933F'];

export const DonutChart = memo(function DonutChart({ data, format = String }: { data: { label: string; value: number }[]; format?: (n: number) => string }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const R = 70;
  const C = 2 * Math.PI * R;
  let offset = 0;
  if (!total) return <p className="py-10 text-center text-sm text-muted">No data yet.</p>;
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <svg viewBox="0 0 200 200" className="h-40 w-40 shrink-0 -rotate-90" role="img" aria-label={data.map((d) => `${d.label}: ${format(d.value)}`).join(', ')}>
        <circle cx="100" cy="100" r={R} fill="none" stroke="#F1EBDD" strokeWidth="26" />
        {data.map((d, i) => {
          const len = (d.value / total) * C;
          const el = <circle key={d.label} cx="100" cy="100" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="26" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />;
          offset += len;
          return el;
        })}
      </svg>
      <ul className="w-full space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
              <span className="truncate">{d.label}</span>
            </span>
            <span className={cn('shrink-0 font-semibold text-forest')}>
              {format(d.value)} <span className="font-normal text-muted">({Math.round((d.value / total) * 100)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
});

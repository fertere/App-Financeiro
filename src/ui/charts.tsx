// Gráficos simples em SVG próprio (sem biblioteca). Cores vêm de tokens CSS (--series-N), com valores
// próprios para claro e escuro. Toque/hover num elemento mostra o valor; a legenda traz os números.
import { useState } from 'react';
import type { CategorySlice, SavingsPoint } from '../core/insights';
import { monthLabel } from '../core/months';
import { useBRL } from './components';

const SERIES = 5;
const color = (i: number, other?: boolean) => (other ? 'var(--series-other)' : `var(--series-${(i % SERIES) + 1})`);

/** Rosca de gastos por categoria, com legenda e valor no centro. */
export function Donut({ slices, total }: { slices: CategorySlice[]; total: number }) {
  const fmt = useBRL();
  const [sel, setSel] = useState<number | null>(null);
  const R = 52;
  const C = 2 * Math.PI * R;
  const gap = slices.length > 1 ? 2.5 : 0; // separação entre fatias, na cor da superfície
  let acc = 0;
  const cur = sel !== null ? slices[sel] : null;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" role="img" aria-label="Gastos por categoria">
        <circle cx="70" cy="70" r={R} fill="none" stroke="var(--line)" strokeWidth="16" />
        {slices.map((s, i) => {
          const len = s.share * C;
          const dash = `${Math.max(0, len - gap)} ${C}`;
          const off = -acc;
          acc += len;
          return (
            <circle
              key={s.category}
              cx="70"
              cy="70"
              r={R}
              fill="none"
              stroke={color(i, s.other)}
              strokeWidth={sel === i ? 20 : 16}
              strokeDasharray={dash}
              strokeDashoffset={off}
              transform="rotate(-90 70 70)"
              className="donut-seg"
              onClick={() => setSel(sel === i ? null : i)}
              onMouseEnter={() => setSel(i)}
              onMouseLeave={() => setSel(null)}
            />
          );
        })}
        <text x="70" y="64" textAnchor="middle" className="donut-cap">{cur ? cur.category : 'Total'}</text>
        <text x="70" y="84" textAnchor="middle" className="donut-val">{fmt(cur ? cur.value : total)}</text>
      </svg>
      <ul className="legend">
        {slices.map((s, i) => (
          <li key={s.category} className={sel === i ? 'on' : ''} onClick={() => setSel(sel === i ? null : i)}>
            <i style={{ background: color(i, s.other) }} />
            <span className="grow">{s.category}</span>
            <span className="muted small">{Math.round(s.share * 100)}%</span>
            <b className="num">{fmt(s.value)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarDatum {
  label: string;
  a: number;
  b?: number;
}

/** Barras verticais por mês (sobra), uma ou duas séries (cenários). Negativos descem do zero. */
export function Bars({ data, names }: { data: BarDatum[]; names: [string, string?] }) {
  const fmt = useBRL();
  const [sel, setSel] = useState<number | null>(null);
  const two = data.some((d) => d.b !== undefined) && names[1] !== undefined;
  const vals = data.flatMap((d) => (two ? [d.a, d.b ?? 0] : [d.a]));
  const max = Math.max(0, ...vals);
  const min = Math.min(0, ...vals);
  const span = max - min || 1;
  const W = 320;
  const H = 150;
  const top = 6;
  const plotH = H - top - 18;
  const y = (v: number) => top + ((max - v) / span) * plotH;
  const zero = y(0);
  const slot = W / data.length;
  const bw = two ? Math.min(9, slot / 2 - 2) : Math.min(14, slot - 6);
  const bar = (v: number, x: number, fill: string) => {
    const h = Math.max(1, Math.abs(y(v) - zero));
    const yy = v >= 0 ? zero - h : zero;
    const r = Math.min(3, bw / 2, h);
    // Cantos arredondados só na ponta (longe do zero).
    const d =
      v >= 0
        ? `M${x},${zero} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${zero} Z`
        : `M${x},${zero} V${yy + h - r} Q${x},${yy + h} ${x + r},${yy + h} H${x + bw - r} Q${x + bw},${yy + h} ${x + bw},${yy + h - r} V${zero} Z`;
    return <path d={d} fill={v < 0 ? 'var(--neg)' : fill} />;
  };
  const cur = sel !== null ? data[sel] : null;
  return (
    <div className="bars">
      <div className="bars-head">
        {two ? (
          <div className="legend inline-legend">
            <span><i style={{ background: 'var(--series-1)' }} />{names[0]}</span>
            <span><i style={{ background: 'var(--series-2)' }} />{names[1]}</span>
          </div>
        ) : (
          <span className="muted small">{names[0]}</span>
        )}
        <span className="small bars-sel">
          {cur ? (
            <>
              <b>{cur.label}</b> {fmt(cur.a)}
              {two && cur.b !== undefined && <> · {fmt(cur.b)}</>}
            </>
          ) : (
            <span className="muted">Toque numa barra</span>
          )}
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Sobra por mês">
        <line x1="0" x2={W} y1={zero} y2={zero} className="axis" />
        {data.map((d, i) => {
          const cx = i * slot + slot / 2;
          return (
            <g key={d.label} className={sel !== null && sel !== i ? 'dim' : ''}>
              {two ? (
                <>
                  {bar(d.a, cx - bw - 1, 'var(--series-1)')}
                  {d.b !== undefined && bar(d.b, cx + 1, 'var(--series-2)')}
                </>
              ) : (
                bar(d.a, cx - bw / 2, 'var(--series-1)')
              )}
              <text x={cx} y={H - 4} textAnchor="middle" className="tick">{d.label}</text>
              <rect
                x={i * slot}
                y={0}
                width={slot}
                height={H}
                fill="transparent"
                onClick={() => setSel(sel === i ? null : i)}
                onMouseEnter={() => setSel(i)}
                onMouseLeave={() => setSel(null)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Linha do saldo guardado: trecho informado contínuo, projeção tracejada. */
export function SavingsLine({ points, format, label = 'Saldo guardado: informado e projetado', realLabel = 'Informado' }: { points: SavingsPoint[]; format?: (v: number) => string; label?: string; realLabel?: string }) {
  const brl = useBRL();
  const fmt = format ?? brl;
  const [sel, setSel] = useState<number | null>(null);
  if (points.length < 2) return null;
  const W = 320;
  const H = 90;
  const pad = 8;
  const vals = points.map((p) => p.value);
  const max = Math.max(...vals);
  const min = Math.min(...vals);
  const span = max - min || 1;
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - 2 * pad);
  const y = (v: number) => pad + ((max - v) / span) * (H - 2 * pad - 14);
  const path = (from: number, to: number) =>
    points
      .slice(from, to + 1)
      .map((p, k) => `${k ? 'L' : 'M'}${x(from + k).toFixed(1)},${y(p.value).toFixed(1)}`)
      .join(' ');
  const lastReal = points.reduce((acc, p, i) => (p.projected ? acc : i), 0);
  const i = sel ?? points.length - 1;
  const p = points[i];
  return (
    <div className="spark">
      <div className="spark-head small">
        <span className="muted">{p.projected ? 'Projeção' : realLabel} · {monthLabel(p.month)}</span>
        <b className="num">{fmt(p.value)}</b>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <path d={`${path(0, points.length - 1)} L${x(points.length - 1)},${H - 14} L${x(0)},${H - 14} Z`} className="spark-area" />
        {lastReal > 0 && <path d={path(0, lastReal)} className="spark-line" />}
        <path d={path(lastReal, points.length - 1)} className="spark-line projected" />
        <circle cx={x(i)} cy={y(p.value)} r="4.5" className="spark-dot" />
        {points.map((pt, k) => (
          <g key={pt.month}>
            {(k === 0 || k === points.length - 1 || k === lastReal) && (
              <text x={x(k)} y={H - 2} textAnchor={k === 0 ? 'start' : k === points.length - 1 ? 'end' : 'middle'} className="tick">
                {monthLabel(pt.month)}
              </text>
            )}
            <rect
              x={x(k) - (W - 2 * pad) / (points.length - 1) / 2}
              y={0}
              width={(W - 2 * pad) / (points.length - 1)}
              height={H}
              fill="transparent"
              onClick={() => setSel(sel === k ? null : k)}
              onMouseEnter={() => setSel(k)}
              onMouseLeave={() => setSel(null)}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

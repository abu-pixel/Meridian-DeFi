import { useMemo, useState } from 'react';
import type { CompareProtocolData } from '../types/defi';
import { formatDate, formatPct, formatUsd } from '../lib/format';

interface CompareChartProps {
  protocols: CompareProtocolData[];
  loading?: boolean;
}

const SERIES_COLORS = ['#2563EB', '#10B981', '#F59E0B', '#EC4899'];

export function CompareChart({ protocols, loading = false }: CompareChartProps) {
  const [mode, setMode] = useState<'normalized' | 'usd'>('normalized');
  const [days, setDays] = useState<90 | 365 | 730>(365);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const aligned = useMemo(() => {
    if (protocols.length === 0) return { dates: [] as number[], series: [] as Array<{ slug: string; name: string; color: string; values: number[] }> };

    const nowSec = Math.floor(Date.now() / 1000);
    const cutoff = nowSec - days * 86400;

    // Build unified sorted date axis (daily buckets)
    const dateSet = new Set<number>();
    const protocolMaps = protocols.map((p) => {
      const m = new Map<number, number>();
      for (const pt of p.tvlHistory) {
        if (pt.date >= cutoff) {
          const day = Math.floor(pt.date / 86400) * 86400;
          m.set(day, pt.tvl);
          dateSet.add(day);
        }
      }
      return m;
    });

    const allDates = Array.from(dateSet).sort((a, b) => a - b);
    if (allDates.length < 2) {
      return { dates: [], series: [] };
    }

    // Sample down to ~140 points max
    const step = Math.max(1, Math.floor(allDates.length / 140));
    const dates = allDates.filter((_, i) => i % step === 0 || i === allDates.length - 1);

    const series = protocols.map((p, idx) => {
      const map = protocolMaps[idx];
      let lastKnown = 0;
      const rawValues = dates.map((d) => {
        const v = map.get(d);
        if (v !== undefined) {
          lastKnown = v;
          return v;
        }
        return lastKnown;
      });

      const firstNonZero = rawValues.find((v) => v > 0) || 1;
      const values =
        mode === 'normalized'
          ? rawValues.map((v) => (v > 0 ? ((v - firstNonZero) / firstNonZero) * 100 : 0))
          : rawValues;

      return {
        slug: p.slug,
        name: p.name,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
        values,
      };
    });

    return { dates, series };
  }, [protocols, days, mode]);

  const width = 820;
  const height = 290;
  const padLeft = 68;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { yMin, yMax, yTicks, paths } = useMemo(() => {
    if (aligned.dates.length < 2 || aligned.series.length === 0) {
      return { yMin: 0, yMax: 1, yTicks: [], paths: [] };
    }
    let min = Infinity;
    let max = -Infinity;
    for (const s of aligned.series) {
      for (const v of s.values) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    if (min === max) {
      min -= 10;
      max += 10;
    }
    const pad = (max - min) * 0.08;
    const minBound = mode === 'usd' ? Math.max(0, min - pad) : min - pad;
    const maxBound = max + pad;

    const getX = (i: number) => padLeft + (i / (aligned.dates.length - 1)) * plotW;
    const getY = (v: number) => padTop + (1 - (v - minBound) / (maxBound - minBound || 1)) * plotH;

    const ticks = Array.from({ length: 5 }, (_, i) => {
      const ratio = i / 4;
      const val = maxBound - ratio * (maxBound - minBound);
      return { val, y: padTop + ratio * plotH };
    });

    const built = aligned.series.map((s) => {
      let d = '';
      for (let i = 0; i < s.values.length; i++) {
        const x = getX(i);
        const y = getY(s.values[i]);
        d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`;
      }
      return { ...s, d };
    });

    return { yMin: minBound, yMax: maxBound, yTicks: ticks, paths: built };
  }, [aligned, mode, plotW, plotH]);

  const activeIdx = hoverIdx !== null ? hoverIdx : aligned.dates.length - 1;
  const activeDate = aligned.dates[activeIdx];

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (aligned.dates.length < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    const idx = Math.round(((clamped - padLeft) / plotW) * (aligned.dates.length - 1));
    setHoverIdx(Math.max(0, Math.min(aligned.dates.length - 1, idx)));
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="h-[310px] bg-slate-100 dark:bg-slate-800/50 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            TVL Trajectory Comparison
          </h2>
          {activeDate && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
              <span className="text-slate-500 dark:text-slate-400">
                {formatDate(activeDate)}
              </span>
              {aligned.series.map((s) => (
                <span key={s.slug} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-xs inline-block"
                    style={{ backgroundColor: s.color }}
                    aria-hidden="true"
                  />
                  <span className="text-slate-700 dark:text-slate-300 font-sans font-medium">
                    {s.name}:
                  </span>
                  <span className="text-slate-900 dark:text-white font-semibold">
                    {mode === 'normalized'
                      ? formatPct(s.values[activeIdx])
                      : formatUsd(s.values[activeIdx])}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setMode('normalized')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'normalized'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Indexed %
            </button>
            <button
              type="button"
              onClick={() => setMode('usd')}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                mode === 'usd'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              USD Value
            </button>
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
            {([90, 365, 730] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap ${
                  days === d
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {d === 90 ? '90D' : d === 365 ? '1Y' : '2Y'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {aligned.dates.length < 2 ? (
        <div className="h-[240px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Select at least one protocol to compare TVL performance.
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none cursor-crosshair"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Protocol TVL comparison chart"
        >
          {yTicks.map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 10}
                y={tick.y + 4}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
              >
                {mode === 'normalized' ? formatPct(tick.val) : formatUsd(tick.val)}
              </text>
            </g>
          ))}

          {paths.map((s) => (
            <path
              key={s.slug}
              d={s.d}
              fill="none"
              stroke={s.color}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {hoverIdx !== null && aligned.dates[hoverIdx] && (
            <g>
              <line
                x1={padLeft + (hoverIdx / (aligned.dates.length - 1)) * plotW}
                y1={padTop}
                x2={padLeft + (hoverIdx / (aligned.dates.length - 1)) * plotW}
                y2={padTop + plotH}
                className="stroke-slate-400 dark:stroke-slate-500"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              {aligned.series.map((s) => {
                const x = padLeft + (hoverIdx / (aligned.dates.length - 1)) * plotW;
                const y =
                  padTop +
                  (1 - (s.values[hoverIdx] - yMin) / (yMax - yMin || 1)) * plotH;
                return (
                  <circle
                    key={s.slug}
                    cx={x}
                    cy={y}
                    r="4"
                    fill={s.color}
                    className="stroke-white dark:stroke-[#111827]"
                    strokeWidth="2"
                  />
                );
              })}
            </g>
          )}

          {[0, Math.floor(aligned.dates.length / 2), aligned.dates.length - 1].map((idx, i) => (
            <text
              key={`${idx}-${i}`}
              x={padLeft + (idx / (aligned.dates.length - 1)) * plotW}
              y={height - 8}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
            >
              {formatDate(aligned.dates[idx])}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}

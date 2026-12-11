import { useMemo, useState } from 'react';
import type { TvlPoint } from '../types/defi';
import { formatDate, formatPct, formatUsd } from '../lib/format';

export type Timeframe = '30D' | '90D' | '1Y' | 'ALL';

interface Hallmark {
  date: number;
  label: string;
}

interface TvlChartProps {
  title: string;
  subtitle?: string;
  data: TvlPoint[];
  hallmarks?: Hallmark[];
  height?: number;
  loading?: boolean;
}

const TIMEFRAME_DAYS: Record<Timeframe, number | null> = {
  '30D': 30,
  '90D': 90,
  '1Y': 365,
  'ALL': null,
};

export function TvlChart({
  title,
  subtitle,
  data,
  hallmarks = [],
  height = 280,
  loading = false,
}: TvlChartProps) {
  const [timeframe, setTimeframe] = useState<Timeframe>('1Y');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const filtered = useMemo(() => {
    if (!data || data.length === 0) return [];
    const days = TIMEFRAME_DAYS[timeframe];
    if (!days) return data;
    const lastDate = data[data.length - 1].date;
    const cutoff = lastDate - days * 86400;
    const slice = data.filter((pt) => pt.date >= cutoff);
    return slice.length >= 2 ? slice : data.slice(-Math.min(data.length, 30));
  }, [data, timeframe]);

  const sampled = useMemo(() => {
    if (filtered.length <= 240) return filtered;
    const step = Math.ceil(filtered.length / 240);
    const out: TvlPoint[] = [];
    for (let i = 0; i < filtered.length; i += step) {
      out.push(filtered[i]);
    }
    if (out[out.length - 1] !== filtered[filtered.length - 1]) {
      out.push(filtered[filtered.length - 1]);
    }
    return out;
  }, [filtered]);

  const width = 820;
  const padLeft = 68;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { minVal, maxVal, linePath, areaPath, yTicks, xTicks, visibleHallmarks } = useMemo(() => {
    if (sampled.length < 2) {
      return {
        minVal: 0,
        maxVal: 1,
        linePath: '',
        areaPath: '',
        yTicks: [],
        xTicks: [],
        visibleHallmarks: [],
      };
    }

    let min = Infinity;
    let max = -Infinity;
    for (const pt of sampled) {
      if (pt.tvl < min) min = pt.tvl;
      if (pt.tvl > max) max = pt.tvl;
    }
    if (min === max) {
      min = min * 0.9;
      max = max * 1.1 || 1;
    }
    const padding = (max - min) * 0.08;
    const yMin = Math.max(0, min - padding);
    const yMax = max + padding;

    const minDate = sampled[0].date;
    const maxDate = sampled[sampled.length - 1].date;
    const dateSpan = maxDate - minDate || 1;

    const getX = (idx: number) => padLeft + (idx / (sampled.length - 1)) * plotW;
    const getY = (val: number) => padTop + (1 - (val - yMin) / (yMax - yMin)) * plotH;

    let d = '';
    for (let i = 0; i < sampled.length; i++) {
      const x = getX(i);
      const y = getY(sampled[i].tvl);
      d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : ` L${x.toFixed(1)},${y.toFixed(1)}`;
    }
    const lastX = getX(sampled.length - 1);
    const baseY = padTop + plotH;
    const area = `${d} L${lastX.toFixed(1)},${baseY.toFixed(1)} L${padLeft},${baseY.toFixed(1)} Z`;

    const yTickCount = 4;
    const yTicksList = Array.from({ length: yTickCount }, (_, i) => {
      const ratio = i / (yTickCount - 1);
      const val = yMax - ratio * (yMax - yMin);
      const y = padTop + ratio * plotH;
      return { val, y };
    });

    const xTickIndices = [0, Math.floor(sampled.length / 3), Math.floor((sampled.length * 2) / 3), sampled.length - 1];
    const xTicksList = Array.from(new Set(xTickIndices)).map((idx) => ({
      x: getX(idx),
      label: formatDate(sampled[idx].date, timeframe === 'ALL' || timeframe === '1Y'),
    }));

    const vHallmarks = hallmarks
      .filter((h) => h.date >= minDate && h.date <= maxDate)
      .slice(0, 6)
      .map((h) => ({
        ...h,
        x: padLeft + ((h.date - minDate) / dateSpan) * plotW,
      }));

    return {
      minVal: yMin,
      maxVal: yMax,
      linePath: d,
      areaPath: area,
      yTicks: yTicksList,
      xTicks: xTicksList,
      visibleHallmarks: vHallmarks,
    };
  }, [sampled, plotW, plotH, hallmarks, timeframe]);

  const activePoint =
    hoverIdx !== null && sampled[hoverIdx]
      ? sampled[hoverIdx]
      : sampled[sampled.length - 1] || null;

  const periodStart = sampled[0]?.tvl || 0;
  const periodEnd = activePoint?.tvl || 0;
  const periodDelta = periodStart > 0 ? ((periodEnd - periodStart) / periodStart) * 100 : null;

  const hoverCoords = useMemo(() => {
    if (hoverIdx === null || !sampled[hoverIdx] || sampled.length < 2) return null;
    const x = padLeft + (hoverIdx / (sampled.length - 1)) * plotW;
    const y = padTop + (1 - (sampled[hoverIdx].tvl - minVal) / (maxVal - minVal || 1)) * plotH;
    return { x, y };
  }, [hoverIdx, sampled, plotW, plotH, minVal, maxVal]);

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (sampled.length < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padLeft, Math.min(padLeft + plotW, relX));
    const ratio = (clamped - padLeft) / plotW;
    const idx = Math.round(ratio * (sampled.length - 1));
    setHoverIdx(Math.max(0, Math.min(sampled.length - 1, idx)));
  };

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="h-5 w-44 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          <div className="h-7 w-44 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
        </div>
        <div className="h-[260px] bg-slate-100 dark:bg-slate-800/50 rounded animate-pulse" />
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
        <div>
          <div className="flex items-baseline gap-3 flex-wrap">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {subtitle && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {subtitle}
              </span>
            )}
          </div>
          {activePoint && (
            <div className="mt-1.5 flex items-baseline gap-3">
              <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-slate-50">
                {formatUsd(activePoint.tvl)}
              </span>
              {periodDelta !== null && (
                <span
                  className={`text-xs font-mono font-medium ${
                    periodDelta >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatPct(periodDelta)} ({timeframe})
                </span>
              )}
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {formatDate(activePoint.date)}
              </span>
            </div>
          )}
        </div>

        <div
          className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
          role="group"
          aria-label="Chart timeframe"
        >
          {(['30D', '90D', '1Y', 'ALL'] as Timeframe[]).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 text-xs font-mono font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                timeframe === tf
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {sampled.length < 2 ? (
        <div className="h-[240px] flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
          Historical TVL data unavailable for this timeframe.
        </div>
      ) : (
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-auto select-none cursor-crosshair"
            onMouseMove={handlePointerMove}
            onMouseLeave={() => setHoverIdx(null)}
            role="img"
            aria-label={`${title} historical TVL chart`}
          >
            <defs>
              <linearGradient id="meridianTvlFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563EB" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={tick.y}
                  x2={width - padRight}
                  y2={tick.y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth="1"
                  strokeDasharray={idx === yTicks.length - 1 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 10}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                >
                  {formatUsd(tick.val)}
                </text>
              </g>
            ))}

            {visibleHallmarks.map((h, i) => (
              <g key={`${h.date}-${i}`}>
                <line
                  x1={h.x}
                  y1={padTop}
                  x2={h.x}
                  y2={padTop + plotH}
                  className="stroke-amber-500/50"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
                <title>{`${formatDate(h.date)}: ${h.label}`}</title>
              </g>
            ))}

            <path d={areaPath} fill="url(#meridianTvlFill)" />
            <path
              d={linePath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {hoverCoords && (
              <g>
                <line
                  x1={hoverCoords.x}
                  y1={padTop}
                  x2={hoverCoords.x}
                  y2={padTop + plotH}
                  className="stroke-slate-400 dark:stroke-slate-500"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={hoverCoords.x}
                  cy={hoverCoords.y}
                  r="4.5"
                  className="fill-blue-600 stroke-white dark:stroke-[#111827]"
                  strokeWidth="2"
                />
              </g>
            )}

            {xTicks.map((tick, idx) => (
              <text
                key={idx}
                x={tick.x}
                y={height - 8}
                textAnchor={
                  idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'
                }
                className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
              >
                {tick.label}
              </text>
            ))}
          </svg>

          {visibleHallmarks.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              {visibleHallmarks.map((h, i) => (
                <div key={`${h.date}-${i}`} className="flex items-center gap-1.5">
                  <span className="font-mono text-amber-600 dark:text-amber-400">
                    {formatDate(h.date)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate max-w-[260px]">{h.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

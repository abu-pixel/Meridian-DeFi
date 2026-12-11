import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { DimensionsResponse } from '../types/defi';
import { formatPct, formatUsd } from '../lib/format';
import { ProtocolAvatar } from './ProtocolAvatar';

interface DexFeesViewProps {
  onSelectProtocol: (slug: string) => void;
  onRegisterExport: (fn: () => { filename: string; headers: string[]; rows: Array<Array<string | number | null>> }) => void;
}

export function DexFeesView({ onSelectProtocol, onRegisterExport }: DexFeesViewProps) {
  const [tab, setTab] = useState<'dexs' | 'fees'>('dexs');
  const [search, setSearch] = useState('');
  const [dexs, setDexs] = useState<DimensionsResponse | null>(null);
  const [fees, setFees] = useState<DimensionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [dexRes, feeRes] = await Promise.all([
          fetch('/api/dexs'),
          fetch('/api/fees'),
        ]);
        if (!dexRes.ok || !feeRes.ok) throw new Error('Failed to load DEX and fee metrics');
        const [dexJson, feeJson] = await Promise.all([
          dexRes.json() as Promise<DimensionsResponse>,
          feeRes.json() as Promise<DimensionsResponse>,
        ]);
        if (active) {
          setDexs(dexJson);
          setFees(feeJson);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch data');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const activeData = tab === 'dexs' ? dexs : fees;
  const filtered = useMemo(() => {
    const list = activeData?.protocols || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.displayName.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q)),
    );
  }, [activeData, search]);

  useEffect(() => {
    onRegisterExport(() => ({
      filename: tab === 'dexs' ? 'meridian-dex-volume.csv' : 'meridian-protocol-fees.csv',
      headers: ['Rank', 'Protocol', 'Category', '24h (USD)', '7d (USD)', '30d (USD)', 'Cumulative (USD)', '24h Change %'],
      rows: filtered.map((p, i) => [
        i + 1,
        p.displayName,
        p.category || '',
        p.total24h ? Math.round(p.total24h) : '',
        p.total7d ? Math.round(p.total7d) : '',
        p.total30d ? Math.round(p.total30d) : '',
        p.totalAllTime ? Math.round(p.totalAllTime) : '',
        p.change_1d !== null ? p.change_1d.toFixed(2) : '',
      ]),
    }));
  }, [filtered, tab, onRegisterExport]);

  const max24h = filtered[0]?.total24h || 1;

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {tab === 'dexs' ? '24h Aggregate DEX Volume' : '24h Aggregate Protocol Fees'}
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">
                {formatUsd(activeData?.total24h)}
              </span>
              {activeData?.change_1d !== null && activeData?.change_1d !== undefined && (
                <span
                  className={`text-xs font-mono font-medium ${
                    activeData.change_1d >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatPct(activeData.change_1d)} 24h
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {tab === 'dexs' ? '7d DEX Volume' : '7d Protocol Fees'}
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 text-2xl font-semibold font-mono text-slate-900 dark:text-white">
              {formatUsd(activeData?.total7d)}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {tab === 'dexs' ? '30d DEX Volume' : '30d Protocol Fees'}
          </div>
          {loading ? (
            <div className="mt-2 h-7 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 text-2xl font-semibold font-mono text-slate-900 dark:text-white">
              {formatUsd(activeData?.total30d)}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div
            className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'dexs'}
              onClick={() => setTab('dexs')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                tab === 'dexs'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              DEX Volume
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'fees'}
              onClick={() => setTab('fees')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                tab === 'fees'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Fees & Revenue
            </button>
          </div>

          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search protocol..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
        </div>

        {error ? (
          <div className="p-8 text-center text-sm text-rose-600 dark:text-rose-400">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                  <th className="py-2.5 px-3">Protocol</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Category · Chains</th>
                  <th className="py-2.5 px-3 text-right">24h</th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">7d</th>
                  <th className="py-2.5 px-3 text-right hidden lg:table-cell">30d</th>
                  <th className="py-2.5 px-3 text-right hidden xl:table-cell">Cumulative</th>
                  <th className="py-2.5 pl-3 pr-5 text-right">1d %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {loading
                  ? Array.from({ length: 12 }).map((_, i) => (
                      <tr key={i}>
                        <td colSpan={8} className="py-3 px-5">
                          <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
                        </td>
                      </tr>
                    ))
                  : filtered.map((p, idx) => {
                      const sharePct = p.total24h && max24h > 0 ? (p.total24h / max24h) * 100 : 0;
                      return (
                        <tr
                          key={p.id}
                          onClick={() => p.slug && onSelectProtocol(p.slug)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 pl-5 pr-2 font-mono text-slate-400 dark:text-slate-500">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-2.5 min-w-[160px]">
                              <ProtocolAvatar src={p.logo} name={p.displayName} size="sm" />
                              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {p.displayName}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 hidden md:table-cell text-slate-500 dark:text-slate-400">
                            <span>{p.category || 'DeFi'}</span>
                            <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                              ·
                            </span>
                            <span>
                              {p.chains.length > 1
                                ? `${p.chains.length} chains`
                                : p.chains[0] || 'Multi-Chain'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                              {formatUsd(p.total24h)}
                            </div>
                            <div className="mt-1 h-1 w-20 ml-auto bg-slate-100 dark:bg-slate-800 rounded-xs overflow-hidden">
                              <div
                                className="h-full bg-blue-600 dark:bg-blue-500"
                                style={{ width: `${Math.min(100, Math.max(2, sharePct))}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 hidden sm:table-cell">
                            {formatUsd(p.total7d)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 hidden lg:table-cell">
                            {formatUsd(p.total30d)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-slate-500 dark:text-slate-400 hidden xl:table-cell">
                            {formatUsd(p.totalAllTime)}
                          </td>
                          <td
                            className={`py-2.5 pl-3 pr-5 text-right font-mono ${
                              p.change_1d === null
                                ? 'text-slate-400'
                                : p.change_1d >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatPct(p.change_1d)}
                          </td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

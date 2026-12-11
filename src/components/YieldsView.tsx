import { ArrowDown, ArrowUp, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { YieldsResponse } from '../types/defi';
import { formatApy, formatUsd } from '../lib/format';

interface YieldsViewProps {
  onSelectProtocolSlug: (project: string) => void;
  onRegisterExport: (fn: () => { filename: string; headers: string[]; rows: Array<Array<string | number | null>> }) => void;
}

type YieldSortField = 'tvlUsd' | 'apy' | 'apyBase' | 'apyReward' | 'apyMean30d';

export function YieldsView({ onSelectProtocolSlug, onRegisterExport }: YieldsViewProps) {
  const [search, setSearch] = useState('');
  const [chain, setChain] = useState('All');
  const [minTvl, setMinTvl] = useState(1_000_000);
  const [stablecoinOnly, setStablecoinOnly] = useState(false);
  const [noIl, setNoIl] = useState(false);
  const [sortBy, setSortBy] = useState<YieldSortField>('tvlUsd');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [data, setData] = useState<YieldsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          search,
          chain,
          minTvl: String(minTvl),
          stablecoinOnly: String(stablecoinOnly),
          noIl: String(noIl),
          sortBy,
          sortDir,
          limit: '120',
        });
        const res = await fetch(`/api/yields?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to load yield pools');
        const json = (await res.json()) as YieldsResponse;
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch yields');
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, chain, minTvl, stablecoinOnly, noIl, sortBy, sortDir]);

  const pools = data?.pools || [];

  useEffect(() => {
    onRegisterExport(() => ({
      filename: 'meridian-yield-pools.csv',
      headers: ['Pool', 'Protocol', 'Chain', 'TVL (USD)', 'Total APY %', 'Base APY %', 'Reward APY %', '30d Mean APY %', 'IL Risk'],
      rows: pools.map((p) => [
        p.symbol,
        p.project,
        p.chain,
        Math.round(p.tvlUsd),
        p.apy.toFixed(2),
        p.apyBase !== null ? p.apyBase.toFixed(2) : '',
        p.apyReward !== null ? p.apyReward.toFixed(2) : '',
        p.apyMean30d !== null ? p.apyMean30d.toFixed(2) : '',
        p.ilRisk === 'no' ? 'No IL' : 'IL Exposure',
      ]),
    }));
  }, [pools, onRegisterExport]);

  const handleSort = (field: YieldSortField) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setChain('All');
    setMinTvl(1_000_000);
    setStablecoinOnly(false);
    setNoIl(false);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search pool asset or protocol (e.g. USDC, aave, stETH)..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter yields by chain"
              value={chain}
              onChange={(e) => setChain(e.target.value)}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value="All">All Chains</option>
              {(data?.chains || []).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              aria-label="Minimum pool TVL"
              value={minTvl}
              onChange={(e) => setMinTvl(Number(e.target.value))}
              className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            >
              <option value={100000}>Min TVL: $100K</option>
              <option value={1000000}>Min TVL: $1M</option>
              <option value={10000000}>Min TVL: $10M</option>
              <option value={50000000}>Min TVL: $50M</option>
            </select>

            <button
              type="button"
              onClick={() => setStablecoinOnly((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                stablecoinOnly
                  ? 'bg-blue-600/10 border-blue-500/40 text-blue-600 dark:text-blue-400'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Stablecoins Only
            </button>

            <button
              type="button"
              onClick={() => setNoIl((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                noIl
                  ? 'bg-emerald-600/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              No IL Risk
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Outlier pools above 5,000% APY automatically filtered for institutional readability</span>
          <span className="font-mono whitespace-nowrap">
            {data?.total?.toLocaleString() || 0} qualifying pools
          </span>
        </div>
      </div>

      {error ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 pl-5 pr-3">Pool</th>
                  <th className="py-2.5 px-3">Protocol · Chain</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Risk Profile</th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('tvlUsd')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>TVL</span>
                      {sortBy === 'tvlUsd' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('apy')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Total APY</span>
                      {sortBy === 'apy' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('apyBase')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Base APY</span>
                      {sortBy === 'apyBase' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden lg:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('apyReward')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>Reward APY</span>
                      {sortBy === 'apyReward' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 pl-3 pr-5 text-right hidden xl:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('apyMean30d')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>30d Mean</span>
                      {sortBy === 'apyMean30d' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {loading ? (
                  Array.from({ length: 12 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={8} className="py-3 px-5">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : pools.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-5 text-center">
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        No liquidity pools matched the selected filters.
                      </p>
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="mt-3 px-3.5 py-1.5 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors"
                      >
                        Reset Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  pools.map((p) => (
                    <tr
                      key={p.pool}
                      onClick={() => onSelectProtocolSlug(p.project)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 pl-5 pr-3">
                        <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                          {p.symbol}
                        </div>
                        {p.poolMeta && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
                            {p.poolMeta}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        <span className="font-medium capitalize text-slate-800 dark:text-slate-200">
                          {p.project}
                        </span>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">{p.chain}</span>
                      </td>
                      <td className="py-2.5 px-3 hidden md:table-cell text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            p.ilRisk === 'no'
                              ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {p.ilRisk === 'no' ? 'No IL' : 'IL Exposure'}
                        </span>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                          ·
                        </span>
                        <span className="capitalize">{p.exposure}</span>
                        {p.stablecoin && (
                          <>
                            <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                              ·
                            </span>
                            <span>Stablecoin</span>
                          </>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900 dark:text-slate-100">
                        {formatUsd(p.tvlUsd)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatApy(p.apy)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 hidden sm:table-cell">
                        {formatApy(p.apyBase)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 hidden lg:table-cell">
                        {formatApy(p.apyReward)}
                      </td>
                      <td className="py-2.5 pl-3 pr-5 text-right font-mono text-slate-500 dark:text-slate-400 hidden xl:table-cell">
                        {formatApy(p.apyMean30d)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

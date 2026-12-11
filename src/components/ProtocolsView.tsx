import { ArrowDown, ArrowUp, GitCompareArrows, Search, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProtocolSummary, ProtocolsResponse } from '../types/defi';
import { formatPct, formatRatio, formatUsd } from '../lib/format';
import { ProtocolAvatar } from './ProtocolAvatar';

interface ProtocolsViewProps {
  initialCategory?: string;
  initialSearch?: string;
  onSelectProtocol: (slug: string) => void;
  watchlist: string[];
  onToggleWatchlist: (slug: string) => void;
  compareSlugs: string[];
  onToggleCompare: (slug: string) => void;
  onRegisterExport: (fn: () => { filename: string; headers: string[]; rows: Array<Array<string | number | null>> }) => void;
}

type SortField = 'tvl' | 'change_1d' | 'change_7d' | 'mcap' | 'tvlMcap';

export function ProtocolsView({
  initialCategory = 'All',
  initialSearch = '',
  onSelectProtocol,
  watchlist,
  onToggleWatchlist,
  compareSlugs,
  onToggleCompare,
  onRegisterExport,
}: ProtocolsViewProps) {
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState(initialCategory);
  const [chain, setChain] = useState('All');
  const [includeCex, setIncludeCex] = useState(false);
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortField>('tvl');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [data, setData] = useState<ProtocolsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          search,
          category,
          chain,
          includeCex: String(includeCex),
          sortBy,
          sortDir,
          limit: '150',
        });
        const res = await fetch(`/api/protocols?${params.toString()}`);
        if (!res.ok) throw new Error('Failed to load protocol directory');
        const json = (await res.json()) as ProtocolsResponse;
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch protocols');
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, category, chain, includeCex, sortBy, sortDir]);

  const items: ProtocolSummary[] = useMemo(() => {
    const list = data?.items || [];
    if (!watchlistOnly) return list;
    return list.filter((p) => watchlist.includes(p.slug));
  }, [data, watchlistOnly, watchlist]);

  useEffect(() => {
    onRegisterExport(() => ({
      filename: `meridian-protocols-${category.toLowerCase().replace(/\s+/g, '-')}.csv`,
      headers: ['Rank', 'Protocol', 'Symbol', 'Category', 'Chains', 'TVL (USD)', '1d Change %', '7d Change %', 'Market Cap (USD)'],
      rows: items.map((p, i) => [
        i + 1,
        p.name,
        p.symbol || '',
        p.category,
        p.chains.join(' | '),
        Math.round(p.tvl),
        p.change_1d !== null ? p.change_1d.toFixed(2) : '',
        p.change_7d !== null ? p.change_7d.toFixed(2) : '',
        p.mcap ? Math.round(p.mcap) : '',
      ]),
    }));
  }, [items, category, onRegisterExport]);

  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setChain('All');
    setIncludeCex(false);
    setWatchlistOnly(false);
  };

  const quickCategories = ['All', 'Liquid Staking', 'Lending', 'Dexs', 'Restaking', 'Bridge', 'CDP', 'Yield'];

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
              placeholder="Filter protocols by name, ticker, or sector..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by chain"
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

            <button
              type="button"
              onClick={() => setWatchlistOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                watchlistOnly
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Star className="w-3.5 h-3.5" fill={watchlistOnly ? 'currentColor' : 'none'} />
              <span>Watchlist ({watchlist.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setIncludeCex((v) => !v)}
              className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                includeCex
                  ? 'bg-blue-600/10 border-blue-500/40 text-blue-600 dark:text-blue-400'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {includeCex ? 'CEX Included' : 'Exclude CEX'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {quickCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat}
              </button>
            ))}
            <select
              aria-label="More categories"
              value={quickCategories.includes(category) ? '' : category}
              onChange={(e) => e.target.value && setCategory(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 focus:outline-none"
            >
              <option value="">More sectors...</option>
              {(data?.categories || [])
                .filter((c) => !quickCategories.includes(c))
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          </div>

          <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {watchlistOnly ? `${items.length} starred` : `${data?.total?.toLocaleString() || 0} matching protocols`}
          </span>
        </div>
      </div>

      {error ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center">
          <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                  <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                  <th className="py-2.5 px-3">Protocol</th>
                  <th className="py-2.5 px-3 hidden md:table-cell">Sector · Chain Footprint</th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('tvl')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>TVL</span>
                      {sortBy === 'tvl' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('change_1d')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>1d %</span>
                      {sortBy === 'change_1d' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden sm:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('change_7d')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>7d %</span>
                      {sortBy === 'change_7d' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden lg:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('mcap')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>MCap</span>
                      {sortBy === 'mcap' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right hidden xl:table-cell">
                    <button
                      type="button"
                      onClick={() => handleSort('tvlMcap')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                    >
                      <span>TVL / MCap</span>
                      {sortBy === 'tvlMcap' && (sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />)}
                    </button>
                  </th>
                  <th className="py-2.5 pl-2 pr-5 text-right w-20">Track</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                {loading ? (
                  Array.from({ length: 12 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={9} className="py-3 px-5">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 px-5 text-center">
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {watchlistOnly
                          ? 'No protocols in your watchlist match the active filters.'
                          : 'No protocols matched your search criteria.'}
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
                  items.map((p, idx) => {
                    const isStarred = watchlist.includes(p.slug);
                    const isCompared = compareSlugs.includes(p.slug);
                    return (
                      <tr
                        key={p.slug}
                        onClick={() => onSelectProtocol(p.slug)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 pl-5 pr-2 font-mono text-slate-400 dark:text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5 min-w-[160px]">
                            <ProtocolAvatar src={p.logo} name={p.name} size="sm" />
                            <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {p.name}
                            </span>
                            {p.symbol && (
                              <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500 shrink-0">
                                {p.symbol}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 hidden md:table-cell text-slate-500 dark:text-slate-400">
                          <span>{p.category}</span>
                          <span className="mx-1.5 text-slate-300 dark:text-slate-700" aria-hidden="true">
                            ·
                          </span>
                          <span>
                            {p.chains.length > 1 ? `${p.chains.length} chains` : p.chain}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900 dark:text-slate-100">
                          {formatUsd(p.tvl)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono ${
                            p.change_1d === null
                              ? 'text-slate-400'
                              : p.change_1d >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatPct(p.change_1d)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono hidden sm:table-cell ${
                            p.change_7d === null
                              ? 'text-slate-400'
                              : p.change_7d >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatPct(p.change_7d)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 hidden lg:table-cell">
                          {formatUsd(p.mcap)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300 hidden xl:table-cell">
                          {formatRatio(p.tvl, p.mcap)}
                        </td>
                        <td
                          className="py-2.5 pl-2 pr-5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleWatchlist(p.slug)}
                              aria-label={isStarred ? `Remove ${p.name} from watchlist` : `Add ${p.name} to watchlist`}
                              className={`p-1.5 rounded transition-colors ${
                                isStarred
                                  ? 'text-amber-500'
                                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5" fill={isStarred ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleCompare(p.slug)}
                              aria-label={isCompared ? `Remove ${p.name} from comparison` : `Compare ${p.name}`}
                              className={`p-1.5 rounded transition-colors ${
                                isCompared
                                  ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60'
                                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                              }`}
                            >
                              <GitCompareArrows className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

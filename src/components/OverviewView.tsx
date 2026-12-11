import { ArrowUpRight, GitCompareArrows, Star } from 'lucide-react';
import type { OverviewResponse, ProtocolSummary } from '../types/defi';
import { formatPct, formatRatio, formatUsd } from '../lib/format';
import { ProtocolAvatar } from './ProtocolAvatar';
import { TvlChart } from './TvlChart';

interface OverviewViewProps {
  data: OverviewResponse | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelectProtocol: (slug: string) => void;
  onSelectChain: (chain: string) => void;
  onNavigateProtocols: (category?: string) => void;
  watchlist: string[];
  onToggleWatchlist: (slug: string) => void;
  compareSlugs: string[];
  onToggleCompare: (slug: string) => void;
}

export function OverviewView({
  data,
  loading,
  error,
  onRetry,
  onSelectProtocol,
  onSelectChain,
  onNavigateProtocols,
  watchlist,
  onToggleWatchlist,
  compareSlugs,
  onToggleCompare,
}: OverviewViewProps) {
  if (error) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center">
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 px-4 py-2 text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const summary = data?.summary;
  const topProtocols: ProtocolSummary[] = data?.topProtocols.slice(0, 15) || [];

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip with Hairline Dividers */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Value Locked (DeFi)
          </div>
          {loading || !summary ? (
            <div className="mt-2 h-7 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">
                {formatUsd(summary.totalTvl)}
              </span>
              {summary.totalTvlChange24h !== null && (
                <span
                  className={`text-xs font-mono font-medium ${
                    summary.totalTvlChange24h >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatPct(summary.totalTvlChange24h)} 24h
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            24h DEX Spot Volume
          </div>
          {loading || !summary ? (
            <div className="mt-2 h-7 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">
                {formatUsd(summary.dexVolume24h)}
              </span>
              {summary.dexChange24h !== null && (
                <span
                  className={`text-xs font-mono font-medium ${
                    summary.dexChange24h >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatPct(summary.dexChange24h)} 24h
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            24h Protocol Fees
          </div>
          {loading || !summary ? (
            <div className="mt-2 h-7 w-24 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 flex items-baseline gap-2.5">
              <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">
                {formatUsd(summary.fees24h)}
              </span>
              {summary.feesChange24h !== null && (
                <span
                  className={`text-xs font-mono font-medium ${
                    summary.feesChange24h >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatPct(summary.feesChange24h)} 24h
                </span>
              )}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tracked DeFi Coverage
          </div>
          {loading || !summary ? (
            <div className="mt-2 h-7 w-32 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold font-mono text-slate-900 dark:text-white">
                {summary.activeProtocolsCount.toLocaleString()}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                protocols · {summary.activeChainsCount} chains
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Focal Anchor: Global TVL Chart + Sector Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <TvlChart
            title="Aggregate DeFi TVL"
            subtitle="Excluding centralized exchanges"
            data={data?.tvlHistory || []}
            loading={loading}
            height={286}
          />
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Capital by Sector
              </h2>
              <button
                type="button"
                onClick={() => onNavigateProtocols('All')}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Explore all
              </button>
            </div>

            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="h-6 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {(data?.categoryBreakdown || []).slice(0, 7).map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    onClick={() => onNavigateProtocols(cat.category)}
                    className="w-full text-left group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate pr-2">
                        {cat.category}
                      </span>
                      <span className="font-mono text-slate-900 dark:text-slate-100 shrink-0">
                        {formatUsd(cat.tvl)}{' '}
                        <span className="text-slate-400 dark:text-slate-500">
                          ({cat.share.toFixed(1)}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-xs overflow-hidden">
                      <div
                        className="h-full bg-blue-600 dark:bg-blue-500 rounded-xs"
                        style={{ width: `${Math.min(100, Math.max(2, cat.share))}%` }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
              Leading Chains by TVL
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
              {(data?.topChains || []).slice(0, 6).map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => onSelectChain(c.name)}
                  className="flex items-center justify-between text-xs py-0.5 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left"
                >
                  <span className="truncate text-slate-700 dark:text-slate-300">{c.name}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0 ml-1">
                    {formatUsd(c.tvl)}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Top DeFi Protocols Ledger */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Top DeFi Protocols by TVL
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any protocol row to inspect historical TVL, chain allocation, and funding raises
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateProtocols('All')}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
          >
            <span>View directory</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                <th className="py-2.5 px-3">Protocol</th>
                <th className="py-2.5 px-3 hidden md:table-cell">Category · Primary Chain</th>
                <th className="py-2.5 px-3 text-right">TVL</th>
                <th className="py-2.5 px-3 text-right">1d Change</th>
                <th className="py-2.5 px-3 text-right hidden sm:table-cell">7d Change</th>
                <th className="py-2.5 px-3 text-right hidden lg:table-cell">MCap</th>
                <th className="py-2.5 px-3 text-right hidden xl:table-cell">TVL / MCap</th>
                <th className="py-2.5 pl-2 pr-5 text-right w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {loading
                ? Array.from({ length: 10 }).map((_, idx) => (
                    <tr key={idx}>
                      <td colSpan={9} className="py-3 px-5">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                : topProtocols.map((p, idx) => {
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
                            <div className="min-w-0">
                              <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {p.name}
                                {p.symbol && (
                                  <span className="ml-1.5 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                                    {p.symbol}
                                  </span>
                                )}
                              </div>
                            </div>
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
                              title={isStarred ? 'Remove from watchlist' : 'Add to watchlist'}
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
                              title={isCompared ? 'Remove from comparison' : 'Compare protocol'}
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
                  })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

import { ExternalLink, GitCompareArrows, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ProtocolDetail } from '../types/defi';
import { formatDate, formatPct, formatRatio, formatUsd } from '../lib/format';
import { ProtocolAvatar } from './ProtocolAvatar';
import { TvlChart } from './TvlChart';

interface ProtocolDetailDrawerProps {
  slug: string | null;
  onClose: () => void;
  watchlist: string[];
  onToggleWatchlist: (slug: string) => void;
  compareSlugs: string[];
  onToggleCompare: (slug: string) => void;
}

export function ProtocolDetailDrawer({
  slug,
  onClose,
  watchlist,
  onToggleWatchlist,
  compareSlugs,
  onToggleCompare,
}: ProtocolDetailDrawerProps) {
  const [detail, setDetail] = useState<ProtocolDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) {
      setDetail(null);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/protocol/${encodeURIComponent(slug)}`);
        if (!res.ok) throw new Error(`Unable to fetch protocol "${slug}"`);
        const json = (await res.json()) as ProtocolDetail;
        if (active) setDetail(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load protocol details');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!slug) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slug, onClose]);

  if (!slug) return null;

  const isStarred = watchlist.includes(slug);
  const isCompared = compareSlugs.includes(slug);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Protocol details"
    >
      <div
        className="w-full max-w-3xl h-full bg-[#F8FAFC] dark:bg-[#0B0F17] border-l border-slate-200 dark:border-slate-800 overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#111827]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ProtocolAvatar src={detail?.logo || null} name={detail?.name || slug} size="lg" />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
                  {detail?.name || slug}
                </h2>
                {detail?.symbol && (
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {detail.symbol}
                  </span>
                )}
              </div>
              {detail && (
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {detail.category || 'DeFi'} · {detail.chains.length} chains
                  {detail.audits && Number(detail.audits) > 0 ? ` · ${detail.audits} audits` : ''}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleWatchlist(slug)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                isStarred
                  ? 'bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Star className="w-3.5 h-3.5" fill={isStarred ? 'currentColor' : 'none'} />
              <span>{isStarred ? 'Saved' : 'Watchlist'}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleCompare(slug)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                isCompared
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>{isCompared ? 'Comparing' : 'Compare'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {error ? (
            <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 text-sm text-rose-600 dark:text-rose-400">
              {error}
            </div>
          ) : loading && !detail ? (
            <div className="space-y-4">
              <div className="h-24 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse" />
              <div className="h-72 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse" />
            </div>
          ) : detail ? (
            <>
              <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                <div className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Current TVL
                  </div>
                  <div className="mt-1 text-lg font-semibold font-mono text-slate-900 dark:text-white">
                    {formatUsd(detail.currentTvl)}
                  </div>
                  {detail.change_1d !== null && (
                    <div
                      className={`text-[11px] font-mono ${
                        detail.change_1d >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatPct(detail.change_1d)} 24h
                    </div>
                  )}
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Market Cap
                  </div>
                  <div className="mt-1 text-lg font-semibold font-mono text-slate-900 dark:text-white">
                    {formatUsd(detail.mcap)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    TVL/MCap: {formatRatio(detail.currentTvl, detail.mcap)}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    24h Fees
                  </div>
                  <div className="mt-1 text-lg font-semibold font-mono text-slate-900 dark:text-white">
                    {formatUsd(detail.fees24h)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    7d: {formatUsd(detail.fees7d)}
                  </div>
                </div>

                <div className="p-4">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    24h DEX Volume
                  </div>
                  <div className="mt-1 text-lg font-semibold font-mono text-slate-900 dark:text-white">
                    {formatUsd(detail.dexVolume24h)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    7d: {formatUsd(detail.dexVolume7d)}
                  </div>
                </div>
              </div>

              <TvlChart
                title={`${detail.name} Historical TVL`}
                data={detail.tvlHistory}
                hallmarks={detail.hallmarks}
                height={260}
              />

              {detail.description && (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2">
                    Protocol Overview
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {detail.description}
                  </p>
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 text-xs">
                    {detail.url && (
                      <a
                        href={detail.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <span>Official Website</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {detail.twitter && (
                      <a
                        href={`https://x.com/${detail.twitter}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <span>@{detail.twitter}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {detail.auditLinks.slice(0, 1).map((link) => (
                      <a
                        key={link}
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <span>Audit Reports</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {detail.chainBreakdown.length > 0 && (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    TVL Distribution by Chain
                  </h3>
                  <div className="space-y-2.5">
                    {detail.chainBreakdown.slice(0, 10).map((item) => (
                      <div key={item.chain}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {item.chain}
                          </span>
                          <span className="font-mono text-slate-900 dark:text-slate-100">
                            {formatUsd(item.tvl)}{' '}
                            <span className="text-slate-400">({item.share.toFixed(1)}%)</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-xs overflow-hidden">
                          <div
                            className="h-full bg-blue-600 dark:bg-blue-500"
                            style={{ width: `${Math.min(100, Math.max(1.5, item.share))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detail.raises.length > 0 && (
                <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Funding Rounds
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                    {detail.raises.map((r, i) => (
                      <div key={i} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {r.round || 'Funding Round'}
                            <span className="ml-2 font-mono text-[11px] text-slate-400">
                              {formatDate(r.date)}
                            </span>
                          </div>
                          {r.leadInvestors.length > 0 && (
                            <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                              Lead: {r.leadInvestors.join(', ')}
                            </div>
                          )}
                        </div>
                        <div className="font-mono font-semibold text-slate-900 dark:text-white">
                          {r.amount ? `$${r.amount}M` : 'Undisclosed'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detail.hacks.length > 0 && (
                <div className="bg-white dark:bg-[#111827] border border-rose-200 dark:border-rose-900/60 rounded-lg overflow-hidden">
                  <div className="px-5 py-3 border-b border-rose-200 dark:border-rose-900/60">
                    <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                      Recorded Security Incidents
                    </h3>
                  </div>
                  <div className="divide-y divide-rose-100 dark:divide-rose-950/60 text-xs">
                    {detail.hacks.map((h, i) => (
                      <div key={i} className="px-5 py-3 flex items-center justify-between gap-4">
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {h.classification || 'Security Incident'}
                            {h.technique ? ` · ${h.technique}` : ''}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {formatDate(h.date)}
                          </div>
                        </div>
                        <div className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                          {h.amount ? formatUsd(h.amount * 1e6) : '—'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

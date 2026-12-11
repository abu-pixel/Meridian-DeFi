import { Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { CompareProtocolData, ProtocolSummary } from '../types/defi';
import { formatPct, formatRatio, formatUsd } from '../lib/format';
import { CompareChart } from './CompareChart';
import { ProtocolAvatar } from './ProtocolAvatar';

interface CompareViewProps {
  slugs: string[];
  availableProtocols: ProtocolSummary[];
  onAddSlug: (slug: string) => void;
  onRemoveSlug: (slug: string) => void;
  onSelectProtocol: (slug: string) => void;
}

export function CompareView({
  slugs,
  availableProtocols,
  onAddSlug,
  onRemoveSlug,
  onSelectProtocol,
}: CompareViewProps) {
  const [data, setData] = useState<CompareProtocolData[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (slugs.length === 0) {
      setData([]);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/compare?slugs=${encodeURIComponent(slugs.join(','))}`);
        if (!res.ok) throw new Error('Failed to load comparison');
        const json = (await res.json()) as { protocols: CompareProtocolData[] };
        if (active) setData(json.protocols);
      } catch {
        if (active) setData([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slugs]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return availableProtocols
      .filter((p) => !slugs.includes(p.slug))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || (p.symbol && p.symbol.toLowerCase().includes(q)))
      .slice(0, 6);
  }, [availableProtocols, slugs, query]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {slugs.map((slug) => {
              const matched = data.find((d) => d.slug === slug) || availableProtocols.find((p) => p.slug === slug);
              return (
                <div
                  key={slug}
                  className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-xs"
                >
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {matched?.name || slug}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemoveSlug(slug)}
                    aria-label={`Remove ${matched?.name || slug}`}
                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
            {slugs.length === 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Select up to 4 protocols to compare trajectories and fundamentals
              </span>
            )}
          </div>

          {slugs.length < 4 && (
            <div className="relative w-72">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Add protocol to compare (max 4)..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {query.trim().length > 0 && suggestions.length > 0 && (
                <div className="absolute right-0 left-0 top-full mt-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-md shadow-lg z-20 divide-y divide-slate-100 dark:divide-slate-800">
                  {suggestions.map((s) => (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => {
                        onAddSlug(s.slug);
                        setQuery('');
                      }}
                      className="w-full px-3 py-2 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left"
                    >
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {s.name}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                        {formatUsd(s.tvl)}
                        <Plus className="w-3 h-3 text-blue-500" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <CompareChart protocols={data} loading={loading} />

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Fundamental Comparison Matrix
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                <th className="py-2.5 pl-5 pr-3">Protocol</th>
                <th className="py-2.5 px-3">Sector</th>
                <th className="py-2.5 px-3 text-right">Current TVL</th>
                <th className="py-2.5 px-3 text-right">Market Cap</th>
                <th className="py-2.5 px-3 text-right">TVL / MCap</th>
                <th className="py-2.5 px-3 text-right">1d %</th>
                <th className="py-2.5 px-3 text-right">7d %</th>
                <th className="py-2.5 pl-3 pr-5 text-right">Chains</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {data.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-5 text-center text-slate-500 dark:text-slate-400">
                    Add protocols above or click the compare icon in any protocol table.
                  </td>
                </tr>
              ) : (
                data.map((p) => (
                  <tr
                    key={p.slug}
                    onClick={() => onSelectProtocol(p.slug)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-2.5">
                        <ProtocolAvatar src={p.logo} name={p.name} size="sm" />
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {p.name}
                        </span>
                        {p.symbol && (
                          <span className="font-mono text-[11px] text-slate-400">
                            {p.symbol}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                      {p.category || 'DeFi'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-medium text-slate-900 dark:text-slate-100">
                      {formatUsd(p.currentTvl)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                      {formatUsd(p.mcap)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                      {formatRatio(p.currentTvl, p.mcap)}
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono ${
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
                      className={`py-3 px-3 text-right font-mono ${
                        p.change_7d === null
                          ? 'text-slate-400'
                          : p.change_7d >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatPct(p.change_7d)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right font-mono text-slate-600 dark:text-slate-300">
                      {p.chainsCount}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

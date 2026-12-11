import { Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ChainHistoryResponse, ChainSummary } from '../types/defi';
import { formatPct, formatUsd } from '../lib/format';
import { ProtocolAvatar } from './ProtocolAvatar';
import { TvlChart } from './TvlChart';

interface ChainsViewProps {
  initialChain?: string;
  onSelectProtocol: (slug: string) => void;
  onRegisterExport: (fn: () => { filename: string; headers: string[]; rows: Array<Array<string | number | null>> }) => void;
}

export function ChainsView({
  initialChain = 'Ethereum',
  onSelectProtocol,
  onRegisterExport,
}: ChainsViewProps) {
  const [chains, setChains] = useState<ChainSummary[]>([]);
  const [totalTvl, setTotalTvl] = useState(0);
  const [selectedChain, setSelectedChain] = useState(initialChain);
  const [chainHistory, setChainHistory] = useState<ChainHistoryResponse | null>(null);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedChain(initialChain);
  }, [initialChain]);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingList(true);
      try {
        const res = await fetch('/api/chains');
        if (!res.ok) throw new Error('Failed to load chains');
        const json = (await res.json()) as { totalTvl: number; items: ChainSummary[] };
        if (active) {
          setChains(json.items);
          setTotalTvl(json.totalTvl);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to fetch chains');
      } finally {
        if (active) setLoadingList(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoadingDetail(true);
      try {
        const res = await fetch(`/api/chains/${encodeURIComponent(selectedChain)}/history`);
        if (!res.ok) throw new Error(`Failed to load ${selectedChain} history`);
        const json = (await res.json()) as ChainHistoryResponse;
        if (active) setChainHistory(json);
      } catch {
        if (active) setChainHistory(null);
      } finally {
        if (active) setLoadingDetail(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedChain]);

  const filteredChains = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return chains.slice(0, 80);
    return chains.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.tokenSymbol && c.tokenSymbol.toLowerCase().includes(q)),
    );
  }, [chains, search]);

  useEffect(() => {
    onRegisterExport(() => ({
      filename: 'meridian-chains-tvl.csv',
      headers: ['Rank', 'Chain', 'Native Token', 'TVL (USD)', 'Market Share %', 'Protocols'],
      rows: filteredChains.map((c, i) => [
        i + 1,
        c.name,
        c.tokenSymbol || '',
        Math.round(c.tvl),
        c.share.toFixed(2),
        c.protocolCount,
      ]),
    }));
  }, [filteredChains, onRegisterExport]);

  if (error) {
    return (
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-8 text-center text-sm text-rose-600 dark:text-rose-400">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <TvlChart
            title={`${selectedChain} Ecosystem TVL`}
            subtitle={`Share of ${formatUsd(totalTvl)} total chain liquidity`}
            data={chainHistory?.history || []}
            loading={loadingDetail}
            height={280}
          />
        </div>

        <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Top Protocols on {selectedChain}
            </h2>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {chainHistory?.topProtocols.length || 0} shown
            </span>
          </div>

          {loadingDetail ? (
            <div className="space-y-2.5 flex-1">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="h-7 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
              ))}
            </div>
          ) : !chainHistory || chainHistory.topProtocols.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No protocol breakdown found for {selectedChain}.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70 overflow-y-auto max-h-[268px] pr-1">
              {chainHistory.topProtocols.slice(0, 10).map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => onSelectProtocol(p.slug)}
                  className="w-full py-2 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1.5 rounded transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ProtocolAvatar src={p.logo} name={p.name} size="sm" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {p.category}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono text-slate-900 dark:text-slate-100">
                      {formatUsd(p.tvl)}
                    </div>
                    {p.change_1d !== null && (
                      <div
                        className={`text-[11px] font-mono ${
                          p.change_1d >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatPct(p.change_1d)}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Blockchain Ecosystems by TVL
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a chain row to inspect historical TVL and deployed protocols
            </p>
          </div>
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search chain or token..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/40">
                <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                <th className="py-2.5 px-3">Chain</th>
                <th className="py-2.5 px-3 text-right">Protocols</th>
                <th className="py-2.5 px-3 text-right">TVL</th>
                <th className="py-2.5 pl-3 pr-5 text-right w-48">Market Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {loadingList
                ? Array.from({ length: 10 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={5} className="py-3 px-5">
                        <div className="h-4 bg-slate-100 dark:bg-slate-800/60 rounded animate-pulse" />
                      </td>
                    </tr>
                  ))
                : filteredChains.map((c, idx) => {
                    const isSelected = c.name === selectedChain;
                    return (
                      <tr
                        key={c.name}
                        onClick={() => setSelectedChain(c.name)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-blue-50/70 dark:bg-blue-950/30'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2.5 pl-5 pr-2 font-mono text-slate-400 dark:text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {c.name}
                          </span>
                          {c.tokenSymbol && (
                            <span className="ml-2 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                              {c.tokenSymbol}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                          {c.protocolCount}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-medium text-slate-900 dark:text-slate-100">
                          {formatUsd(c.tvl)}
                        </td>
                        <td className="py-2.5 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-2.5">
                            <div className="w-24 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-xs overflow-hidden hidden sm:block">
                              <div
                                className="h-full bg-blue-600 dark:bg-blue-500"
                                style={{ width: `${Math.min(100, Math.max(2, c.share))}%` }}
                              />
                            </div>
                            <span className="font-mono text-slate-600 dark:text-slate-300 w-12 text-right">
                              {c.share.toFixed(2)}%
                            </span>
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

import {
  Activity,
  BarChart3,
  Download,
  GitCompareArrows,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Percent,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChainsView } from './components/ChainsView';
import { CompareView } from './components/CompareView';
import { DexFeesView } from './components/DexFeesView';
import { OverviewView } from './components/OverviewView';
import { ProtocolAvatar } from './components/ProtocolAvatar';
import { ProtocolDetailDrawer } from './components/ProtocolDetailDrawer';
import { ProtocolsView } from './components/ProtocolsView';
import { YieldsView } from './components/YieldsView';
import { exportToCsv, formatUsd } from './lib/format';
import type { OverviewResponse } from './types/defi';

type NavSection = 'overview' | 'protocols' | 'chains' | 'yields' | 'dex-fees' | 'compare';

interface ExportPayload {
  filename: string;
  headers: string[];
  rows: Array<Array<string | number | null>>;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'protocols', label: 'Protocols', icon: Layers },
  { id: 'chains', label: 'Chains', icon: Activity },
  { id: 'yields', label: 'Yields', icon: Percent },
  { id: 'dex-fees', label: 'DEX & Fees', icon: BarChart3 },
  { id: 'compare', label: 'Compare', icon: GitCompareArrows },
];

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  protocols: 'Protocols',
  chains: 'Chains',
  yields: 'Yield Pools',
  'dex-fees': 'DEX & Fees',
  compare: 'Compare',
};

export default function App() {
  const [section, setSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('meridian_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [selectedProtocolSlug, setSelectedProtocolSlug] = useState<string | null>(null);
  const [protocolCategoryFilter, setProtocolCategoryFilter] = useState<string>('All');
  const [protocolSearchQuery, setProtocolSearchQuery] = useState<string>('');
  const [selectedChain, setSelectedChain] = useState<string>('Ethereum');

  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('meridian_watchlist');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [compareSlugs, setCompareSlugs] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('meridian_compare');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const exportGeneratorRef = useRef<(() => ExportPayload) | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('meridian_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('meridian_watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  useEffect(() => {
    localStorage.setItem('meridian_compare', JSON.stringify(compareSlugs));
  }, [compareSlugs]);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await fetch('/api/overview');
      if (!res.ok) throw new Error('Unable to reach DeFi data feed');
      const json = (await res.json()) as OverviewResponse;
      setOverview(json);
      setCompareSlugs((prev) => {
        if (prev.length > 0) return prev;
        return json.topProtocols.slice(0, 3).map((p) => p.slug);
      });
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'Failed to load DeFi overview');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const toggleWatchlist = useCallback((slug: string) => {
    setWatchlist((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );
  }, []);

  const toggleCompare = useCallback((slug: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 4) return [...prev.slice(1), slug];
      return [...prev, slug];
    });
  }, []);

  const registerExport = useCallback((fn: () => ExportPayload) => {
    exportGeneratorRef.current = fn;
  }, []);

  useEffect(() => {
    if (section === 'overview' && overview) {
      exportGeneratorRef.current = () => ({
        filename: 'meridian-top-protocols.csv',
        headers: ['Rank', 'Protocol', 'Symbol', 'Category', 'TVL (USD)', '1d %', '7d %', 'Market Cap (USD)'],
        rows: overview.topProtocols.map((p, i) => [
          i + 1,
          p.name,
          p.symbol || '',
          p.category,
          Math.round(p.tvl),
          p.change_1d !== null ? p.change_1d.toFixed(2) : '',
          p.change_7d !== null ? p.change_7d.toFixed(2) : '',
          p.mcap ? Math.round(p.mcap) : '',
        ]),
      });
    }
  }, [section, overview]);

  const handleExportCsv = () => {
    if (!exportGeneratorRef.current) return;
    const payload = exportGeneratorRef.current();
    exportToCsv(payload.filename, payload.headers, payload.rows);
  };

  const quickSearchMatches = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q || !overview) return [];
    return overview.topProtocols
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.symbol && p.symbol.toLowerCase().includes(q)) ||
          p.slug.toLowerCase().includes(q),
      )
      .slice(0, 7);
  }, [globalSearch, overview]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    setProtocolSearchQuery(globalSearch.trim());
    setProtocolCategoryFilter('All');
    setSection('protocols');
    setSearchFocused(false);
  };

  const navigateSection = (target: NavSection) => {
    setSection(target);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E131D]">
        <div className="h-14 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigateSection('overview')}
            className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Meridian
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateSection(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'compare' && compareSlugs.length > 0 && (
                  <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                    {compareSlugs.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="font-medium text-slate-700 dark:text-slate-300">
            Data Coverage
          </div>
          <div>On-chain TVL, Yields, DEX & Fees via DeFiLlama</div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/60"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-64 h-full bg-white dark:bg-[#0E131D] border-r border-slate-200 dark:border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Meridian
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateSection(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-medium rounded-md transition-colors ${
                      active
                        ? 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sticky top-0 z-30 bg-white/95 dark:bg-[#0E131D]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs whitespace-nowrap shrink-0">
              <span className="text-slate-400 dark:text-slate-500 lg:hidden font-display font-bold text-slate-900 dark:text-white">
                Meridian
              </span>
              <span className="text-slate-300 dark:text-slate-700 lg:hidden" aria-hidden="true">
                /
              </span>
              <span className="text-slate-500 dark:text-slate-400 hidden lg:inline">
                DeFi Ledger
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden lg:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 dark:text-white">
                {SECTION_TITLES[section]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div ref={searchContainerRef} className="relative hidden md:block w-64">
              <form onSubmit={handleSearchSubmit}>
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={globalSearch}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Jump to protocol..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </form>

              {searchFocused && quickSearchMatches.length > 0 && (
                <div className="absolute right-0 left-0 top-full mt-1.5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-md shadow-xl z-40 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {quickSearchMatches.map((p) => (
                    <button
                      key={p.slug}
                      type="button"
                      onClick={() => {
                        setSelectedProtocolSlug(p.slug);
                        setSearchFocused(false);
                      }}
                      className="w-full px-3 py-2 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <ProtocolAvatar src={p.logo} name={p.name} size="sm" />
                        <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                          {p.name}
                        </span>
                      </div>
                      <span className="font-mono text-slate-500 dark:text-slate-400 ml-2 shrink-0">
                        {formatUsd(p.tvl)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {section !== 'compare' && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="p-2 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {section === 'overview' && (
            <OverviewView
              data={overview}
              loading={overviewLoading}
              error={overviewError}
              onRetry={loadOverview}
              onSelectProtocol={(slug) => setSelectedProtocolSlug(slug)}
              onSelectChain={(chainName) => {
                setSelectedChain(chainName);
                setSection('chains');
              }}
              onNavigateProtocols={(categoryName) => {
                setProtocolCategoryFilter(categoryName || 'All');
                setSection('protocols');
              }}
              watchlist={watchlist}
              onToggleWatchlist={toggleWatchlist}
              compareSlugs={compareSlugs}
              onToggleCompare={toggleCompare}
            />
          )}

          {section === 'protocols' && (
            <ProtocolsView
              initialCategory={protocolCategoryFilter}
              initialSearch={protocolSearchQuery}
              onSelectProtocol={(slug) => setSelectedProtocolSlug(slug)}
              watchlist={watchlist}
              onToggleWatchlist={toggleWatchlist}
              compareSlugs={compareSlugs}
              onToggleCompare={toggleCompare}
              onRegisterExport={registerExport}
            />
          )}

          {section === 'chains' && (
            <ChainsView
              initialChain={selectedChain}
              onSelectProtocol={(slug) => setSelectedProtocolSlug(slug)}
              onRegisterExport={registerExport}
            />
          )}

          {section === 'yields' && (
            <YieldsView
              onSelectProtocolSlug={(projectSlug) => setSelectedProtocolSlug(projectSlug)}
              onRegisterExport={registerExport}
            />
          )}

          {section === 'dex-fees' && (
            <DexFeesView
              onSelectProtocol={(slug) => setSelectedProtocolSlug(slug)}
              onRegisterExport={registerExport}
            />
          )}

          {section === 'compare' && (
            <CompareView
              slugs={compareSlugs}
              availableProtocols={overview?.topProtocols || []}
              onAddSlug={(slug) =>
                setCompareSlugs((prev) => (prev.includes(slug) || prev.length >= 4 ? prev : [...prev, slug]))
              }
              onRemoveSlug={(slug) => setCompareSlugs((prev) => prev.filter((s) => s !== slug))}
              onSelectProtocol={(slug) => setSelectedProtocolSlug(slug)}
            />
          )}
        </main>
      </div>

      <ProtocolDetailDrawer
        slug={selectedProtocolSlug}
        onClose={() => setSelectedProtocolSlug(null)}
        watchlist={watchlist}
        onToggleWatchlist={toggleWatchlist}
        compareSlugs={compareSlugs}
        onToggleCompare={toggleCompare}
      />
    </div>
  );
}

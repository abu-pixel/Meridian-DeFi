import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const CACHE_TTL_MS = 5 * 60 * 1000;

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

async function fetchJsonCached<T>(key: string, url: string, ttlMs = CACHE_TTL_MS): Promise<T> {
  const cached = cache.get(key) as CacheEntry<T> | undefined;
  const now = Date.now();
  if (cached && now - cached.fetchedAt < ttlMs) {
    return cached.data;
  }

  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'Meridian-DeFi-Terminal/1.0',
        },
      });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`Upstream error ${res.status} for ${url}`);
      }
      const data = (await res.json()) as T;
      cache.set(key, { data, fetchedAt: Date.now() });
      return data;
    } catch (err) {
      if (cached) {
        return cached.data;
      }
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

interface RawProtocol {
  id: string;
  name: string;
  slug: string;
  symbol?: string | null;
  logo?: string | null;
  category?: string;
  chain?: string;
  chains?: string[];
  tvl?: number;
  mcap?: number | null;
  change_1h?: number | null;
  change_1d?: number | null;
  change_7d?: number | null;
  audits?: string | null;
  audit_links?: string[];
  url?: string | null;
  twitter?: string | null;
  listedAt?: number | null;
}

interface RawChain {
  name: string;
  tvl: number;
  tokenSymbol?: string | null;
  chainId?: number | string | null;
}

interface RawHistPoint {
  date: number;
  tvl: number;
}

interface RawDimensionResponse {
  total24h?: number;
  total7d?: number;
  total30d?: number;
  change_1d?: number | null;
  protocols?: Array<{
    id?: string;
    defillamaId?: string;
    name?: string;
    displayName?: string;
    slug?: string;
    logo?: string | null;
    category?: string | null;
    chains?: string[];
    total24h?: number | null;
    total7d?: number | null;
    total30d?: number | null;
    totalAllTime?: number | null;
    change_1d?: number | null;
    change_7d?: number | null;
    change_1m?: number | null;
  }>;
}

interface RawYieldResponse {
  status: string;
  data: Array<{
    pool: string;
    chain: string;
    project: string;
    symbol: string;
    tvlUsd: number;
    apy: number;
    apyBase: number | null;
    apyReward: number | null;
    apyMean30d: number | null;
    apyPct1D: number | null;
    apyPct7D: number | null;
    stablecoin: boolean;
    ilRisk: string;
    exposure: string;
    outlier?: boolean;
    poolMeta: string | null;
  }>;
}

interface RawProtocolDetail {
  id?: string;
  name?: string;
  slug?: string;
  symbol?: string | null;
  logo?: string | null;
  description?: string | null;
  url?: string | null;
  twitter?: string | null;
  github?: string[];
  category?: string | null;
  mcap?: number | null;
  chains?: string[];
  currentChainTvls?: Record<string, number>;
  tvl?: Array<{ date: number; totalLiquidityUSD: number }>;
  hallmarks?: Array<[number, string]>;
  raises?: Array<{
    date: number;
    round?: string | null;
    amount?: number | null;
    leadInvestors?: string[];
    otherInvestors?: string[];
    valuation?: string | number | null;
  }>;
  hacks?: Array<{
    date: number;
    amount?: number | null;
    classification?: string | null;
    technique?: string | null;
  }>;
  audits?: string | null;
  audit_links?: string[];
}

function normalizeProtocol(p: RawProtocol) {
  return {
    id: String(p.id),
    name: p.name,
    slug: p.slug,
    symbol: p.symbol || null,
    logo: p.logo || null,
    category: p.category || 'Uncategorized',
    chain: p.chain || (p.chains && p.chains[0]) || 'Multi-Chain',
    chains: Array.isArray(p.chains) ? p.chains : [],
    tvl: typeof p.tvl === 'number' && Number.isFinite(p.tvl) ? p.tvl : 0,
    mcap: typeof p.mcap === 'number' && Number.isFinite(p.mcap) && p.mcap > 0 ? p.mcap : null,
    change_1h: typeof p.change_1h === 'number' && Number.isFinite(p.change_1h) ? p.change_1h : null,
    change_1d: typeof p.change_1d === 'number' && Number.isFinite(p.change_1d) ? p.change_1d : null,
    change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
    audits: p.audits || null,
    url: p.url || null,
    twitter: p.twitter || null,
    listedAt: p.listedAt || null,
  };
}

function getProtocols(): Promise<RawProtocol[]> {
  return fetchJsonCached<RawProtocol[]>('protocols', 'https://api.llama.fi/protocols');
}

function getChains(): Promise<RawChain[]> {
  return fetchJsonCached<RawChain[]>('chains', 'https://api.llama.fi/v2/chains');
}

function getGlobalHistory(): Promise<RawHistPoint[]> {
  return fetchJsonCached<RawHistPoint[]>('global_history', 'https://api.llama.fi/v2/historicalChainTvl');
}

function getDexsOverview(): Promise<RawDimensionResponse> {
  return fetchJsonCached<RawDimensionResponse>(
    'dexs',
    'https://api.llama.fi/overview/dexs?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true',
  );
}

function getFeesOverview(): Promise<RawDimensionResponse> {
  return fetchJsonCached<RawDimensionResponse>(
    'fees',
    'https://api.llama.fi/overview/fees?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true',
  );
}

function getYieldsPools(): Promise<RawYieldResponse> {
  return fetchJsonCached<RawYieldResponse>('yields', 'https://yields.llama.fi/pools');
}

function computeChainProtocolCounts(protocols: RawProtocol[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const p of protocols) {
    if (p.category === 'CEX') continue;
    for (const c of p.chains || []) {
      counts.set(c, (counts.get(c) || 0) + 1);
    }
  }
  return counts;
}

async function startServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get('/api/overview', async (_req, res) => {
    try {
      const [rawProtocols, rawChains, rawHistory, rawDexs, rawFees] = await Promise.all([
        getProtocols(),
        getChains(),
        getGlobalHistory(),
        getDexsOverview().catch(() => ({ total24h: 0, change_1d: null, protocols: [] })),
        getFeesOverview().catch(() => ({ total24h: 0, change_1d: null, protocols: [] })),
      ]);

      const defiProtocols = rawProtocols
        .filter((p) => p.category !== 'CEX' && typeof p.tvl === 'number' && p.tvl > 0)
        .sort((a, b) => (b.tvl || 0) - (a.tvl || 0));

      const totalTvl = rawHistory.length > 0
        ? rawHistory[rawHistory.length - 1].tvl
        : defiProtocols.reduce((sum, p) => sum + (p.tvl || 0), 0);

      let totalTvlChange24h: number | null = null;
      if (rawHistory.length >= 2) {
        const latest = rawHistory[rawHistory.length - 1].tvl;
        const prev = rawHistory[rawHistory.length - 2].tvl;
        if (prev > 0) {
          totalTvlChange24h = ((latest - prev) / prev) * 100;
        }
      }

      const categoryTotals = new Map<string, { tvl: number; count: number }>();
      for (const p of defiProtocols) {
        const cat = p.category || 'Other';
        const entry = categoryTotals.get(cat) || { tvl: 0, count: 0 };
        entry.tvl += p.tvl || 0;
        entry.count += 1;
        categoryTotals.set(cat, entry);
      }

      const sumCatTvl = Array.from(categoryTotals.values()).reduce((s, x) => s + x.tvl, 0) || 1;
      const categoryBreakdown = Array.from(categoryTotals.entries())
        .map(([category, info]) => ({
          category,
          tvl: info.tvl,
          count: info.count,
          share: (info.tvl / sumCatTvl) * 100,
        }))
        .sort((a, b) => b.tvl - a.tvl)
        .slice(0, 14);

      const chainCounts = computeChainProtocolCounts(rawProtocols);
      const validChains = rawChains
        .filter((c) => typeof c.tvl === 'number' && c.tvl > 0)
        .sort((a, b) => b.tvl - a.tvl);
      const sumChainTvl = validChains.reduce((s, c) => s + c.tvl, 0) || 1;

      const topChains = validChains.slice(0, 15).map((c) => ({
        name: c.name,
        tvl: c.tvl,
        share: (c.tvl / sumChainTvl) * 100,
        tokenSymbol: c.tokenSymbol || null,
        protocolCount: chainCounts.get(c.name) || 0,
        chainId: c.chainId ?? null,
      }));

      const categories = Array.from(categoryTotals.entries())
        .sort((a, b) => b[1].tvl - a[1].tvl)
        .map(([cat]) => cat)
        .slice(0, 30);

      const chains = validChains.slice(0, 40).map((c) => c.name);

      res.json({
        summary: {
          totalTvl,
          totalTvlChange24h,
          dexVolume24h: rawDexs.total24h || 0,
          dexChange24h: rawDexs.change_1d ?? null,
          fees24h: rawFees.total24h || 0,
          feesChange24h: rawFees.change_1d ?? null,
          activeProtocolsCount: defiProtocols.length,
          activeChainsCount: validChains.length,
          updatedAt: Date.now(),
        },
        tvlHistory: rawHistory.slice(-1460),
        categoryBreakdown,
        topChains,
        topProtocols: defiProtocols.slice(0, 100).map(normalizeProtocol),
        categories,
        chains,
      });
    } catch (err) {
      console.error('Error in /api/overview:', err);
      res.status(502).json({ error: 'Failed to load DeFi market overview from DeFiLlama' });
    }
  });

  app.get('/api/protocols', async (req, res) => {
    try {
      const rawProtocols = await getProtocols();
      const search = String(req.query.search || '').trim().toLowerCase();
      const category = String(req.query.category || 'All');
      const chain = String(req.query.chain || 'All');
      const includeCex = req.query.includeCex === 'true';
      const sortBy = String(req.query.sortBy || 'tvl');
      const sortDir = req.query.sortDir === 'asc' ? 1 : -1;
      const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);
      const offset = Math.max(Number(req.query.offset) || 0, 0);

      let filtered = rawProtocols.filter((p) => {
        if (!includeCex && p.category === 'CEX') return false;
        if (typeof p.tvl !== 'number' || p.tvl <= 0) return false;
        if (category !== 'All' && p.category !== category) return false;
        if (chain !== 'All' && !(p.chains || []).includes(chain)) return false;
        if (search) {
          const hay = `${p.name} ${p.symbol || ''} ${p.category || ''} ${p.slug}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      filtered = filtered.sort((a, b) => {
        const getVal = (item: RawProtocol): number => {
          switch (sortBy) {
            case 'change_1d':
              return item.change_1d ?? -Infinity;
            case 'change_7d':
              return item.change_7d ?? -Infinity;
            case 'mcap':
              return item.mcap ?? -Infinity;
            case 'tvlMcap':
              return item.mcap && item.mcap > 0 && item.tvl ? item.tvl / item.mcap : -Infinity;
            case 'tvl':
            default:
              return item.tvl ?? 0;
          }
        };
        return (getVal(a) - getVal(b)) * sortDir;
      });

      const catSet = new Map<string, number>();
      const chainSet = new Map<string, number>();
      for (const p of rawProtocols) {
        if (!includeCex && p.category === 'CEX') continue;
        if (!p.tvl || p.tvl <= 0) continue;
        if (p.category) catSet.set(p.category, (catSet.get(p.category) || 0) + p.tvl);
        for (const c of p.chains || []) {
          chainSet.set(c, (chainSet.get(c) || 0) + p.tvl);
        }
      }

      const categories = Array.from(catSet.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k)
        .slice(0, 30);

      const chains = Array.from(chainSet.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k)
        .slice(0, 40);

      res.json({
        total: filtered.length,
        categories,
        chains,
        items: filtered.slice(offset, offset + limit).map(normalizeProtocol),
      });
    } catch (err) {
      console.error('Error in /api/protocols:', err);
      res.status(502).json({ error: 'Failed to load protocols list' });
    }
  });

  app.get('/api/protocol/:slug', async (req, res) => {
    const slug = String(req.params.slug || '').trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(slug)) {
      res.status(400).json({ error: 'Invalid protocol slug' });
      return;
    }

    try {
      const [detail, allProtocols, dexs, fees] = await Promise.all([
        fetchJsonCached<RawProtocolDetail>(
          `protocol_${slug}`,
          `https://api.llama.fi/protocol/${encodeURIComponent(slug)}`,
        ),
        getProtocols().catch(() => [] as RawProtocol[]),
        getDexsOverview().catch(() => ({ protocols: [] } as RawDimensionResponse)),
        getFeesOverview().catch(() => ({ protocols: [] } as RawDimensionResponse)),
      ]);

      const summaryMatch = allProtocols.find((p) => p.slug === slug);
      const tvlHistory = (detail.tvl || [])
        .filter((pt) => typeof pt.totalLiquidityUSD === 'number')
        .map((pt) => ({ date: pt.date, tvl: pt.totalLiquidityUSD }));

      const currentTvl =
        tvlHistory.length > 0
          ? tvlHistory[tvlHistory.length - 1].tvl
          : summaryMatch?.tvl || 0;

      const rawChainTvls = detail.currentChainTvls || {};
      const excludeSuffixes = ['-borrowed', '-staking', '-pool2', '-vesting', '-offers', '-dcAndGame'];
      const excludeKeys = new Set(['borrowed', 'staking', 'pool2', 'vesting', 'offers', 'Treasury']);

      const chainEntries = Object.entries(rawChainTvls)
        .filter(([k, v]) => {
          if (typeof v !== 'number' || v <= 0) return false;
          if (excludeKeys.has(k)) return false;
          return !excludeSuffixes.some((sfx) => k.endsWith(sfx));
        })
        .sort((a, b) => b[1] - a[1]);

      const chainTotal = chainEntries.reduce((s, [, v]) => s + v, 0) || 1;
      const chainBreakdown = chainEntries.map(([chain, tvl]) => ({
        chain,
        tvl,
        share: (tvl / chainTotal) * 100,
      }));

      const dexMatch = (dexs.protocols || []).find(
        (d) => d.slug === slug || d.name?.toLowerCase() === detail.name?.toLowerCase(),
      );
      const feeMatch = (fees.protocols || []).find(
        (f) => f.slug === slug || f.name?.toLowerCase() === detail.name?.toLowerCase(),
      );

      res.json({
        id: String(detail.id || summaryMatch?.id || slug),
        name: detail.name || summaryMatch?.name || slug,
        slug,
        symbol: detail.symbol || summaryMatch?.symbol || null,
        logo: detail.logo || summaryMatch?.logo || null,
        description: detail.description || null,
        url: detail.url || summaryMatch?.url || null,
        twitter: detail.twitter || summaryMatch?.twitter || null,
        github: Array.isArray(detail.github) ? detail.github : [],
        category: detail.category || summaryMatch?.category || null,
        mcap: detail.mcap ?? summaryMatch?.mcap ?? null,
        currentTvl,
        change_1d: summaryMatch?.change_1d ?? null,
        change_7d: summaryMatch?.change_7d ?? null,
        chains: Array.isArray(detail.chains) ? detail.chains : summaryMatch?.chains || [],
        chainBreakdown,
        tvlHistory,
        hallmarks: (detail.hallmarks || [])
          .filter((h) => Array.isArray(h) && h.length >= 2)
          .map(([date, label]) => ({ date: Number(date), label: String(label) })),
        raises: (detail.raises || []).map((r) => ({
          date: r.date,
          round: r.round || null,
          amount: r.amount ?? null,
          leadInvestors: r.leadInvestors || [],
          otherInvestors: r.otherInvestors || [],
          valuation: r.valuation ?? null,
        })),
        hacks: (detail.hacks || []).map((h) => ({
          date: h.date,
          amount: h.amount ?? null,
          classification: h.classification || null,
          technique: h.technique || null,
        })),
        dexVolume24h: dexMatch?.total24h ?? null,
        dexVolume7d: dexMatch?.total7d ?? null,
        fees24h: feeMatch?.total24h ?? null,
        fees7d: feeMatch?.total7d ?? null,
        audits: detail.audits || summaryMatch?.audits || null,
        auditLinks: detail.audit_links || summaryMatch?.audit_links || [],
      });
    } catch (err) {
      console.error(`Error in /api/protocol/${slug}:`, err);
      res.status(502).json({ error: `Failed to load protocol details for ${slug}` });
    }
  });

  app.get('/api/chains', async (_req, res) => {
    try {
      const [rawChains, rawProtocols] = await Promise.all([
        getChains(),
        getProtocols().catch(() => [] as RawProtocol[]),
      ]);
      const counts = computeChainProtocolCounts(rawProtocols);
      const valid = rawChains
        .filter((c) => typeof c.tvl === 'number' && c.tvl > 0)
        .sort((a, b) => b.tvl - a.tvl);

      const totalTvl = valid.reduce((s, c) => s + c.tvl, 0) || 1;
      res.json({
        totalTvl,
        items: valid.map((c) => ({
          name: c.name,
          tvl: c.tvl,
          share: (c.tvl / totalTvl) * 100,
          tokenSymbol: c.tokenSymbol || null,
          protocolCount: counts.get(c.name) || 0,
          chainId: c.chainId ?? null,
        })),
      });
    } catch (err) {
      console.error('Error in /api/chains:', err);
      res.status(502).json({ error: 'Failed to load chains data' });
    }
  });

  app.get('/api/chains/:chain/history', async (req, res) => {
    const chain = String(req.params.chain || '').trim();
    if (!/^[a-zA-Z0-9 ._()-]+$/.test(chain)) {
      res.status(400).json({ error: 'Invalid chain name' });
      return;
    }

    try {
      const [history, rawProtocols] = await Promise.all([
        fetchJsonCached<RawHistPoint[]>(
          `chain_hist_${chain}`,
          `https://api.llama.fi/v2/historicalChainTvl/${encodeURIComponent(chain)}`,
        ),
        getProtocols().catch(() => [] as RawProtocol[]),
      ]);

      const topProtocols = rawProtocols
        .filter((p) => p.category !== 'CEX' && (p.chains || []).includes(chain) && (p.tvl || 0) > 0)
        .sort((a, b) => (b.tvl || 0) - (a.tvl || 0))
        .slice(0, 20)
        .map(normalizeProtocol);

      res.json({
        chain,
        currentTvl: history.length > 0 ? history[history.length - 1].tvl : 0,
        history: history.slice(-1460),
        topProtocols,
      });
    } catch (err) {
      console.error(`Error in /api/chains/${chain}/history:`, err);
      res.status(502).json({ error: `Failed to load history for ${chain}` });
    }
  });

  app.get('/api/yields', async (req, res) => {
    try {
      const raw = await getYieldsPools();
      const search = String(req.query.search || '').trim().toLowerCase();
      const chain = String(req.query.chain || 'All');
      const stablecoinOnly = req.query.stablecoinOnly === 'true';
      const noIl = req.query.noIl === 'true';
      const minTvl = Math.max(Number(req.query.minTvl) || 1_000_000, 0);
      const sortBy = String(req.query.sortBy || 'tvlUsd');
      const sortDir = req.query.sortDir === 'asc' ? 1 : -1;
      const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 250);

      const validPools = (raw.data || []).filter((p) => {
        if (p.outlier) return false;
        if (!p.tvlUsd || p.tvlUsd < minTvl) return false;
        if (typeof p.apy !== 'number' || !Number.isFinite(p.apy) || p.apy > 5000) return false;
        if (chain !== 'All' && p.chain !== chain) return false;
        if (stablecoinOnly && !p.stablecoin) return false;
        if (noIl && p.ilRisk !== 'no') return false;
        if (search) {
          const hay = `${p.symbol} ${p.project} ${p.chain} ${p.poolMeta || ''}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const chainTotals = new Map<string, number>();
      for (const p of raw.data || []) {
        if (p.tvlUsd > 100_000) {
          chainTotals.set(p.chain, (chainTotals.get(p.chain) || 0) + p.tvlUsd);
        }
      }
      const chains = Array.from(chainTotals.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k)
        .slice(0, 30);

      const sorted = validPools.sort((a, b) => {
        const getVal = (item: typeof validPools[number]): number => {
          switch (sortBy) {
            case 'apy':
              return item.apy ?? -Infinity;
            case 'apyBase':
              return item.apyBase ?? -Infinity;
            case 'apyReward':
              return item.apyReward ?? -Infinity;
            case 'apyMean30d':
              return item.apyMean30d ?? -Infinity;
            case 'tvlUsd':
            default:
              return item.tvlUsd ?? 0;
          }
        };
        return (getVal(a) - getVal(b)) * sortDir;
      });

      res.json({
        total: sorted.length,
        chains,
        pools: sorted.slice(0, limit).map((p) => ({
          pool: p.pool,
          chain: p.chain,
          project: p.project,
          symbol: p.symbol,
          tvlUsd: p.tvlUsd,
          apy: p.apy,
          apyBase: p.apyBase,
          apyReward: p.apyReward,
          apyMean30d: p.apyMean30d,
          apyPct1D: p.apyPct1D,
          apyPct7D: p.apyPct7D,
          stablecoin: p.stablecoin,
          ilRisk: p.ilRisk,
          exposure: p.exposure,
          poolMeta: p.poolMeta,
        })),
      });
    } catch (err) {
      console.error('Error in /api/yields:', err);
      res.status(502).json({ error: 'Failed to load yields data' });
    }
  });

  app.get('/api/dexs', async (_req, res) => {
    try {
      const data = await getDexsOverview();
      const protocols = (data.protocols || [])
        .filter((p) => (p.total24h || 0) > 0 || (p.total7d || 0) > 0)
        .sort((a, b) => (b.total24h || 0) - (a.total24h || 0))
        .slice(0, 150)
        .map((p) => ({
          id: String(p.defillamaId || p.id || p.slug || p.name),
          name: p.name || p.displayName || 'Unknown',
          displayName: p.displayName || p.name || 'Unknown',
          slug: p.slug || '',
          logo: p.logo || null,
          category: p.category || 'Dexs',
          chains: p.chains || [],
          total24h: p.total24h ?? null,
          total7d: p.total7d ?? null,
          total30d: p.total30d ?? null,
          totalAllTime: p.totalAllTime ?? null,
          change_1d: p.change_1d ?? null,
          change_7d: p.change_7d ?? null,
          change_1m: p.change_1m ?? null,
        }));

      res.json({
        total24h: data.total24h || 0,
        total7d: data.total7d || 0,
        total30d: data.total30d || 0,
        change_1d: data.change_1d ?? null,
        protocols,
      });
    } catch (err) {
      console.error('Error in /api/dexs:', err);
      res.status(502).json({ error: 'Failed to load DEX volume data' });
    }
  });

  app.get('/api/fees', async (_req, res) => {
    try {
      const data = await getFeesOverview();
      const protocols = (data.protocols || [])
        .filter((p) => (p.total24h || 0) > 0 || (p.total7d || 0) > 0)
        .sort((a, b) => (b.total24h || 0) - (a.total24h || 0))
        .slice(0, 150)
        .map((p) => ({
          id: String(p.defillamaId || p.id || p.slug || p.name),
          name: p.name || p.displayName || 'Unknown',
          displayName: p.displayName || p.name || 'Unknown',
          slug: p.slug || '',
          logo: p.logo || null,
          category: p.category || 'Fees',
          chains: p.chains || [],
          total24h: p.total24h ?? null,
          total7d: p.total7d ?? null,
          total30d: p.total30d ?? null,
          totalAllTime: p.totalAllTime ?? null,
          change_1d: p.change_1d ?? null,
          change_7d: p.change_7d ?? null,
          change_1m: p.change_1m ?? null,
        }));

      res.json({
        total24h: data.total24h || 0,
        total7d: data.total7d || 0,
        total30d: data.total30d || 0,
        change_1d: data.change_1d ?? null,
        protocols,
      });
    } catch (err) {
      console.error('Error in /api/fees:', err);
      res.status(502).json({ error: 'Failed to load protocol fees data' });
    }
  });

  app.get('/api/compare', async (req, res) => {
    const rawSlugs = String(req.query.slugs || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^[a-zA-Z0-9._-]+$/.test(s))
      .slice(0, 4);

    if (rawSlugs.length === 0) {
      res.json({ protocols: [] });
      return;
    }

    try {
      const allProtocols = await getProtocols().catch(() => [] as RawProtocol[]);
      const results = await Promise.all(
        rawSlugs.map(async (slug) => {
          const detail = await fetchJsonCached<RawProtocolDetail>(
            `protocol_${slug}`,
            `https://api.llama.fi/protocol/${encodeURIComponent(slug)}`,
          );
          const summary = allProtocols.find((p) => p.slug === slug);
          const tvlHistory = (detail.tvl || [])
            .filter((pt) => typeof pt.totalLiquidityUSD === 'number')
            .slice(-730)
            .map((pt) => ({ date: pt.date, tvl: pt.totalLiquidityUSD }));

          return {
            slug,
            name: detail.name || summary?.name || slug,
            symbol: detail.symbol || summary?.symbol || null,
            logo: detail.logo || summary?.logo || null,
            category: detail.category || summary?.category || null,
            currentTvl:
              tvlHistory.length > 0
                ? tvlHistory[tvlHistory.length - 1].tvl
                : summary?.tvl || 0,
            mcap: detail.mcap ?? summary?.mcap ?? null,
            change_1d: summary?.change_1d ?? null,
            change_7d: summary?.change_7d ?? null,
            chainsCount: (detail.chains || summary?.chains || []).length,
            tvlHistory,
          };
        }),
      );

      res.json({ protocols: results });
    } catch (err) {
      console.error('Error in /api/compare:', err);
      res.status(502).json({ error: 'Failed to compare selected protocols' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Meridian DeFi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

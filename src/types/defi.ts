export interface TvlPoint {
  date: number;
  tvl: number;
}

export interface ProtocolSummary {
  id: string;
  name: string;
  slug: string;
  symbol: string | null;
  logo: string | null;
  category: string;
  chain: string;
  chains: string[];
  tvl: number;
  mcap: number | null;
  change_1h: number | null;
  change_1d: number | null;
  change_7d: number | null;
  audits: string | null;
  url: string | null;
  twitter: string | null;
  listedAt: number | null;
}

export interface CategoryStat {
  category: string;
  tvl: number;
  count: number;
  share: number;
}

export interface ChainSummary {
  name: string;
  tvl: number;
  share: number;
  tokenSymbol: string | null;
  protocolCount: number;
  chainId: number | string | null;
}

export interface OverviewResponse {
  summary: {
    totalTvl: number;
    totalTvlChange24h: number | null;
    dexVolume24h: number;
    dexChange24h: number | null;
    fees24h: number;
    feesChange24h: number | null;
    activeProtocolsCount: number;
    activeChainsCount: number;
    updatedAt: number;
  };
  tvlHistory: TvlPoint[];
  categoryBreakdown: CategoryStat[];
  topChains: ChainSummary[];
  topProtocols: ProtocolSummary[];
  categories: string[];
  chains: string[];
}

export interface ProtocolsResponse {
  total: number;
  categories: string[];
  chains: string[];
  items: ProtocolSummary[];
}

export interface ProtocolRaise {
  date: number;
  round: string | null;
  amount: number | null;
  leadInvestors: string[];
  otherInvestors: string[];
  valuation: string | number | null;
}

export interface ProtocolHack {
  date: number;
  amount: number | null;
  classification: string | null;
  technique: string | null;
}

export interface ProtocolDetail {
  id: string;
  name: string;
  slug: string;
  symbol: string | null;
  logo: string | null;
  description: string | null;
  url: string | null;
  twitter: string | null;
  github: string[];
  category: string | null;
  mcap: number | null;
  currentTvl: number;
  change_1d: number | null;
  change_7d: number | null;
  chains: string[];
  chainBreakdown: Array<{ chain: string; tvl: number; share: number }>;
  tvlHistory: TvlPoint[];
  hallmarks: Array<{ date: number; label: string }>;
  raises: ProtocolRaise[];
  hacks: ProtocolHack[];
  dexVolume24h: number | null;
  dexVolume7d: number | null;
  fees24h: number | null;
  fees7d: number | null;
  audits: string | null;
  auditLinks: string[];
}

export interface ChainHistoryResponse {
  chain: string;
  currentTvl: number;
  history: TvlPoint[];
  topProtocols: ProtocolSummary[];
}

export interface YieldPool {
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
  poolMeta: string | null;
}

export interface YieldsResponse {
  total: number;
  chains: string[];
  pools: YieldPool[];
}

export interface DimensionProtocol {
  id: string;
  name: string;
  displayName: string;
  slug: string;
  logo: string | null;
  category: string | null;
  chains: string[];
  total24h: number | null;
  total7d: number | null;
  total30d: number | null;
  totalAllTime: number | null;
  change_1d: number | null;
  change_7d: number | null;
  change_1m: number | null;
}

export interface DimensionsResponse {
  total24h: number;
  total7d: number;
  total30d: number;
  change_1d: number | null;
  protocols: DimensionProtocol[];
}

export interface CompareProtocolData {
  slug: string;
  name: string;
  symbol: string | null;
  logo: string | null;
  category: string | null;
  currentTvl: number;
  mcap: number | null;
  change_1d: number | null;
  change_7d: number | null;
  chainsCount: number;
  tvlHistory: TvlPoint[];
}

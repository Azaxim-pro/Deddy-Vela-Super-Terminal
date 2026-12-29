import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  ArrowUpRight,
  BarChart3,
  ChevronRight,
  Database,
  Loader2,
  RefreshCw,
  Search,
  Star,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ApiSyncPanel } from './ApiSyncPanel';
import { AssetLogo } from './AssetLogo';
import { useApiSyncState } from '../services/apiSyncTester';
import {
  ASSET_CATEGORIES,
  type AssetCategoryId,
} from '../services/assetCategories';
import {
  getCachedSymbolsSync,
  subscribeAllMarketTickers,
  type MarketTickerPatch,
} from '../services/binanceApi';
import {
  computeGlobalVolumeBreakdown,
  getGlobalMarketSnapshotSync,
  loadGlobalMarketIndex,
  patchGlobalSnapshotWithBinanceAssets,
  rankGlobalAssets,
  type GlobalAssetKind,
  type GlobalMarketSnapshot,
  type GlobalSourceListing,
} from '../services/globalMarketIndex';
import type { MarketType, SymbolAsset } from '../types/market';
import {
  BINANCE_OVERVIEW_META,
  FIN_SOURCES,
  GROUP_LABELS,
  registerDynamicFinInstrument,
  type FinInstrument,
  type FinSourceId,
} from '../services/financialSources';

export interface FavoriteAssetTarget {
  symbol: string;
  market: MarketType;
}

interface AssetHomeScreenProps {
  favorites: FavoriteAssetTarget[];
  onToggleFavorite: (symbol: string, market: MarketType) => Promise<void> | void;
  onSelectAsset: (asset: SymbolAsset) => void;
  onSelectFinInstrument?: (inst: FinInstrument) => void;
  /** Gerbang pencarian aset global lintas 21 API atau filter ke penyedia tertentu. */
  onOpenSearch: (provider?: 'global' | 'binance' | FinSourceId) => void;
  initialView?: AssetView;
}

const HOME_PAGE_SIZE = 200;
const ALL_CHARTABLE_FIN_SOURCES = FIN_SOURCES.filter((s) => s.chartable);
const TOTAL_API_COUNT = ALL_CHARTABLE_FIN_SOURCES.length + 1;

type AssetView = 'all' | 'ranking' | 'providers' | 'favorites';
type MarketFilter = 'all' | 'spot' | 'futures' | 'multi';

const CATEGORY_TONES: Record<string, string> = {
  MAJOR: 'from-[#D99B38]/14 to-[#D99B38]/4 text-[#F5C970]',
  LAYER1: 'from-[#C8A26A]/14 to-[#C8A26A]/4 text-[#E6CFA8]',
  DEFI_L2: 'from-[#A8A29E]/14 to-[#A8A29E]/4 text-[#E7E5E4]',
  AI_GAMING: 'from-[#22C58B]/12 to-[#22C58B]/4 text-[#6EE7B7]',
  MEME: 'from-[#E5484D]/12 to-[#E5484D]/4 text-[#F59A9D]',
  STABLE_FX: 'from-[#22C58B]/10 to-[#22C58B]/3 text-[#86EFAC]',
  ALT_OTHER: 'from-stone-500/12 to-stone-500/4 text-stone-200',
};

const KIND_LABEL: Record<GlobalAssetKind, string> = {
  spot: 'SPOT',
  futures: 'PERP',
  dex: 'DEX',
  fx: 'FX',
  stock: 'SAHAM',
  macro: 'MAKRO',
  downloader: 'LOKAL',
};

function compactUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '$0';
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(1)}K`;
  return `$${value.toFixed(0)}`;
}

function displayPrice(price: number, precision: number): string {
  if (!Number.isFinite(price) || price <= 0) return '–';
  const p = Math.min(10, Math.max(2, precision));
  return price.toLocaleString('en-US', {
    minimumFractionDigits: Math.min(p, price < 1 ? 4 : 2),
    maximumFractionDigits: p,
  });
}

export const AssetHomeScreen: React.FC<AssetHomeScreenProps> = ({
  favorites,
  onToggleFavorite,
  onSelectAsset,
  onSelectFinInstrument,
  onOpenSearch,
  initialView = 'all',
}) => {
  const [snapshot, setSnapshot] = useState<GlobalMarketSnapshot | null>(() =>
    getGlobalMarketSnapshotSync(),
  );
  const [view, setView] = useState<AssetView>(initialView);
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');
  const [category, setCategory] = useState<AssetCategoryId>('ALL');
  const [loading, setLoading] = useState(() => !getGlobalMarketSnapshotSync());
  const [refreshing, setRefreshing] = useState(false);
  const [feed, setFeed] = useState<'connecting' | 'live' | 'rest' | 'offline'>('connecting');
  const [lastUpdatedAt, setLastUpdatedAt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(HOME_PAGE_SIZE);
  const apiSyncState = useApiSyncState();
  const binanceMapRef = useRef<Map<string, SymbolAsset>>(new Map());

  const refresh = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    try {
      const next = await loadGlobalMarketIndex({
        force,
        timeoutMs: 5_000,
        onProgress: (snap) => {
          setSnapshot(snap);
          if (snap.items.length > 0) setLoading(false);
        },
      });
      setSnapshot(next);
      setLastUpdatedAt(next.updatedAt);
      setFeed(next.okSourceCount > 0 ? 'live' : 'offline');
      setError(
        next.okSourceCount === 0
          ? 'Sebagian besar API belum merespons. Menampilkan katalog tersimpan.'
          : null,
      );
    } catch (err) {
      setFeed('offline');
      setError(err instanceof Error ? err.message : 'Gagal memuat indeks aset global.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const cachedBinance = getCachedSymbolsSync('all');
    for (const a of cachedBinance) binanceMapRef.current.set(`${a.market}:${a.symbol}`, a);

    void refresh(false);

    const unsubscribe = subscribeAllMarketTickers(
      (patches: MarketTickerPatch[], source) => {
        if (!alive) return;
        const mutated: SymbolAsset[] = [];
        for (const p of patches) {
          const key = `${p.market}:${p.symbol}`;
          const prev = binanceMapRef.current.get(key);
          if (!prev) continue;
          const next: SymbolAsset = {
            ...prev,
            lastPrice: p.lastPrice,
            priceChangePercent: p.priceChangePercent,
            highPrice: p.highPrice,
            lowPrice: p.lowPrice,
            volume: p.volume,
            quoteVolume: p.quoteVolume,
          };
          binanceMapRef.current.set(key, next);
          mutated.push(next);
        }
        if (mutated.length > 0) {
          const patched = patchGlobalSnapshotWithBinanceAssets(mutated);
          if (patched) setSnapshot(patched);
        }
        setFeed(source === 'ws' || source === 'sse' ? 'live' : 'rest');
        setLastUpdatedAt(Date.now());
      },
      (mode) => {
        if (!alive) return;
        setFeed(mode === 'ws' || mode === 'sse' ? 'live' : mode === 'rest' ? 'rest' : 'connecting');
      },
    );

    const refreshTimer = window.setInterval(() => {
      void refresh(false);
    }, 180_000);
    return () => {
      alive = false;
      unsubscribe();
      window.clearInterval(refreshTimer);
    };
  }, [refresh]);

  const allGlobalItems = snapshot?.items ?? [];

  const marketItems = useMemo(() => {
    return allGlobalItems.filter((item) => {
      if (marketFilter === 'all') return true;
      if (marketFilter === 'spot') return item.kind === 'spot' || item.kind === 'dex';
      if (marketFilter === 'futures') return item.kind === 'futures';
      return item.kind === 'fx' || item.kind === 'stock' || item.kind === 'macro' || item.kind === 'downloader';
    });
  }, [allGlobalItems, marketFilter]);

  const breakdown = useMemo(
    () => computeGlobalVolumeBreakdown(marketItems),
    [marketItems],
  );

  const rankedCategories = useMemo(
    () => breakdown.categories.filter((item) => item.count > 0),
    [breakdown],
  );

  const favoriteSet = useMemo(
    () => new Set(favorites.map((item) => `${item.market}:${item.symbol.toUpperCase()}`)),
    [favorites],
  );

  const filteredAssets = useMemo(() => {
    const narrowed = marketItems.filter((item) => {
      if (view === 'favorites') {
        const b = item.sources.find((s) => s.sourceId === 'binance');
        if (!b) return false;
        if (!favoriteSet.has(`${b.market}:${b.nativeSymbol.toUpperCase()}`)) return false;
      }
      if (category !== 'ALL' && item.category !== category) return false;
      return true;
    });
    // Ranking gabungan: volume terbaik dulu, aset tanpa volume strictly paling akhir.
    // limit=0 returns ALL assets; rendered in smooth chunks via visibleCount.
    return rankGlobalAssets(narrowed, '', 0);
  }, [marketItems, view, favoriteSet, category]);

  useEffect(() => {
    setVisibleCount(HOME_PAGE_SIZE);
  }, [view, marketFilter, category]);

  const visibleAssets = useMemo(
    () => filteredAssets.slice(0, visibleCount),
    [filteredAssets, visibleCount],
  );

  const handleOpenListing = (listing: GlobalSourceListing) => {
    if (listing.sourceId === 'binance' && listing.binanceAsset) {
      onSelectAsset(listing.binanceAsset);
      return;
    }
    if (listing.finInstrument) {
      const registered = registerDynamicFinInstrument(listing.finInstrument);
      onSelectFinInstrument?.(registered);
    }
  };

  const feedLabel = feed === 'offline' ? 'OFFLINE' : feed === 'connecting' ? 'CONNECTING' : 'LIVE';
  const updateLabel = lastUpdatedAt
    ? new Date(lastUpdatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Menunggu data';

  return (
    <section className="pm-screen pm-asset-screen" aria-label="Aset">
      <header className="pm-screen-header">
        <div className="pm-brand-line">
          <div className="pm-brand-mark"><BarChart3 size={19} /></div>
          <div className="min-w-0">
            <div className="pm-screen-kicker">DEDDY SUPER TERMINAL</div>
            <h1>Aset Global</h1>
          </div>
          <div className={`pm-feed-pill ${feed === 'live' ? 'is-live' : feed === 'offline' ? 'is-offline' : ''}`}>
            {feed === 'offline' ? <WifiOff size={13} /> : <Wifi size={13} />}
            <span>{feedLabel}</span>
          </div>
          <button type="button" className="pm-glass-icon" onClick={() => void refresh(true)} aria-label="Muat ulang aset global" disabled={refreshing}>
            {refreshing ? <Loader2 size={17} className="animate-spin" /> : <RefreshCw size={17} />}
          </button>
        </div>
        <button
          type="button"
          className="pm-asset-search pm-asset-search-gate"
          onClick={() => onOpenSearch('global')}
          aria-label={`Buka pencarian aset global lintas ${TOTAL_API_COUNT} API`}
        >
          <Search size={17} />
          <span className="pm-asset-search-gate-label">Cari global di {TOTAL_API_COUNT} API – BTC, XAUUSD, AAPL, EUR/USD, CPI…</span>
          <span className="pm-asset-search-gate-hint">Global</span>
        </button>
        <div className="pm-asset-view-tabs" role="tablist" aria-label="Tampilan aset">
          {([
            ['all', 'Semua aset'],
            ['ranking', 'Ranking jenis'],
            ['providers', `Direktori API (${TOTAL_API_COUNT})`],
            ['favorites', `Favorit (${favorites.length})`],
          ] as const).map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={view === id} className={view === id ? 'active' : ''} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>
      </header>

      <div className="pm-asset-scroll">
        <div className="pm-asset-summary-grid">
          <div className="pm-asset-summary-card">
            <span>Aset unik</span>
            <strong>{marketItems.length.toLocaleString('id-ID')}</strong>
            <small>{snapshot ? `${snapshot.okSourceCount}/${snapshot.sources.length} API ber-volume` : `Memuat ${TOTAL_API_COUNT} API`}</small>
          </div>
          <div className="pm-asset-summary-card">
            <span>Volume 24h (gab.)</span>
            <strong>{compactUsd(breakdown.totalVolumeUsd)}</strong>
            <small>{breakdown.totalVolumeCount.toLocaleString('id-ID')} aset ber-volume</small>
          </div>
          <div className="pm-asset-summary-card">
            <span>Tanpa volume</span>
            <strong>{Math.max(0, breakdown.totalCount - breakdown.totalVolumeCount).toLocaleString('id-ID')}</strong>
            <small>Diurutkan paling akhir</small>
          </div>
          <div className="pm-asset-summary-card">
            <span>Favorit</span>
            <strong>{favorites.length}</strong>
            <small>Tersimpan</small>
          </div>
        </div>

        <div className="pm-asset-filter-row">
          <div className="pm-segmented">
            {([
              ['all', 'Semua'],
              ['spot', 'Spot/DEX'],
              ['futures', 'Perp'],
              ['multi', 'FX/Saham'],
            ] as const).map(([id, label]) => (
              <button key={id} type="button" className={marketFilter === id ? 'active' : ''} onClick={() => setMarketFilter(id)}>{label}</button>
            ))}
          </div>
          <span className="pm-updated-label"><Database size={12} /> {updateLabel}</span>
        </div>

        {view === 'providers' && (
          <section className="pm-rank-section space-y-5">
            <ApiSyncPanel onOpenProvider={(id) => onOpenSearch(id)} />

            <div>
              <div className="pm-section-title">
                <div>
                  <span>TANPA API KEY</span>
                  <h2>Direktori {TOTAL_API_COUNT} API Publik</h2>
                </div>
                <Database size={17} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onOpenSearch('binance')}
                  className="text-left p-3 rounded-xl bg-[#121215] border border-white/[0.08] hover:border-[#EAB354]/40 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#F2F0EB]">{BINANCE_OVERVIEW_META.label}</span>
                    <span
                      className={`text-[11px] font-mono ${
                        apiSyncState.results.binance?.status === 'pass'
                          ? 'text-[#22C58B]'
                          : apiSyncState.results.binance?.status === 'fail'
                            ? 'text-[#E5484D]'
                            : 'text-[#EAB354]'
                      }`}
                    >
                      {apiSyncState.results.binance?.status === 'pass'
                        ? `Lulus ${apiSyncState.results.binance.candles.passed}/${apiSyncState.results.binance.candles.total}`
                        : apiSyncState.results.binance?.status === 'fail'
                          ? 'Gagal'
                          : 'Bursa'}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400">
                    {BINANCE_OVERVIEW_META.accessLabel} · {BINANCE_OVERVIEW_META.nativeTimeframes.length} TF native + 5s–30s
                  </div>
                  <div className="text-[11px] text-stone-500 line-clamp-2">{BINANCE_OVERVIEW_META.caveat}</div>
                </button>
                {ALL_CHARTABLE_FIN_SOURCES.map((src) => {
                  const sync = apiSyncState.results[src.id];
                  return (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => onOpenSearch(src.id)}
                      className="text-left p-3 rounded-xl bg-[#121215] border border-white/[0.08] hover:border-[#EAB354]/40 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#F2F0EB] flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: src.badge }} aria-hidden="true" />
                          <span className="truncate">{src.label}</span>
                        </span>
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            sync?.status === 'pass'
                              ? 'text-[#22C58B]'
                              : sync?.status === 'fail'
                                ? 'text-[#E5484D]'
                                : 'text-stone-400'
                          }`}
                        >
                          {sync?.status === 'pass'
                            ? `Lulus ${sync.candles.passed}/${sync.candles.total}`
                            : sync?.status === 'fail'
                              ? 'Gagal'
                              : GROUP_LABELS[src.group].split(' ')[0]}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {src.accessLabel} · {src.nativeTimeframes.length} TF{src.supportsSubMinuteAgg ? ' + 5s–30s' : ''}
                      </div>
                      <div className="text-[11px] text-stone-500 line-clamp-2">{src.caveat}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {view === 'ranking' && (
          <section className="pm-rank-section">
            <div className="pm-section-title">
              <div>
                <span>RANKING GABUNGAN {TOTAL_API_COUNT} API</span>
                <h2>Jenis aset teraktif</h2>
              </div>
              <ArrowDownUp size={17} />
            </div>
            <div className="pm-category-rank-list">
              {rankedCategories.map((item, index) => {
                const tone = CATEGORY_TONES[item.id] ?? CATEGORY_TONES.ALT_OTHER;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`pm-category-rank-card bg-gradient-to-r ${tone}`}
                    onClick={() => {
                      setCategory(item.id);
                      setView('all');
                    }}
                  >
                    <span className="pm-rank-number">{String(index + 1).padStart(2, '0')}</span>
                    <span className="min-w-0 flex-1">
                      <strong>{item.label}</strong>
                      <small>
                        {item.count.toLocaleString('id-ID')} aset · {item.volumeCount.toLocaleString('id-ID')} ber-volume
                      </small>
                    </span>
                    <span className="pm-rank-volume">
                      {item.volumeUsd > 0 ? compactUsd(item.volumeUsd) : 'Tanpa vol'}
                      <small>{item.volumeUsd > 0 ? `${item.sharePct.toFixed(1)}% volume` : 'Referensi'}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <div className="pm-asset-section-heading">
          <div>
            <span>{view === 'favorites' ? 'WATCHLIST' : `GABUNGAN ${TOTAL_API_COUNT} API`}</span>
            <h2>
              {view === 'favorites'
                ? 'Aset favorit'
                : category === 'ALL'
                  ? 'Daftar aset terurut volume'
                  : ASSET_CATEGORIES.find((item) => item.id === category)?.label}
            </h2>
          </div>
          <span className="pm-result-count">{filteredAssets.length.toLocaleString('id-ID')} aset</span>
        </div>
        <div className="pm-category-chips">
          {ASSET_CATEGORIES.map((item) => (
            <button key={item.id} type="button" className={category === item.id ? 'active' : ''} onClick={() => setCategory(item.id)}>{item.shortLabel}</button>
          ))}
        </div>

        {loading && allGlobalItems.length === 0 ? (
          <div className="pm-asset-empty"><Loader2 size={22} className="animate-spin text-[#EAB354]" /><span>Menggabungkan katalog {TOTAL_API_COUNT} API...</span></div>
        ) : filteredAssets.length === 0 ? (
          <div className="pm-asset-empty"><Search size={22} /><strong>{view === 'favorites' ? 'Belum ada aset favorit' : 'Aset tidak ditemukan'}</strong></div>
        ) : (
          <div className="pm-asset-list">
            {visibleAssets.map((item, index) => {
              const binanceSrc = item.sources.find((s) => s.sourceId === 'binance');
              const favoriteKey = binanceSrc ? `${binanceSrc.market}:${binanceSrc.nativeSymbol}` : item.canonicalKey;
              const favorite = binanceSrc ? favoriteSet.has(`${binanceSrc.market}:${binanceSrc.nativeSymbol.toUpperCase()}`) : false;
              const positive = item.priceChangePercent >= 0;
              return (
                <article className="pm-asset-row" key={item.canonicalKey}>
                  <button type="button" className="pm-asset-open" onClick={() => handleOpenListing(item.primary)}>
                    <span className="pm-asset-rank">{String(index + 1).padStart(2, '0')}</span>
                    <AssetLogo
                      logoUrl={item.logoUrl}
                      symbol={item.baseAsset || item.displaySymbol}
                      accentColor={item.primary.badge}
                      sizeClassName="w-8 h-8"
                      textClassName="text-[11px]"
                    />
                    <span className="pm-asset-identity">
                      <strong>
                        {item.displaySymbol}
                      </strong>
                      <small>
                        {KIND_LABEL[item.kind]} · {item.primary.sourceLabel}
                        {item.sources.length > 1 ? ` +${item.sources.length - 1}` : ''}
                      </small>
                    </span>
                    <span className="pm-asset-numbers">
                      <strong>{displayPrice(item.lastPrice, item.pricePrecision)}</strong>
                      <small className={item.lastPrice > 0 ? (positive ? 'positive' : 'negative') : ''}>
                        {item.lastPrice > 0 ? `${positive ? '+' : ''}${item.priceChangePercent.toFixed(2)}%` : '–'}
                      </small>
                    </span>
                    <span className="pm-asset-volume">
                      <strong>{item.hasVolume ? compactUsd(item.bestVolumeUsd) : '–'}</strong>
                      <small>{item.hasVolume ? (item.primary.isDexVolume ? 'DEX vol' : '24h vol') : 'Tanpa vol'}</small>
                    </span>
                    <ArrowUpRight size={15} className="pm-asset-chevron" />
                  </button>
                  {binanceSrc ? (
                    <button
                      type="button"
                      className={`pm-asset-star ${favorite ? 'active' : ''}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        void onToggleFavorite(binanceSrc.nativeSymbol, binanceSrc.market);
                      }}
                      aria-label={favorite ? `Hapus ${favoriteKey} dari favorit` : `Tambah ${favoriteKey} ke favorit`}
                    >
                      <Star size={16} fill={favorite ? 'currentColor' : 'none'} />
                    </button>
                  ) : (
                    <span className="pm-asset-star opacity-25 pointer-events-none" aria-hidden="true">
                      <Star size={14} />
                    </span>
                  )}
                </article>
              );
            })}
            {filteredAssets.length > visibleCount && (
              <div className="pm-asset-list-more flex flex-col sm:flex-row items-center justify-between gap-2">
                <span>
                  Menampilkan {visibleAssets.length.toLocaleString('id-ID')} dari {filteredAssets.length.toLocaleString('id-ID')} aset unik gabungan {TOTAL_API_COUNT} API.
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + HOME_PAGE_SIZE)}
                  className="min-h-[34px] px-3.5 rounded-lg bg-[#D99B38]/18 border border-[#EAB354]/45 text-xs font-semibold text-[#F5C970] hover:bg-[#D99B38]/28 transition-colors shrink-0"
                >
                  Tampilkan lebih banyak (+{Math.min(HOME_PAGE_SIZE, filteredAssets.length - visibleCount).toLocaleString('id-ID')})
                </button>
              </div>
            )}
          </div>
        )}

        {error && <div className="pm-asset-error">{error}</div>}
      </div>
    </section>
  );
};

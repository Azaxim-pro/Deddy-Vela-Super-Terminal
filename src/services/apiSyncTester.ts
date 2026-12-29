// apiSyncTester.ts — Layanan uji sinkronisasi menyeluruh bersama untuk seluruh
// 22 API publik aktif (Binance Spot/Futures + 21 penyedia finansial non-Binance).
//
// Menguji secara nyata:
// 1. Katalog / ketersediaan endpoint
// 2. Harga / quote real-time (atau nilai referensi terbaru)
// 3. Candle di SELURUH timeframe native masing-masing API
//
// Dipakai bersama oleh UI aplikasi (Modal Info Engine & Direktori API) serta
// skrip verifikasi otomatis sehingga hasilnya 100% konsisten.

import { useSyncExternalStore } from 'react';
import {
  BINANCE_OVERVIEW_META,
  FIN_SOURCES,
  FIN_SOURCE_BY_ID,
  fetchLiveCatalog,
  listFinInstruments,
  probeFinSource,
  type FinInstrument,
  type FinSourceId,
} from './financialSources';
import { fetchFinCandles, fetchFinQuote } from './financialAdapters';
import {
  fetch24hrTicker,
  fetchAllBinanceSymbols,
  fetchKlines,
} from './binanceApi';
import type { Timeframe } from '../types/market';

export type SyncProviderId = 'binance' | FinSourceId;
export type SyncStageStatus = 'idle' | 'running' | 'pass' | 'limited' | 'fail';

export interface SyncTimeframeResult {
  tf: string;
  ok: boolean;
  bars: number;
  latencyMs: number;
  error?: string;
}

export interface ApiMarketCoverage {
  spot: { status: 'pass' | 'fail'; catalogCount: number; quotePrice: number; candlesPassed: number; candlesTotal: number; error?: string };
  futures: { status: 'running' | 'pass' | 'limited' | 'fail'; catalogCount: number; quotePrice: number; candlesPassed: number; candlesTotal: number; error?: string };
}

export interface ApiSyncResult {
  sourceId: SyncProviderId;
  label: string;
  status: SyncStageStatus;
  testSymbol: string;
  markets?: ApiMarketCoverage;
  catalog: {
    status: SyncStageStatus;
    count: number;
    live: boolean;
    latencyMs: number;
    error?: string;
  };
  quote: {
    status: SyncStageStatus;
    price: number;
    latencyMs: number;
    error?: string;
  };
  candles: {
    status: SyncStageStatus;
    passed: number;
    total: number;
    latencyMs: number;
    results: SyncTimeframeResult[];
    error?: string;
  };
  checkedAt: number;
  totalLatencyMs: number;
}

export interface ApiSyncStoreState {
  results: Record<string, ApiSyncResult>;
  runningAll: boolean;
  runningIds: Record<string, boolean>;
  completedCount: number;
  totalCount: number;
  lastRunAt: number | null;
}

export const ACTIVE_NON_BINANCE_SOURCES = FIN_SOURCES.filter((s) => s.chartable);
export const ALL_SYNC_PROVIDER_IDS: ReadonlyArray<SyncProviderId> = [
  'binance',
  ...ACTIVE_NON_BINANCE_SOURCES.map((s) => s.id),
];

const STORAGE_KEY = 'deddy.apiSync.v1';

const BINANCE_SPOT_TFS: ReadonlyArray<Timeframe> = BINANCE_OVERVIEW_META.nativeTimeframes;
const BINANCE_FUTURES_TFS: ReadonlyArray<Timeframe> = BINANCE_OVERVIEW_META.nativeTimeframes.filter(
  (tf) => tf !== '1s',
);

function getLabel(id: SyncProviderId): string {
  if (id === 'binance') return BINANCE_OVERVIEW_META.label;
  return FIN_SOURCE_BY_ID[id]?.label ?? id;
}

function loadPersistedResults(): Record<string, ApiSyncResult> {
  if (typeof window === 'undefined' || !window.sessionStorage) return {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { results?: Record<string, ApiSyncResult> };
    return parsed && typeof parsed.results === 'object' && parsed.results ? parsed.results : {};
  } catch {
    return {};
  }
}

function persistResults(results: Record<string, ApiSyncResult>): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ results }));
  } catch {
    // Abaikan kuota sessionStorage penuh
  }
}

function createInitialState(): ApiSyncStoreState {
  const results = loadPersistedResults();
  const completedCount = ALL_SYNC_PROVIDER_IDS.filter(
    (id) => results[id]?.status === 'pass' || results[id]?.status === 'limited' || results[id]?.status === 'fail',
  ).length;
  const timestamps = Object.values(results)
    .map((r) => r.checkedAt)
    .filter((t) => Number.isFinite(t) && t > 0);
  return {
    results,
    runningAll: false,
    runningIds: {},
    completedCount,
    totalCount: ALL_SYNC_PROVIDER_IDS.length,
    lastRunAt: timestamps.length > 0 ? Math.max(...timestamps) : null,
  };
}

let storeState: ApiSyncStoreState = createInitialState();
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function updateResult(result: ApiSyncResult): void {
  const nextResults = {
    ...storeState.results,
    [result.sourceId]: result,
  };
  const completedCount = ALL_SYNC_PROVIDER_IDS.filter(
    (id) => nextResults[id]?.status === 'pass' || nextResults[id]?.status === 'limited' || nextResults[id]?.status === 'fail',
  ).length;
  storeState = {
    ...storeState,
    results: nextResults,
    completedCount,
    lastRunAt: result.status === 'running' ? storeState.lastRunAt : Date.now(),
  };
  if (result.status !== 'running') {
    persistResults(nextResults);
  }
  emit();
}

function setRunningFlag(id: SyncProviderId, running: boolean): void {
  const next = { ...storeState.runningIds };
  if (running) next[id] = true;
  else delete next[id];
  storeState = { ...storeState, runningIds: next };
  emit();
}

export function getApiSyncState(): ApiSyncStoreState {
  return storeState;
}

export function subscribeApiSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useApiSyncState(): ApiSyncStoreState {
  return useSyncExternalStore(subscribeApiSync, getApiSyncState, getApiSyncState);
}

function errMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  return String(err || 'Unknown error');
}

function makeSkeleton(sourceId: SyncProviderId, testSymbol: string, totalTfs: number): ApiSyncResult {
  return {
    sourceId,
    label: getLabel(sourceId),
    status: 'running',
    testSymbol,
    catalog: { status: 'running', count: 0, live: false, latencyMs: 0 },
    quote: { status: 'idle', price: 0, latencyMs: 0 },
    candles: { status: 'idle', passed: 0, total: totalTfs, latencyMs: 0, results: [] },
    checkedAt: Date.now(),
    totalLatencyMs: 0,
  };
}

async function testBinanceSync(force: boolean): Promise<ApiSyncResult> {
  const startedAt = Date.now();
  const totalTfs = BINANCE_SPOT_TFS.length + BINANCE_FUTURES_TFS.length;
  let state = makeSkeleton('binance', 'BTCUSDT (Spot + Fut)', totalTfs);
  updateResult(state);

  // 1. Katalog Binance Spot & Futures
  const catT0 = Date.now();
  try {
    const syms = await fetchAllBinanceSymbols(force);
    const spotCount = syms.filter((s) => s.market === 'spot').length;
    const futCount = syms.filter((s) => s.market === 'futures').length;
    if (spotCount === 0 || futCount === 0) {
      throw new Error(`Katalog tidak lengkap (spot=${spotCount}, futures=${futCount})`);
    }
    state = {
      ...state,
      catalog: { status: 'pass', count: syms.length, live: true, latencyMs: Date.now() - catT0 },
      quote: { ...state.quote, status: 'running' },
    };
  } catch (err) {
    state = {
      ...state,
      catalog: { status: 'fail', count: 0, live: false, latencyMs: Date.now() - catT0, error: errMessage(err) },
      quote: { ...state.quote, status: 'running' },
    };
  }
  updateResult(state);

  // 2. Harga / Quote Binance Spot + Futures
  const qT0 = Date.now();
  try {
    const [spotTick, futTick] = await Promise.all([
      fetch24hrTicker('BTCUSDT', 'spot'),
      fetch24hrTicker('BTCUSDT', 'futures'),
    ]);
    if (!(spotTick.lastPrice > 0) || !(futTick.lastPrice > 0)) {
      throw new Error('Harga ticker <= 0');
    }
    state = {
      ...state,
      quote: { status: 'pass', price: spotTick.lastPrice, latencyMs: Date.now() - qT0 },
      candles: { ...state.candles, status: 'running' },
    };
  } catch (err) {
    state = {
      ...state,
      quote: { status: 'fail', price: 0, latencyMs: Date.now() - qT0, error: errMessage(err) },
      candles: { ...state.candles, status: 'running' },
    };
  }
  updateResult(state);

  // 3. Candle seluruh timeframe Spot (16) + Futures (15)
  const cT0 = Date.now();
  const tfResults: SyncTimeframeResult[] = [];
  const tasks: Array<{ label: string; market: 'spot' | 'futures'; tf: Timeframe }> = [
    ...BINANCE_SPOT_TFS.map((tf) => ({ label: `Spot ${tf}`, market: 'spot' as const, tf })),
    ...BINANCE_FUTURES_TFS.map((tf) => ({ label: `Fut ${tf}`, market: 'futures' as const, tf })),
  ];

  const BATCH = 4;
  for (let i = 0; i < tasks.length; i += BATCH) {
    const slice = tasks.slice(i, i + BATCH);
    const settled = await Promise.all(
      slice.map(async (item): Promise<SyncTimeframeResult> => {
        const t0 = Date.now();
        try {
          const bars = await fetchKlines('BTCUSDT', item.tf, item.market, 10, undefined, force);
          return {
            tf: item.label,
            ok: bars.length > 0,
            bars: bars.length,
            latencyMs: Date.now() - t0,
            error: bars.length > 0 ? undefined : '0 candle',
          };
        } catch (err) {
          return {
            tf: item.label,
            ok: false,
            bars: 0,
            latencyMs: Date.now() - t0,
            error: errMessage(err),
          };
        }
      }),
    );
    tfResults.push(...settled);
    state = {
      ...state,
      candles: {
        status: 'running',
        passed: tfResults.filter((r) => r.ok).length,
        total: totalTfs,
        latencyMs: Date.now() - cT0,
        results: [...tfResults],
      },
    };
    updateResult(state);
  }

  const passedTfs = tfResults.filter((r) => r.ok).length;
  const failedTfs = tfResults.filter((r) => !r.ok);
  const candleOk = passedTfs === totalTfs;
  const overallOk =
    state.catalog.status === 'pass' && state.quote.status === 'pass' && candleOk;

  const finalResult: ApiSyncResult = {
    ...state,
    status: overallOk ? 'pass' : 'fail',
    candles: {
      status: candleOk ? 'pass' : 'fail',
      passed: passedTfs,
      total: totalTfs,
      latencyMs: Date.now() - cT0,
      results: tfResults,
      error: failedTfs.length > 0 ? `${failedTfs.length} TF gagal (${failedTfs.map((x) => x.tf).join(', ')})` : undefined,
    },
    checkedAt: Date.now(),
    totalLatencyMs: Date.now() - startedAt,
  };
  updateResult(finalResult);
  return finalResult;
}

async function testFinSourceSync(sourceId: FinSourceId, force: boolean): Promise<ApiSyncResult> {
  const startedAt = Date.now();
  const meta = FIN_SOURCE_BY_ID[sourceId];
  if (!meta) {
    throw new Error(`Penyedia ${sourceId} tidak dikenal`);
  }

  let benchmarkInst: FinInstrument | undefined = listFinInstruments(sourceId)[0];
  const initialTfs = benchmarkInst?.tfs ?? meta.nativeTimeframes;
  let state = makeSkeleton(sourceId, benchmarkInst?.native ?? '-', initialTfs.length);
  updateResult(state);

  // 1. Katalog / ketersediaan endpoint
  const catT0 = Date.now();
  try {
    if (meta.hasLiveCatalog) {
      const cat = await fetchLiveCatalog(sourceId, { force });
      if (!cat.live || cat.items.length === 0) {
        throw new Error(cat.error ?? 'Katalog live kosong');
      }
      if (!benchmarkInst) benchmarkInst = cat.items[0];
      state = {
        ...state,
        testSymbol: benchmarkInst?.native ?? '-',
        catalog: { status: 'pass', count: cat.items.length, live: true, latencyMs: Date.now() - catT0 },
        quote: { ...state.quote, status: 'running' },
        candles: { ...state.candles, total: benchmarkInst?.tfs.length ?? initialTfs.length },
      };
    } else {
      const probe = await probeFinSource(sourceId);
      if (probe.status !== 'ok') {
        throw new Error(probe.message || `Status ${probe.status}`);
      }
      const known = listFinInstruments(sourceId);
      if (known.length === 0) {
        throw new Error('Tidak ada instrumen tersedia');
      }
      if (!benchmarkInst) benchmarkInst = known[0];
      state = {
        ...state,
        testSymbol: benchmarkInst?.native ?? '-',
        catalog: { status: 'pass', count: known.length, live: true, latencyMs: Date.now() - catT0 },
        quote: { ...state.quote, status: 'running' },
        candles: { ...state.candles, total: benchmarkInst?.tfs.length ?? initialTfs.length },
      };
    }
  } catch (err) {
    state = {
      ...state,
      catalog: { status: 'fail', count: 0, live: false, latencyMs: Date.now() - catT0, error: errMessage(err) },
      quote: { ...state.quote, status: 'running' },
    };
  }
  updateResult(state);

  if (!benchmarkInst) {
    const failedResult: ApiSyncResult = {
      ...state,
      status: 'fail',
      quote: { status: 'fail', price: 0, latencyMs: 0, error: 'Instrumen uji tidak tersedia' },
      candles: { status: 'fail', passed: 0, total: initialTfs.length, latencyMs: 0, results: [], error: 'Instrumen tidak ada' },
      checkedAt: Date.now(),
      totalLatencyMs: Date.now() - startedAt,
    };
    updateResult(failedResult);
    return failedResult;
  }

  const targetTfs = benchmarkInst.tfs;

  // 2. Harga / Quote
  const qT0 = Date.now();
  try {
    const q = await fetchFinQuote(benchmarkInst);
    const validPrice = Number.isFinite(q.price) && (sourceId === 'worldbank' ? true : q.price > 0);
    if (!validPrice) {
      throw new Error(`Harga tidak valid (${q.price})`);
    }
    state = {
      ...state,
      quote: { status: 'pass', price: q.price, latencyMs: Date.now() - qT0 },
      candles: { ...state.candles, status: 'running', total: targetTfs.length },
    };
  } catch (err) {
    state = {
      ...state,
      quote: { status: 'fail', price: 0, latencyMs: Date.now() - qT0, error: errMessage(err) },
      candles: { ...state.candles, status: 'running', total: targetTfs.length },
    };
  }
  updateResult(state);

  // 3. Candle seluruh timeframe (native + agregasi sub-menit jika didukung)
  const cT0 = Date.now();
  const tfResults: SyncTimeframeResult[] = [];
  for (const tf of targetTfs) {
    const t0 = Date.now();
    try {
      const bars = await fetchFinCandles(benchmarkInst, tf, 15);
      tfResults.push({
        tf,
        ok: bars.length > 0,
        bars: bars.length,
        latencyMs: Date.now() - t0,
        error: bars.length > 0 ? undefined : '0 candle',
      });
    } catch (err) {
      tfResults.push({
        tf,
        ok: false,
        bars: 0,
        latencyMs: Date.now() - t0,
        error: errMessage(err),
      });
    }
    state = {
      ...state,
      candles: {
        status: 'running',
        passed: tfResults.filter((r) => r.ok).length,
        total: targetTfs.length,
        latencyMs: Date.now() - cT0,
        results: [...tfResults],
      },
    };
    updateResult(state);
  }

  const passedTfs = tfResults.filter((r) => r.ok).length;
  const failedTfs = tfResults.filter((r) => !r.ok);
  const candleOk = passedTfs === targetTfs.length;
  const overallOk =
    state.catalog.status === 'pass' && state.quote.status === 'pass' && candleOk;

  const finalResult: ApiSyncResult = {
    ...state,
    status: overallOk ? 'pass' : 'fail',
    candles: {
      status: candleOk ? 'pass' : 'fail',
      passed: passedTfs,
      total: targetTfs.length,
      latencyMs: Date.now() - cT0,
      results: tfResults,
      error: failedTfs.length > 0 ? `${failedTfs.length} TF gagal (${failedTfs.map((x) => x.tf).join(', ')})` : undefined,
    },
    checkedAt: Date.now(),
    totalLatencyMs: Date.now() - startedAt,
  };
  updateResult(finalResult);
  return finalResult;
}

const activeRuns = new Map<SyncProviderId, Promise<ApiSyncResult>>();

export async function runSingleApiSyncTest(
  sourceId: SyncProviderId,
  opts: { force?: boolean } = {},
): Promise<ApiSyncResult> {
  const existing = activeRuns.get(sourceId);
  if (existing) return existing;

  const force = opts.force ?? false;
  setRunningFlag(sourceId, true);
  const job = (sourceId === 'binance'
    ? testBinanceSync(force)
    : testFinSourceSync(sourceId, force)
  ).finally(() => {
    activeRuns.delete(sourceId);
    setRunningFlag(sourceId, false);
  });
  activeRuns.set(sourceId, job);
  return job;
}

export async function runAllApiSyncTests(
  opts: { force?: boolean } = {},
): Promise<{
  total: number;
  passed: number;
  failed: number;
  durationMs: number;
  results: Record<string, ApiSyncResult>;
}> {
  const t0 = Date.now();
  if (storeState.runningAll) {
    return {
      total: ALL_SYNC_PROVIDER_IDS.length,
      passed: ALL_SYNC_PROVIDER_IDS.filter((id) => storeState.results[id]?.status === 'pass').length,
      failed: ALL_SYNC_PROVIDER_IDS.filter((id) => storeState.results[id]?.status === 'fail').length,
      durationMs: 0,
      results: storeState.results,
    };
  }

  storeState = { ...storeState, runningAll: true };
  emit();
  try {
    const force = opts.force ?? false;
    // Pisahkan penyedia cepat & penyedia ber-rate-limit ketat (geckoterminal) agar stabil
    const strictIds: SyncProviderId[] = ['geckoterminal'];
    const parallelIds = ALL_SYNC_PROVIDER_IDS.filter((id) => !strictIds.includes(id));

    const BATCH = 3;
    const strictPromise = (async () => {
      for (const id of strictIds) {
        await runSingleApiSyncTest(id, { force });
      }
    })();

    const parallelPromise = (async () => {
      for (let i = 0; i < parallelIds.length; i += BATCH) {
        const batch = parallelIds.slice(i, i + BATCH);
        await Promise.all(batch.map((id) => runSingleApiSyncTest(id, { force })));
      }
    })();

    await Promise.all([strictPromise, parallelPromise]);
  } finally {
    storeState = { ...storeState, runningAll: false };
    emit();
  }

  const passed = ALL_SYNC_PROVIDER_IDS.filter((id) => storeState.results[id]?.status === 'pass').length;
  const failed = ALL_SYNC_PROVIDER_IDS.filter((id) => storeState.results[id]?.status === 'fail').length;
  return {
    total: ALL_SYNC_PROVIDER_IDS.length,
    passed,
    failed,
    durationMs: Date.now() - t0,
    results: storeState.results,
  };
}

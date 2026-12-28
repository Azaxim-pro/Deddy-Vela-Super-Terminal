import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  ALL_SYNC_PROVIDER_IDS,
  runAllApiSyncTests,
  runSingleApiSyncTest,
  useApiSyncState,
  type ApiSyncResult,
  type SyncProviderId,
  type SyncStageStatus,
} from '../services/apiSyncTester';
import {
  BINANCE_OVERVIEW_META,
  FIN_SOURCE_BY_ID,
  GROUP_LABELS,
} from '../services/financialSources';

interface ApiSyncPanelProps {
  onOpenProvider?: (provider: 'binance' | SyncProviderId) => void;
}

function formatPriceBrief(val: number): string {
  if (!Number.isFinite(val)) return '–';
  if (Math.abs(val) >= 1000) return val.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (Math.abs(val) >= 1) return val.toFixed(2);
  return val.toFixed(4);
}

function stageBadge(status: SyncStageStatus, text: string, title?: string) {
  if (status === 'pass') {
    return (
      <span className="font-mono text-[10px] tabular-nums text-[#22C58B]" title={title}>
        {text}
      </span>
    );
  }
  if (status === 'fail') {
    return (
      <span className="font-mono text-[10px] tabular-nums text-[#E5484D]" title={title}>
        {text}
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="font-mono text-[10px] tabular-nums text-[#EAB354]" title={title}>
        {text}
      </span>
    );
  }
  return (
    <span className="font-mono text-[10px] tabular-nums text-stone-500" title={title}>
      {text}
    </span>
  );
}

export const ApiSyncPanel: React.FC<ApiSyncPanelProps> = ({ onOpenProvider }) => {
  const syncState = useApiSyncState();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const total = ALL_SYNC_PROVIDER_IDS.length;
  const passedCount = ALL_SYNC_PROVIDER_IDS.filter(
    (id) => syncState.results[id]?.status === 'pass',
  ).length;
  const failedCount = ALL_SYNC_PROVIDER_IDS.filter(
    (id) => syncState.results[id]?.status === 'fail',
  ).length;

  const renderOverallBadge = (id: SyncProviderId, res?: ApiSyncResult) => {
    const isRunning = Boolean(syncState.runningIds[id]) || res?.status === 'running';
    if (isRunning) {
      return (
        <span className="inline-flex items-center gap-1 text-[#EAB354] font-mono text-[11px]">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span>Menguji</span>
        </span>
      );
    }
    if (!res) {
      return <span className="text-stone-500 font-mono text-[11px]">Belum diuji</span>;
    }
    if (res.status === 'pass') {
      return (
        <span className="inline-flex items-center gap-1 text-[#22C58B] font-mono text-[11px] tabular-nums">
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span>Lulus ({res.candles.passed}/{res.candles.total} TF)</span>
        </span>
      );
    }
    return (
      <span
        className="inline-flex items-center gap-1 text-[#E5484D] font-mono text-[11px] tabular-nums"
        title={[res.catalog.error, res.quote.error, res.candles.error].filter(Boolean).join(' · ')}
      >
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>Gagal ({res.candles.passed}/{res.candles.total} TF)</span>
      </span>
    );
  };

  return (
    <section className="space-y-2.5" aria-label={`Uji Sinkronisasi ${total} API Publik`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#EAB354] shrink-0" />
            <h3 className="text-sm font-bold text-[#F2F0EB]">
              Tes Sinkronisasi {total} API Publik (Katalog · Harga · Semua TF)
            </h3>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-stone-400">
            <span className={passedCount === total ? 'text-[#22C58B] font-semibold' : 'text-stone-300'}>
              {passedCount}/{total} lulus penuh
            </span>
            {failedCount > 0 && (
              <>
                <span className="text-stone-600">·</span>
                <span className="text-[#E5484D] font-semibold">{failedCount} gagal</span>
              </>
            )}
            {syncState.runningAll && (
              <>
                <span className="text-stone-600">·</span>
                <span className="text-[#EAB354]">Progres {syncState.completedCount}/{total}</span>
              </>
            )}
            {syncState.lastRunAt && !syncState.runningAll && (
              <>
                <span className="text-stone-600">·</span>
                <span>
                  Terakhir:{' '}
                  {new Date(syncState.lastRunAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void runAllApiSyncTests({ force: true })}
          disabled={syncState.runningAll}
          className="min-h-[36px] px-3.5 rounded-xl bg-[#D99B38]/18 border border-[#EAB354]/45 hover:bg-[#D99B38]/28 disabled:opacity-60 text-xs font-semibold text-[#F5C970] flex items-center gap-1.5 shrink-0 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncState.runningAll ? 'animate-spin' : ''}`} />
          <span>{syncState.runningAll ? `Menguji (${syncState.completedCount}/${total})…` : `Tes Semua (${total} API)`}</span>
        </button>
      </div>

      <p className="text-[11px] text-stone-400">
        Setiap pengujian memeriksa katalog/endpoint, harga real-time, dan seluruh timeframe candle aktif melalui proxy resmi. Klik baris untuk melihat matriks timeframe.
      </p>

      <div className="rounded-xl bg-[#0F0F12] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
        {ALL_SYNC_PROVIDER_IDS.map((id, idx) => {
          const isBinance = id === 'binance';
          const meta = isBinance ? BINANCE_OVERVIEW_META : FIN_SOURCE_BY_ID[id];
          const badgeColor = isBinance ? '#EAB354' : FIN_SOURCE_BY_ID[id].badge;
          const groupLabel = isBinance
            ? 'Bursa'
            : GROUP_LABELS[FIN_SOURCE_BY_ID[id].group].split(' ')[0];
          const totalTfs = isBinance
            ? BINANCE_OVERVIEW_META.nativeTimeframes.length +
              BINANCE_OVERVIEW_META.nativeTimeframes.filter((t) => t !== '1s').length
            : meta.nativeTimeframes.length + (meta.supportsSubMinuteAgg ? 4 : 0);

          const res = syncState.results[id];
          const isRunning = Boolean(syncState.runningIds[id]) || res?.status === 'running';
          const isExpanded = expandedId === id;

          return (
            <div key={id} className="text-xs">
              <div className="px-3.5 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: badgeColor }}
                      aria-hidden="true"
                    />
                    {onOpenProvider ? (
                      <button
                        type="button"
                        onClick={() => onOpenProvider(id)}
                        className="font-semibold text-[#F2F0EB] hover:text-[#F5C970] truncate text-left transition-colors"
                      >
                        {idx + 1}. {meta.label}
                      </button>
                    ) : (
                      <span className="font-semibold text-[#F2F0EB] truncate">
                        {idx + 1}. {meta.label}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-stone-500 shrink-0">{groupLabel}</span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-stone-400">
                    <span className="font-mono text-stone-400">
                      {res?.testSymbol ?? `${totalTfs} TF`}
                    </span>
                    <span className="text-stone-600">·</span>
                    {res ? (
                      <>
                        {stageBadge(
                          res.catalog.status,
                          `Katalog:${res.catalog.status === 'pass' ? res.catalog.count : res.catalog.status === 'running' ? '…' : 'ERR'}`,
                          res.catalog.error,
                        )}
                        <span className="text-stone-600">·</span>
                        {stageBadge(
                          res.quote.status,
                          `Harga:${res.quote.status === 'pass' ? formatPriceBrief(res.quote.price) : res.quote.status === 'running' ? '…' : res.quote.status === 'fail' ? 'ERR' : '–'}`,
                          res.quote.error,
                        )}
                        <span className="text-stone-600">·</span>
                        {stageBadge(
                          res.candles.status,
                          `TF:${res.candles.passed}/${res.candles.total}`,
                          res.candles.error,
                        )}
                      </>
                    ) : (
                      <span>{meta.accessLabel} · {totalTfs} TF siap diuji</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  {renderOverallBadge(id, res)}
                  {res && res.candles.results.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : id)}
                      aria-label={isExpanded ? `Tutup detail ${meta.label}` : `Lihat detail timeframe ${meta.label}`}
                      className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-[#0B0B0D] border border-white/[0.08] text-stone-400 hover:text-[#F2F0EB]"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void runSingleApiSyncTest(id, { force: true })}
                    disabled={isRunning}
                    className="min-h-[30px] px-2.5 rounded-lg bg-[#0B0B0D] border border-white/[0.1] hover:bg-white/[0.07] disabled:opacity-45 text-[11px] font-semibold text-stone-200 shrink-0"
                  >
                    {res ? 'Tes Ulang' : 'Tes'}
                  </button>
                </div>
              </div>

              {isExpanded && res && (
                <div className="px-3.5 pb-3 pt-1.5 bg-[#0B0B0D]/70 border-t border-white/[0.05] space-y-2">
                  {(res.catalog.error || res.quote.error || res.candles.error) && (
                    <div className="text-[11px] text-[#E5484D] space-y-0.5">
                      {res.catalog.error && <div>Katalog: {res.catalog.error}</div>}
                      {res.quote.error && <div>Harga: {res.quote.error}</div>}
                      {res.candles.error && <div>Candle: {res.candles.error}</div>}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {res.candles.results.map((tfRes) => (
                      <span
                        key={tfRes.tf}
                        title={tfRes.error ? `${tfRes.tf}: ${tfRes.error}` : `${tfRes.tf}: ${tfRes.bars} bar (${tfRes.latencyMs} ms)`}
                        className={`px-2 py-0.5 rounded border font-mono text-[10px] tabular-nums ${
                          tfRes.ok
                            ? 'bg-[#22C58B]/10 border-[#22C58B]/30 text-[#6EE7B7]'
                            : 'bg-[#E5484D]/12 border-[#E5484D]/35 text-[#F59A9D]'
                        }`}
                      >
                        {tfRes.tf} {tfRes.ok ? `(${tfRes.bars})` : 'ERR'}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};

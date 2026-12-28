import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  BINANCE_OVERVIEW_META,
  FIN_SOURCES,
  FIN_SOURCE_BY_ID,
  GROUP_LABELS,
  probeFinSource,
  type FinInstrument,
  type FinSourceId,
  type SourceProbeResult,
} from '../services/financialSources';
import { isSubMinuteTf } from '../services/subMinuteAggregator';
import type { MarketType, Timeframe, VolumeType } from '../types/market';

export interface EngineInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  symbol: string;
  market: MarketType;
  timeframe: Timeframe;
  finInstrument: FinInstrument | null;
  streamStatus: 'connecting' | 'live' | 'reconnecting' | 'error';
  onOpenProviderSearch: (provider: 'binance' | FinSourceId) => void;
}

const VOLUME_DESC: Record<VolumeType, string> = {
  base_trade: 'Volume transaksi asli (base)',
  quote_trade: 'Volume transaksi asli (quote)',
  tick_count: 'Tick/quote count indikatif (bukan volume bursa)',
  none: 'Tanpa volume (seri harga/referensi)',
};

const ACTIVE_SOURCES = FIN_SOURCES.filter((s) => s.chartable);
const TOTAL_API_COUNT = ACTIVE_SOURCES.length + 1;

export const EngineInfoModal: React.FC<EngineInfoModalProps> = ({
  isOpen,
  onClose,
  symbol,
  market,
  timeframe,
  finInstrument,
  streamStatus,
  onOpenProviderSearch,
}) => {
  const [probes, setProbes] = useState<Record<string, SourceProbeResult>>({});
  const [testingIds, setTestingIds] = useState<Record<string, boolean>>({});
  const [testingAll, setTestingAll] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activeSourceMeta = finInstrument ? FIN_SOURCE_BY_ID[finInstrument.sourceId] : null;
  const activeLabel = activeSourceMeta ? activeSourceMeta.label : BINANCE_OVERVIEW_META.label;
  const activeAccess = activeSourceMeta ? activeSourceMeta.accessLabel : BINANCE_OVERVIEW_META.accessLabel;
  const activeVolType = activeSourceMeta ? activeSourceMeta.volumeType : BINANCE_OVERVIEW_META.volumeType;
  const activeRateLimit = activeSourceMeta ? activeSourceMeta.rateLimit : BINANCE_OVERVIEW_META.rateLimit;
  const activeCaveat = activeSourceMeta ? activeSourceMeta.caveat : BINANCE_OVERVIEW_META.caveat;
  const activeAttribution = activeSourceMeta ? activeSourceMeta.attribution : BINANCE_OVERVIEW_META.attribution;
  const activeNativeTfs = activeSourceMeta ? activeSourceMeta.nativeTimeframes : BINANCE_OVERVIEW_META.nativeTimeframes;
  const isAggActive =
    isSubMinuteTf(timeframe) &&
    !(finInstrument?.sourceId === 'gate' && timeframe === '10s');

  const runProbe = async (id: 'binance' | FinSourceId) => {
    setTestingIds((prev) => ({ ...prev, [id]: true }));
    try {
      const result = await probeFinSource(id);
      setProbes((prev) => ({ ...prev, [id]: result }));
    } finally {
      setTestingIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  const runProbeAll = async () => {
    if (testingAll) return;
    setTestingAll(true);
    try {
      const allIds: Array<'binance' | FinSourceId> = ['binance', ...ACTIVE_SOURCES.map((s) => s.id)];
      const BATCH = 4;
      for (let i = 0; i < allIds.length; i += BATCH) {
        await Promise.all(allIds.slice(i, i + BATCH).map((id) => runProbe(id)));
      }
    } finally {
      setTestingAll(false);
    }
  };

  const renderStatusText = (id: 'binance' | FinSourceId) => {
    if (testingIds[id]) {
      return (
        <span className="inline-flex items-center gap-1 text-[#EAB354]">
          <Loader2 className="w-3 h-3 animate-spin" />
          Menguji
        </span>
      );
    }
    const res = probes[id];
    if (!res) {
      if (id !== 'binance' && FIN_SOURCE_BY_ID[id]?.accessTier === 'downloader') {
        return <span className="text-[#EAB354]">Downloader Lokal</span>;
      }
      return <span className="text-stone-500">Belum diuji</span>;
    }
    if (res.status === 'ok') {
      return (
        <span className="inline-flex items-center gap-1 text-[#22C58B]">
          <CheckCircle2 className="w-3 h-3" />
          {res.latencyMs != null ? `${res.latencyMs} ms` : 'Terhubung'}
        </span>
      );
    }
    if (res.status === 'downloader') {
      return <span className="text-[#EAB354]">Downloader Lokal</span>;
    }
    if (res.status === 'rate-limit') {
      return <span className="text-[#EAB354]">Rate-Limit (429)</span>;
    }
    return (
      <span className="inline-flex items-center gap-1 text-[#E5484D]" title={res.message}>
        <AlertTriangle className="w-3 h-3" />
        Gagal
      </span>
    );
  };

  const streamLabel =
    streamStatus === 'live'
      ? 'Terhubung'
      : streamStatus === 'error'
        ? 'Kendala / Error'
        : 'Menghubungkan';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0B0D]/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Info Engine Vela™ dan ${TOTAL_API_COUNT} API Publik`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[90%] bg-[#121215] border border-white/[0.1] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[#F2F0EB] truncate">
              Info Engine Vela™ &amp; {TOTAL_API_COUNT} API Publik
            </h2>
            <p className="text-xs text-stone-400 truncate mt-0.5">
              Satu mesin chart terpadu dengan seluruh fitur trading &amp; status sumber tanpa API key
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal info"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-stone-400 hover:text-[#F2F0EB] hover:bg-white/[0.08] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 p-4 sm:p-5 space-y-5">
          {/* 1. Unified Vela Engine */}
          <section className="rounded-xl bg-[#0F0F12] border border-[#EAB354]/30 p-4 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                  Engine Chart Aktif
                </div>
                <div className="text-lg font-bold text-[#F5C970] mt-0.5">
                  Vela™ Workspace (@luxalgo/vela)
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#D99B38]/15 border border-[#EAB354]/40 text-[#F5C970] text-[11px] font-semibold shrink-0">
                Terpadu
              </span>
            </div>
            <p className="text-xs text-stone-400 leading-relaxed">
              70+ indikator bawaan plus seluruh 68 indikator kustom (termasuk Support and Resistance 10 Zona 500 candle,
              TRM, Volume Profile, VWAP, BB+SMMA, Quant), overlay order paper trading multi-provider,
              pengaturan warna candle, crosshair ON/OFF, auto-fit, alat gambar lengkap, dan jembatan {TOTAL_API_COUNT} API publik aktif.
            </p>
          </section>

          {/* 2. Active Data Source Metadata */}
          <section className="rounded-xl bg-[#0F0F12] border border-white/[0.08] p-4 space-y-2.5 text-xs">
            <div className="flex items-center gap-2 text-[#EAB354] font-semibold">
              <Activity className="w-4 h-4 shrink-0" />
              <span>Sumber Data Aktif: {symbol}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div>
                <div className="text-stone-500">Penyedia</div>
                <div className="text-[#F2F0EB] font-semibold mt-0.5 truncate">{activeLabel}</div>
              </div>
              <div>
                <div className="text-stone-500">Jenis Akses</div>
                <div className="text-[#F5C970] font-medium mt-0.5">{activeAccess}</div>
              </div>
              <div>
                <div className="text-stone-500">Timeframe</div>
                <div className="text-[#F2F0EB] font-mono tabular-nums mt-0.5">
                  {timeframe} ({isAggActive ? 'Agregasi Live' : 'Native'})
                </div>
              </div>
              <div>
                <div className="text-stone-500">Status Feed</div>
                <div
                  className={`font-medium mt-0.5 ${
                    streamStatus === 'live'
                      ? 'text-[#22C58B]'
                      : streamStatus === 'error'
                        ? 'text-[#E5484D]'
                        : 'text-[#EAB354]'
                  }`}
                >
                  {streamLabel}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-white/[0.06] space-y-1 text-stone-400">
              <div>
                <span className="text-stone-500">Autentikasi:</span> Tanpa API Key ·{' '}
                <span className="text-stone-500">Pasar:</span>{' '}
                {finInstrument ? (finInstrument.seriesKind === 'close' ? 'Referensi/Harian' : 'Publik') : market === 'futures' ? 'Futures Perp' : 'Spot'}
              </div>
              <div>
                <span className="text-stone-500">Jenis Volume:</span> {VOLUME_DESC[activeVolType]}
              </div>
              <div>
                <span className="text-stone-500">Batas &amp; Rate Limit:</span> {activeRateLimit}
              </div>
              <div>
                <span className="text-stone-500">TF Native ({activeNativeTfs.length}):</span>{' '}
                <span className="font-mono text-stone-300">{activeNativeTfs.join(', ')}</span>
              </div>
              <p className="text-stone-300 pt-1 leading-relaxed">{activeCaveat}</p>
              <div className="text-[11px] text-stone-500">Atribusi: {activeAttribution}</div>
            </div>
          </section>

          {/* 3. Transparent Directory & Manual Live Probe of All 21 PDF APIs */}
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#EAB354]" />
                <h3 className="text-sm font-bold text-[#F2F0EB]">
                  Status {TOTAL_API_COUNT} API Publik Aktif (Tanpa Key)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void runProbeAll()}
                disabled={testingAll}
                className="min-h-[36px] px-3 rounded-xl bg-[#0B0B0D] border border-white/[0.12] hover:bg-white/[0.07] text-xs font-semibold text-[#F2F0EB] flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingAll ? 'animate-spin text-[#EAB354]' : ''}`} />
                <span>{testingAll ? 'Menguji Semua…' : 'Uji Semua Koneksi'}</span>
              </button>
            </div>
            <p className="text-[11px] text-stone-400">
              Koneksi tidak diuji otomatis saat halaman dibuka untuk menghindari rate-limit.
              Status hanya diperbarui dari hasil uji HTTP aktual melalui proxy backend.
            </p>

            <div className="rounded-xl bg-[#0F0F12] border border-white/[0.08] divide-y divide-white/[0.05] overflow-hidden">
              {/* Binance Row */}
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onOpenProviderSearch('binance');
                    onClose();
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="font-semibold text-[#F2F0EB] truncate">
                    1. {BINANCE_OVERVIEW_META.label}
                  </div>
                  <div className="text-[11px] text-stone-400 truncate">
                    {BINANCE_OVERVIEW_META.accessLabel} · Bursa Crypto ·{' '}
                    {BINANCE_OVERVIEW_META.nativeTimeframes.length} TF native + 5s–30s
                  </div>
                </button>
                <div className="font-mono text-[11px] shrink-0">{renderStatusText('binance')}</div>
                <button
                  type="button"
                  onClick={() => void runProbe('binance')}
                  disabled={testingIds.binance}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#0B0B0D] border border-white/[0.1] hover:bg-white/[0.07] text-[11px] font-semibold text-stone-200 shrink-0"
                >
                  Uji
                </button>
              </div>

              {/* Active Non-Binance APIs */}
              {ACTIVE_SOURCES.map((src, idx) => (
                <div
                  key={src.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenProviderSearch(src.id);
                      onClose();
                    }}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="font-semibold text-[#F2F0EB] flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: src.badge }}
                        aria-hidden="true"
                      />
                      <span className="truncate">
                        {idx + 2}. {src.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-400 truncate">
                      {src.accessLabel} · {GROUP_LABELS[src.group].split(' ')[0]} ·{' '}
                      {src.nativeTimeframes.length} TF native
                      {src.supportsSubMinuteAgg ? ' + 5s–30s' : ''}
                    </div>
                  </button>
                  <div className="font-mono text-[11px] shrink-0">{renderStatusText(src.id)}</div>
                  <button
                    type="button"
                    onClick={() => void runProbe(src.id)}
                    disabled={testingIds[src.id] || src.accessTier === 'downloader'}
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#0B0B0D] border border-white/[0.1] hover:bg-white/[0.07] disabled:opacity-45 text-[11px] font-semibold text-stone-200 shrink-0"
                  >
                    {src.accessTier === 'downloader' ? 'Lokal' : 'Uji'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

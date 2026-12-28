import React, { useEffect } from 'react';
import {
  Activity,
  X,
} from 'lucide-react';
import { ApiSyncPanel } from './ApiSyncPanel';
import {
  BINANCE_OVERVIEW_META,
  FIN_SOURCES,
  FIN_SOURCE_BY_ID,
  type FinInstrument,
  type FinSourceId,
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

          {/* 3. Shared Deep Sync Test Panel across All 22 Public APIs */}
          <ApiSyncPanel
            onOpenProvider={(providerId) => {
              onOpenProviderSearch(providerId);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
};

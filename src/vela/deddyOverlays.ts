/**
 * Deddy ST — overlay chart Vela untuk fitur terminal.
 *
 * `deddy.orders`: native indicator LEGEND-LESS (host-owned overlay) yang menggambar:
 *  1. Garis harga order paper-trading yang masih terbuka (ENTRY / TP / SL) — garis
 *     putus-putus. TP dan SL hanya diberi label teks pendek "TP" / "SL" (tanpa harga);
 *     LIQUIDASI hanya berupa teks "LIQ" tanpa garis. Price line Vela tidak menggambar
 *     judul, jadi teks level dibuat sebagai label terpisah.
 *  2. Label posisi terbuka: label panah pendek "▲ BUY" / "▼ SELL" DI TITIK HARGA ENTRY
 *     posisi, pada candle penutupan (candle terakhir). Tanpa lot, harga, maupun PnL.
 *  3. Order yang sudah ditutup: garis putus-putus dari harga buka → harga tutup (panah
 *     di titik tutup) plus label panah "▲ BUY" / "▼ SELL" di titik buka, tanpa info lain.
 *
 * Ketebalan garis dan ukuran label memakai satu nilai standar untuk web, PWA/app, phone,
 * tablet, maupun desktop (stage Vela render 1:1 pixel di semua perangkat).
 *
 * Data order hidup di store modul ini; pemilik UI memanggil `setDeddyOrderLines` /
 * `setDeddyOrderOverlayData` lalu `refreshDeddyOrdersOverlay(chart?)` untuk memicu
 * komputasi ulang.
 */

import { registerNativeIndicator, stableSeriesId } from '@luxalgo/vela/plugin';
import {
  type BoxTextSize,
  type DrawingLabel,
  type DrawingLine,
  type NativeIndicatorContext,
  type PriceLine,
  type Vela,
} from '@luxalgo/vela';

export const DEDDY_ORDERS_TYPE = 'deddy.orders';

const BUY_COLOR = '#22C58B';
const SELL_COLOR = '#E5484D';
const TEXT_ON_BUY = '#0B0B0D';
const TEXT_ON_SELL = '#FFFFFF';

export interface DeddyOrderLine {
  /** Harga order (limit/entry). */
  price: number;
  /** Label pendek di garis (mis. "BUY 0.5"). */
  label?: string;
  /** Warna garis; default: hijau untuk buy, merah untuk sell. */
  color?: string;
  side?: 'buy' | 'sell';
  /** Bila true, level mendapat label teks kecil `label` di ujung kanan chart. */
  showText?: boolean;
  /** Bila true, level HANYA ditampilkan sebagai teks (tanpa garis harga), mis. LIQ. */
  textOnly?: boolean;
}

let orderLines: DeddyOrderLine[] = [];

export function setDeddyOrderLines(lines: DeddyOrderLine[]): void {
  orderLines = lines.filter((l) => Number.isFinite(l.price) && l.price > 0);
}

export function getDeddyOrderLines(): DeddyOrderLine[] {
  return orderLines;
}

export type DeddyPositionSide = 'buy' | 'sell';

/** Posisi terbuka ter-agregasi per sisi untuk aset yang sedang tampil di chart. */
export interface DeddyOpenPosition {
  side: DeddyPositionSide;
  /** Total lot; 1 lot = 1 unit aset (nilai = harga aset saat ini). */
  lots: number;
  /** Harga order rata-rata (notional / total lot). */
  avgEntryPrice: number;
  /** Total margin (untuk ROE pada label). */
  marginUsd: number;
}

/** Order yang sudah ditutup, digambar sebagai garis harga buka → harga tutup. */
export interface DeddyClosedTrade {
  orderId: string;
  side: DeddyPositionSide;
  lots: number;
  entryPrice: number;
  exitPrice: number;
  openedAtMs: number;
  closedAtMs: number;
  pnlUsd: number;
}

export interface DeddyOrderOverlayData {
  positions: DeddyOpenPosition[];
  closedTrades: DeddyClosedTrade[];
  /** Jumlah desimal harga aset untuk teks label. */
  pricePrecision: number;
}

const EMPTY_OVERLAY_DATA: DeddyOrderOverlayData = {
  positions: [],
  closedTrades: [],
  pricePrecision: 2,
};

let overlayData: DeddyOrderOverlayData = EMPTY_OVERLAY_DATA;

export function setDeddyOrderOverlayData(data: Partial<DeddyOrderOverlayData>): void {
  const precision = Number(data.pricePrecision);
  overlayData = {
    positions: (data.positions ?? []).filter(
      (p) =>
        Number.isFinite(p.avgEntryPrice) &&
        p.avgEntryPrice > 0 &&
        Number.isFinite(p.lots) &&
        p.lots > 0,
    ),
    closedTrades: (data.closedTrades ?? []).filter(
      (t) =>
        Number.isFinite(t.entryPrice) &&
        t.entryPrice > 0 &&
        Number.isFinite(t.exitPrice) &&
        t.exitPrice > 0 &&
        Number.isFinite(t.openedAtMs) &&
        Number.isFinite(t.closedAtMs),
    ),
    pricePrecision:
      Number.isFinite(precision) && precision >= 0 ? Math.min(10, Math.floor(precision)) : 2,
  };
}

export function getDeddyOrderOverlayData(): DeddyOrderOverlayData {
  return overlayData;
}

export interface DeddyOverlayMetrics {
  /** Tebal garis (px) untuk garis order dan garis order tertutup. */
  lineWidth: number;
  /** Ukuran teks label posisi terbuka. */
  labelSize: BoxTextSize;
  /** Ukuran teks label level TP / SL / LIQ dan label panah BUY/SELL. */
  levelLabelSize: BoxTextSize;
}

/**
 * Metrik visual overlay yang terstandardisasi lintas perangkat (web, PWA/app, phone,
 * tablet, desktop). Stage Vela di shell aplikasi dikompensasi terhadap zoom perangkat
 * (`.pm-vela-stage { zoom: 1 / --pm-app-scale }`, lihat index.css), sehingga chart selalu
 * render 1:1 pixel di semua perangkat — satu nilai standar berlaku di mana-mana:
 * garis tipis 1.5 px dan label kecil agar tidak menutupi candle.
 */
export function getDeddyOverlayMetrics(): DeddyOverlayMetrics {
  return { lineWidth: 1.5, labelSize: 'small', levelLabelSize: 'small' };
}

function labelBase(
  instanceId: string,
  key: string,
  size: BoxTextSize,
): Pick<DrawingLabel, 'id' | 'paneId' | 'yloc' | 'size' | 'fontFamily' | 'bold' | 'overlay' | 'italic'> {
  return {
    id: stableSeriesId({ instanceId, kind: 'label', title: key, ordinal: 0 }),
    paneId: '',
    yloc: 'price',
    size,
    fontFamily: 'monospace',
    bold: true,
    italic: false,
    overlay: true,
  };
}

let registered = false;

/** Daftarkan overlay sekali per halaman (sebelum chart dibuat juga boleh). */
export function registerDeddyOrdersOverlay(): void {
  if (registered) return;
  registered = true;

  registerNativeIndicator({
    type: DEDDY_ORDERS_TYPE,
    title: 'Order Deddy ST',
    shortTitle: 'Orders',
    paneHint: 'price',
    overlay: true,
    legend: false, // host-owned overlay: tanpa baris legend, tanpa objek di tree
    catalog: false, // tidak muncul di picker indikator
    inputsSchema: () => [{ key: 'seed', title: 'Seed', type: 'int', defval: 0, min: 0, max: 1_000_000 }],
    defaultInputs: () => ({ seed: 0 }),
    create: () => {
      let ctx: NativeIndicatorContext | null = null;
      const compute = () => {
        if (!ctx) return;
        const metrics = getDeddyOverlayMetrics();
        const data = getDeddyOrderOverlayData();
        const bars = ctx.bars();
        const last = bars.length > 0 ? bars[bars.length - 1] : null;
        const firstTime = bars.length > 0 ? Number(bars[0].time) : NaN;
        const lastTime = last ? Number(last.time) : NaN;

        // 1. Garis harga order terbuka (ENTRY / TP / SL) — putus-putus, tebal terstandardisasi.
        //    Level `textOnly` (LIQ) tidak punya garis.
        const priceLines: PriceLine[] = getDeddyOrderLines()
          .filter((line) => !line.textOnly)
          .map((line, idx) => ({
            id: stableSeriesId({
              instanceId: DEDDY_ORDERS_TYPE,
              kind: 'hline',
              title: line.label ?? `order-${idx + 1}`,
              ordinal: idx,
            }),
            paneId: '',
            price: line.price,
            color: line.color ?? (line.side === 'sell' ? SELL_COLOR : BUY_COLOR),
            lineStyle: 'dashed' as const,
            width: metrics.lineWidth,
            title: line.label,
          }));

        const labels: DrawingLabel[] = [];
        const lines: DrawingLine[] = [];

        // 1b. Teks level (TP / SL / LIQ): hanya "TP" / "SL" / "LIQ" di ujung kanan chart,
        //     pada level harganya. Price line Vela tidak menggambar judul, jadi perlu label.
        if (last) {
          getDeddyOrderLines().forEach((line, idx) => {
            if (!line.showText) return;
            const color = line.color ?? (line.side === 'sell' ? SELL_COLOR : BUY_COLOR);
            labels.push({
              ...labelBase(
                DEDDY_ORDERS_TYPE,
                `level-${idx}-${line.label ?? ''}`,
                metrics.levelLabelSize,
              ),
              xloc: 'bar_index',
              x: bars.length - 1,
              y: line.price,
              text: line.label ?? '',
              style: 'label_right',
              color,
              textColor: line.side === 'sell' ? TEXT_ON_SELL : TEXT_ON_BUY,
              textAlign: 'center',
            });
          });
        }

        // 2. Label posisi terbuka: label panah pendek "▲ BUY" / "▼ SELL" di titik harga
        //    entry posisi, pada candle penutupan (candle terakhir). Tanpa info lain.
        if (last) {
          data.positions.forEach((pos, i) => {
            const isBuy = pos.side === 'buy';
            labels.push({
              ...labelBase(DEDDY_ORDERS_TYPE, `position-${i}-${pos.side}`, metrics.labelSize),
              xloc: 'bar_index',
              x: bars.length - 1,
              y: pos.avgEntryPrice,
              text: `${isBuy ? '▲' : '▼'} ${isBuy ? 'BUY' : 'SELL'}`,
              style: 'label_right',
              color: isBuy ? BUY_COLOR : SELL_COLOR,
              textColor: isBuy ? TEXT_ON_BUY : TEXT_ON_SELL,
              textAlign: 'center',
            });
          });
        }

        // 3. Order yang sudah ditutup: garis putus-putus harga buka → harga tutup (panah
        //    di titik tutup, warna mengikuti profit/loss) + label panah BUY/SELL di titik
        //    buka, tanpa info lain.
        if (last && Number.isFinite(lastTime)) {
          for (const trade of data.closedTrades) {
            if (trade.closedAtMs < firstTime) continue; // seluruhnya sebelum riwayat termuat
            const x2 = Math.min(trade.closedAtMs, lastTime);
            const x1 = Math.min(trade.openedAtMs, x2);
            const entryIsBuy = trade.side === 'buy';
            labels.push({
              ...labelBase(
                DEDDY_ORDERS_TYPE,
                `trade-entry-${trade.orderId}`,
                metrics.levelLabelSize,
              ),
              xloc: 'bar_time',
              x: x1,
              y: trade.entryPrice,
              text: `${entryIsBuy ? '▲' : '▼'} ${entryIsBuy ? 'BUY' : 'SELL'}`,
              style: 'label_right',
              color: entryIsBuy ? BUY_COLOR : SELL_COLOR,
              textColor: entryIsBuy ? TEXT_ON_BUY : TEXT_ON_SELL,
              textAlign: 'center',
            });
            const profit = trade.pnlUsd >= 0;
            const lineColor = profit ? BUY_COLOR : SELL_COLOR;
            lines.push({
              id: stableSeriesId({
                instanceId: DEDDY_ORDERS_TYPE,
                kind: 'line',
                title: `trade-${trade.orderId}`,
                ordinal: 0,
              }),
              paneId: '',
              xloc: 'bar_time',
              x1,
              y1: trade.entryPrice,
              x2,
              y2: trade.exitPrice,
              extend: 'none',
              color: lineColor,
              invisible: false,
              width: metrics.lineWidth,
              style: 'dashed',
              arrowLeft: false,
              arrowRight: true,
              overlay: true,
            });
          }
        }

        ctx.emit({ series: [], priceLines, labels, lines });
      };
      return {
        start: (c) => {
          ctx = c;
          compute();
        },
        onBars: compute,
        onViewport: () => {},
        setInputs: () => compute(),
        suspend: () => {},
        resume: compute,
        stop: () => {
          ctx = null;
        },
      };
    },
  });
}

let activeChart: Vela | null = null;

/**
 * Pemicu komputasi ulang overlay pada chart yang sedang jalan. Bila `chart` diberikan,
 * chart itu juga dicatat sebagai chart aktif sehingga pemanggilan berikutnya tanpa argumen
 * (mis. dari App setelah data order berubah) tetap mengenai chart yang benar.
 */
export function refreshDeddyOrdersOverlay(chart?: Vela): void {
  if (chart) activeChart = chart;
  const target = chart ?? activeChart;
  if (!target) return;
  try {
    const existing = target
      .indicators()
      .find((h) => h.nativeType === DEDDY_ORDERS_TYPE);
    const seed = Math.floor(Math.random() * 1_000_000);
    if (existing) {
      existing.setInputs({ seed });
    } else {
      target.addNativeIndicator(DEDDY_ORDERS_TYPE, { inputs: { seed } });
    }
  } catch {
    /* chart belum siap / sedang berpindah pasar — abaikan */
  }
}

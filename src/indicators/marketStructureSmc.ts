/**
 * SMC PRO — Support & Resistance 10 Zona Horizontal (500 Candle History).
 *
 * Algoritma:
 * 1. Mengambil hingga 500 candle historis terbaru (SNR_HISTORY_LIMIT = 500).
 * 2. Membagi riwayat candle secara merata menjadi 10 segmen waktu (50 candle per
 *    segmen jika tersedia 500 candle penuh) untuk menghitung sentuhan dan sebaran
 *    segmen tiap zona secara transparan.
 * 3. Membagi rentang harga [windowLow, windowHigh] menjadi TEPAT 10 zona horizontal
 *    dengan 9 GAP yang UKURANNYA SAMA PERSIS di antara setiap pasangan zona
 *    berurutan (`zone[i+1].low - zone[i].high === gapSize` untuk semua i = 0..8).
 * 4. Tidak ada Order Block, Breaker, Supply/Demand, FVG, BOS/CHoCH, struktur
 *    internal, atau liquidity EQH/EQL — murni 10 zona SnR horizontal.
 */

export const SNR_HISTORY_LIMIT = 500;
export const SMC_HISTORY_LIMIT = SNR_HISTORY_LIMIT;
export const SNR_ZONE_COUNT = 10;

export type SnrZoneRole = 'support' | 'resistance' | 'neutral';

export interface OHLCVBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface SnrZone {
  id: string;
  /** Indeks 0 (terbawah) hingga 9 (teratas). */
  index: number;
  /** Label ringkas: S1..Sn, R1..Rn, atau S/R untuk zona tempat harga berada. */
  label: string;
  role: SnrZoneRole;
  low: number;
  high: number;
  mid: number;
  /** Indeks candle awal jendela 500 candle. */
  startIndex: number;
  /** Indeks candle terbaru. */
  endIndex: number;
  startTime: number;
  endTime: number;
  /** Jumlah candle dalam jendela 500 candle yang menyentuh zona ini. */
  touches: number;
  /** Jumlah segmen waktu (dari 10 segmen rata) yang menyentuh zona ini. */
  segmentsTouched: number;
  /** Persentase sentuhan relatif terhadap total candle jendela (0..100). */
  strengthPct: number;
}

export interface IndicatorConfig {
  snrLookback: number;
  snrZoneCount: number;
  /** Rasio tinggi setiap gap terhadap total rentang harga 500 candle (0.01..0.08). */
  snrGapRatio: number;
  snrSupportColor: string;
  snrResistanceColor: string;
  snrNeutralColor: string;
  snrFillOpacity: number;
  snrBorderOpacity: number;
  snrBorderWidth: number;
  snrShowLabels: boolean;
  snrShowMidline: boolean;
  snrExtendRightBars: number;
}

export interface IndicatorDiagnostics {
  barsUsed: number;
  segmentCount: number;
  barsPerSegment: number;
  windowLow: number;
  windowHigh: number;
  totalSpan: number;
  zoneCount: number;
  zoneHeight: number;
  gapSize: number;
  /** Maksimum selisih absolut antar ukuran gap (seharusnya mendekati 0). */
  maxGapDelta: number;
  currentPrice: number;
}

export interface IndicatorResult {
  zones: SnrZone[];
  diagnostics: IndicatorDiagnostics;
}

export const DEFAULT_SNR_CONFIG: IndicatorConfig = {
  snrLookback: SNR_HISTORY_LIMIT,
  snrZoneCount: SNR_ZONE_COUNT,
  snrGapRatio: 0.03,
  snrSupportColor: '#22C58B',
  snrResistanceColor: '#E5484D',
  snrNeutralColor: '#EAB354',
  snrFillOpacity: 0.16,
  snrBorderOpacity: 0.72,
  snrBorderWidth: 1,
  snrShowLabels: true,
  snrShowMidline: true,
  snrExtendRightBars: 6,
};

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function normalizeConfig(raw?: Record<string, unknown>): IndicatorConfig {
  if (!raw) return DEFAULT_SNR_CONFIG;
  const snrLookback = Math.round(clampNumber(raw.snrLookback, SNR_HISTORY_LIMIT, 10, SNR_HISTORY_LIMIT));
  const snrZoneCount = SNR_ZONE_COUNT; // Dikunci tepat 10 zona sesuai spesifikasi
  const snrGapRatio = clampNumber(raw.snrGapRatio, DEFAULT_SNR_CONFIG.snrGapRatio, 0.01, 0.08);
  const hex = (v: unknown, fb: string) =>
    typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb;
  return {
    snrLookback,
    snrZoneCount,
    snrGapRatio,
    snrSupportColor: hex(raw.snrSupportColor, DEFAULT_SNR_CONFIG.snrSupportColor),
    snrResistanceColor: hex(raw.snrResistanceColor, DEFAULT_SNR_CONFIG.snrResistanceColor),
    snrNeutralColor: hex(raw.snrNeutralColor, DEFAULT_SNR_CONFIG.snrNeutralColor),
    snrFillOpacity: clampNumber(raw.snrFillOpacity, DEFAULT_SNR_CONFIG.snrFillOpacity, 0.04, 0.65),
    snrBorderOpacity: clampNumber(raw.snrBorderOpacity, DEFAULT_SNR_CONFIG.snrBorderOpacity, 0.15, 1),
    snrBorderWidth: Math.round(clampNumber(raw.snrBorderWidth, DEFAULT_SNR_CONFIG.snrBorderWidth, 1, 4)),
    snrShowLabels: raw.snrShowLabels !== false,
    snrShowMidline: raw.snrShowMidline !== false,
    snrExtendRightBars: Math.round(clampNumber(raw.snrExtendRightBars, DEFAULT_SNR_CONFIG.snrExtendRightBars, 0, 24)),
  };
}

/**
 * Menghitung tepat 10 zona horizontal Support & Resistance dari hingga 500 candle
 * historis yang dibagi rata, dengan 9 gap antar zona yang berukuran sama persis.
 */
export function computeMarketStructureSmc(
  rawCandles: readonly OHLCVBar[],
  rawConfig?: Record<string, unknown>,
): IndicatorResult {
  const cfg = normalizeConfig(rawConfig);
  const valid: Array<{ bar: OHLCVBar; origIndex: number }> = [];
  for (let i = 0; i < rawCandles.length; i++) {
    const b = rawCandles[i];
    if (
      b &&
      Number.isFinite(Number(b.time)) &&
      Number.isFinite(b.high) &&
      Number.isFinite(b.low) &&
      Number.isFinite(b.close)
    ) {
      valid.push({ bar: b, origIndex: i });
    }
  }

  if (valid.length === 0) {
    return {
      zones: [],
      diagnostics: {
        barsUsed: 0,
        segmentCount: SNR_ZONE_COUNT,
        barsPerSegment: 0,
        windowLow: 0,
        windowHigh: 0,
        totalSpan: 0,
        zoneCount: 0,
        zoneHeight: 0,
        gapSize: 0,
        maxGapDelta: 0,
        currentPrice: 0,
      },
    };
  }

  const startOffset = Math.max(0, valid.length - cfg.snrLookback);
  const windowItems = valid.slice(startOffset);
  const barsUsed = windowItems.length;
  const startIndex = windowItems[0]!.origIndex;
  const endIndex = windowItems[barsUsed - 1]!.origIndex;
  const startTime = Number(windowItems[0]!.bar.time);
  const endTime = Number(windowItems[barsUsed - 1]!.bar.time);
  const currentPrice = windowItems[barsUsed - 1]!.bar.close;

  let windowLow = Infinity;
  let windowHigh = -Infinity;
  for (const item of windowItems) {
    const lo = Math.min(item.bar.low, item.bar.high);
    const hi = Math.max(item.bar.low, item.bar.high);
    if (lo < windowLow) windowLow = lo;
    if (hi > windowHigh) windowHigh = hi;
  }

  if (!Number.isFinite(windowLow) || !Number.isFinite(windowHigh)) {
    windowLow = currentPrice * 0.99;
    windowHigh = currentPrice * 1.01;
  }
  if (windowHigh <= windowLow) {
    const pad = Math.max(Math.abs(windowLow) * 0.002, 1e-6);
    windowLow -= pad;
    windowHigh += pad;
  }

  const zoneCount = SNR_ZONE_COUNT; // Tepat 10 zona
  const totalSpan = windowHigh - windowLow;
  const gapCount = zoneCount - 1; // Tepat 9 gap
  // Pastikan total ruang gap tidak pernah menghabiskan tinggi zona
  const safeGapRatio = Math.min(cfg.snrGapRatio, 0.85 / gapCount);
  const gapSize = totalSpan * safeGapRatio;
  const zoneHeight = (totalSpan - gapCount * gapSize) / zoneCount;

  // Hitung sentuhan dan cakupan segmen waktu dari 10 segmen history yang dibagi rata
  const barsPerSegment = barsUsed / zoneCount;
  const rawZones: Array<{
    index: number;
    low: number;
    high: number;
    mid: number;
    touches: number;
    segmentsTouched: number;
    strengthPct: number;
    role: SnrZoneRole;
  }> = [];

  for (let i = 0; i < zoneCount; i++) {
    const low = windowLow + i * (zoneHeight + gapSize);
    const high = i === zoneCount - 1 ? windowHigh : low + zoneHeight;
    const mid = (low + high) / 2;

    let touches = 0;
    const touchedSegments = new Set<number>();
    for (let k = 0; k < barsUsed; k++) {
      const b = windowItems[k]!.bar;
      const bLo = Math.min(b.low, b.high);
      const bHi = Math.max(b.low, b.high);
      if (bHi >= low && bLo <= high) {
        touches += 1;
        const segIdx = Math.min(zoneCount - 1, Math.floor((k * zoneCount) / barsUsed));
        touchedSegments.add(segIdx);
      }
    }

    const role: SnrZoneRole =
      currentPrice > high ? 'support' : currentPrice < low ? 'resistance' : 'neutral';

    rawZones.push({
      index: i,
      low,
      high,
      mid,
      touches,
      segmentsTouched: touchedSegments.size,
      strengthPct: barsUsed > 0 ? Math.round((touches / barsUsed) * 100) : 0,
      role,
    });
  }

  // Beri label urut dari harga saat ini: Support terdekat = S1, Resistance terdekat = R1
  const supports = rawZones.filter((z) => z.role === 'support').reverse();
  const resistances = rawZones.filter((z) => z.role === 'resistance');
  const labelByIndex = new Map<number, string>();
  supports.forEach((z, idx) => labelByIndex.set(z.index, `S${idx + 1}`));
  resistances.forEach((z, idx) => labelByIndex.set(z.index, `R${idx + 1}`));
  for (const z of rawZones) {
    if (z.role === 'neutral') labelByIndex.set(z.index, 'S/R');
  }

  const zones: SnrZone[] = rawZones.map((z) => ({
    id: `snr_${z.index}`,
    index: z.index,
    label: labelByIndex.get(z.index) ?? `Z${z.index + 1}`,
    role: z.role,
    low: z.low,
    high: z.high,
    mid: z.mid,
    startIndex,
    endIndex,
    startTime,
    endTime,
    touches: z.touches,
    segmentsTouched: z.segmentsTouched,
    strengthPct: z.strengthPct,
  }));

  let maxGapDelta = 0;
  for (let i = 0; i < zones.length - 1; i++) {
    const gap = zones[i + 1]!.low - zones[i]!.high;
    const delta = Math.abs(gap - gapSize);
    if (delta > maxGapDelta) maxGapDelta = delta;
  }

  return {
    zones,
    diagnostics: {
      barsUsed,
      segmentCount: zoneCount,
      barsPerSegment,
      windowLow,
      windowHigh,
      totalSpan,
      zoneCount: zones.length,
      zoneHeight,
      gapSize,
      maxGapDelta,
      currentPrice,
    },
  };
}

export const calculateMarketStructureIndicator = computeMarketStructureSmc;

export function renderIndicatorOutput(result: IndicatorResult): string {
  const { diagnostics, zones } = result;
  const header = `SnR ${zones.length} Zona (${diagnostics.barsUsed} candle, gap=${diagnostics.gapSize.toPrecision(4)})`;
  return [header, ...zones.map((z) => `${z.label}: ${z.low.toPrecision(6)} - ${z.high.toPrecision(6)} (${z.touches}x)`)].join('\n');
}

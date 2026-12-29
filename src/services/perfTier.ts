/*
 *  Deddy Super Terminal - perf tier engine.
 *
 *  Deteksi kemampuan perangkat untuk memilih intensitas efek visual berat
 *  (globe canvas, grain, backdrop-filter, shimmer). Tier layout (pm-tier-*)
 *  mengatur UKURAN tampilan; tier ini mengatur BEBAN render — hp tetap hp,
 *  tablet tetap tablet, desktop tetap desktop, tanpa ada yang berat.
 *
 *  Sinyal yang dibaca (semua opsional, aman di browser mana pun):
 *   - hardwareConcurrency   jumlah inti CPU logis
 *   - deviceMemory          RAM perkiraan (Chrome/Android, GB)
 *   - pointer: coarse       layar sentuh
 *   - viewport kecil        min(width, height) < 480
 *   - Save-Data             hemat data aktif
 *   - prefers-reduced-motion  pengguna minta minim animasi
 *   - effectiveType         kelas jaringan (2g/3g lambat)
 *
 *  Hasil dipasang sebagai data attribute pada <html> sebelum React mount,
 *  sehingga CSS intro & canvas globe langsung bisa membacanya:
 *   html[data-perf-tier="low" | "mid" | "high"]
 */

export type PerfTier = 'low' | 'mid' | 'high';

export interface PerfSignals {
  cores: number;
  memoryGb: number | null;
  coarsePointer: boolean;
  smallViewport: boolean;
  saveData: boolean;
  reducedMotion: boolean;
  effectiveType: string | null;
}

interface NetworkInformationLike {
  effectiveType?: string;
  saveData?: boolean;
}

type NavigatorLike = Navigator & {
  deviceMemory?: number;
  connection?: NetworkInformationLike;
};

export function readPerfSignals(): PerfSignals {
  const nav = (typeof navigator !== 'undefined' ? navigator : {}) as NavigatorLike;
  return {
    cores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : 8,
    memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    coarsePointer:
      typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    smallViewport:
      typeof window !== 'undefined' && Math.min(window.innerWidth, window.innerHeight) < 480,
    saveData: !!nav.connection?.saveData,
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    effectiveType: nav.connection?.effectiveType ?? null,
  };
}

/**
 * Skor ringan: >= 4 = low, >= 2 = mid, selain itu high.
 * Desktop baru tanpa sinyal membatasi RAM selalu jatuh ke high.
 */
export function computePerfTier(s: PerfSignals): PerfTier {
  if (s.reducedMotion || s.saveData) return 'low';

  let score = 0;
  if (s.cores <= 4) score += 2;
  else if (s.cores <= 8) score += 1;

  if (s.memoryGb !== null) {
    if (s.memoryGb <= 2) score += 2;
    else if (s.memoryGb <= 4) score += 1;
  }

  if (s.coarsePointer && s.smallViewport) score += 2;
  else if (s.coarsePointer) score += 1;

  const slowNet =
    s.effectiveType === 'slow-2g' || s.effectiveType === '2g' || s.effectiveType === '3g';
  if (slowNet) score += 1;

  if (score >= 4) return 'low';
  if (score >= 2) return 'mid';
  return 'high';
}

/** Deteksi sekali sebelum mount dan pasang di <html>. */
export function applyPerfTier(): PerfTier {
  const tier = computePerfTier(readPerfSignals());
  try {
    document.documentElement.dataset.perfTier = tier;
  } catch {
    /* no-op */
  }
  return tier;
}

export function currentPerfTier(): PerfTier {
  const value = document.documentElement?.dataset?.perfTier;
  return value === 'low' || value === 'mid' || value === 'high' ? value : 'high';
}

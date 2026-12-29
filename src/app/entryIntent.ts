/**
 * entryIntent.ts — niat masuk terminal dari Gerbang Jelajah (hub web).
 *
 * Hub di latar pembuka (browser) menawarkan pintu masuk berbeda: masuk chart
 * langsung, jelajah workspace aset, atau cari aset dulu. Nilai di-set AppGate
 * sebelum fase boot, dibaca SEKALI oleh useTerminalShellState saat App mount,
 * lalu dihapus — satu paket, tanpa state lintas render.
 */

import type { FinSourceId } from '../services/financialSources';

export interface TerminalEntryIntent {
  /** Layar workspace saat terminal pertama tampil. Default 'chart'. */
  screen?: 'chart' | 'assets' | 'trade';
  /** Buka modal pencarian aset segera setelah mount. */
  openSearch?: boolean;
  /** Filter penyedia awal saat pencarian aset dibuka dari dasbor web. */
  searchProvider?: 'global' | 'binance' | FinSourceId;
  /** Query awal pencarian aset global. */
  searchQuery?: string;
}

let pendingIntent: TerminalEntryIntent | null = null;

export function setTerminalEntryIntent(intent: TerminalEntryIntent | null): void {
  pendingIntent = intent;
}

/** Baca dan hapus intent (sekali pakai per mount terminal). */
export function consumeTerminalEntryIntent(): TerminalEntryIntent | null {
  const value = pendingIntent;
  pendingIntent = null;
  return value;
}

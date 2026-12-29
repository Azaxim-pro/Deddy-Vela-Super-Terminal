/**
 * verify-market-gates.ts — pengujian "gerbang" masuk chart untuk SETIAP aset
 * dan SETIAP penyedia.
 *
 * Setiap jalan masuk ke chart (pencarian global, watchlist, home screen,
 * simbol kustom, sinkron balik chart Vela) akhirnya melewati pemetaan
 * toVelaMarket() / fromVelaMarket() + registri instrument finansial. Test ini
 * memastikan round-trip identik: pilih aset A → chart membuka aset A, bukan B.
 *
 *   1. Semua instrument per penyedia: terminal → Vela → terminal identik.
 *   2. Simbol kustom per penyedia (format symbolHint) → gerbang terbuka benar.
 *   3. Binance spot & futures (termasuk suffix .P) → round-trip identik.
 *   4. Round-trip 30 timeframe terminal ↔ Vela tanpa downgrade.
 *   5. `DEDDY:` / `COINBASE:` / suffix `.P` di-resolve ke instrument yang benar.
 *
 * Pemakaian: npx tsx scripts/verify-market-gates.ts
 * Exit code: 0 = semua gerbang lulus, 1 = ada gerbang gagal.
 */
import {
  FIN_SOURCE_BY_ID,
  listFinInstruments,
  buildCustomFinInstrument,
  type FinSourceId,
} from '../src/services/financialSources';
import {
  toVelaMarket,
  fromVelaMarket,
  terminalTfToVela,
  velaTfToTerminal,
} from '../src/vela/marketMap';
import { ALL_TIMEFRAMES } from '../src/services/binanceApi';

let pass = 0;
const failures: string[] = [];

function check(label: string, ok: boolean, detail = ''): void {
  if (ok) {
    pass++;
  } else {
    failures.push(`${label}${detail ? ' — ' + detail : ''}`);
  }
}

// ---- 1) Setiap instrument per penyedia: round-trip terminal ↔ Vela ---------
const sources = Object.keys(FIN_SOURCE_BY_ID) as FinSourceId[];
let instrumentTotal = 0;
for (const sourceId of sources) {
  const list = listFinInstruments(sourceId);
  instrumentTotal += list.length;
  for (const inst of list) {
    const vela = toVelaMarket(inst.symbol, 'spot', inst);
    const back = fromVelaMarket(vela.symbol);
    const ok =
      !!back &&
      !!back.finInstrument &&
      back.finInstrument.sourceId === inst.sourceId &&
      back.finInstrument.native === inst.native &&
      back.symbol === inst.symbol &&
      back.market === 'spot';
    check(
      `gate ${sourceId}:${inst.native}`,
      ok,
      ok ? '' : `vela=${vela.symbol} back=${back ? `${back.finInstrument?.sourceId}.${back.finInstrument?.native} → ${back.symbol}` : 'null'}`,
    );
  }
}

// ---- 2) Simbol kustom per penyedia ------------------------------------------
let customTotal = 0;
for (const sourceId of sources) {
  const meta = FIN_SOURCE_BY_ID[sourceId];
  const inst = buildCustomFinInstrument(sourceId, meta.symbolHint ?? 'BTCUSDT');
  if (!inst) continue;
  customTotal++;
  const vela = toVelaMarket(inst.symbol, 'spot', inst);
  const back = fromVelaMarket(vela.symbol);
  const ok =
    !!back?.finInstrument &&
    back.finInstrument.sourceId === inst.sourceId &&
    back.finInstrument.native === inst.native;
  check(`custom ${sourceId}:${inst.native}`, ok, `vela=${vela.symbol}`);
}

// ---- 3) Binance spot & futures ----------------------------------------------
const BINANCE_CASES: ReadonlyArray<readonly [string, 'spot' | 'futures']> = [
  ['BTCUSDT', 'spot'],
  ['ETHUSDT', 'spot'],
  ['SOLUSDT', 'spot'],
  ['BNBUSDT', 'spot'],
  ['XRPUSDT', 'spot'],
  ['BTCUSDT', 'futures'],
  ['ETHUSDT', 'futures'],
  ['SOLUSDT', 'futures'],
];
for (const [sym, market] of BINANCE_CASES) {
  const vela = toVelaMarket(sym, market, null);
  const back = fromVelaMarket(vela.symbol);
  const ok =
    !!back && back.symbol === sym && back.market === market && back.finInstrument === null;
  check(`binance ${sym} ${market}`, ok, `vela=${vela.symbol} back=${back?.symbol}/${back?.market}`);
}

// ---- 4) Round-trip timeframe -------------------------------------------------
for (const item of ALL_TIMEFRAMES) {
  const vela = terminalTfToVela(item.value);
  const back = velaTfToTerminal(vela);
  check(`tf ${item.value}`, back === item.value, `vela=${vela} back=${back}`);
}

// ---- 5) Format Vela liar harus resolve ke instrument yang benar --------------
const dir = (id: FinSourceId) => listFinInstruments(id)[0];
const sampleOkx = dir('okx');
if (sampleOkx) {
  const back = fromVelaMarket(`DEDDY:okx.${sampleOkx.native}`);
  check('wildcard DEDDY:okx', back?.finInstrument?.native === sampleOkx.native, `back=${back?.finInstrument?.native}`);
}
const sampleCb = dir('coinbase');
if (sampleCb) {
  const back = fromVelaMarket(`COINBASE:${sampleCb.native}`);
  check('wildcard COINBASE:', back?.finInstrument?.native === sampleCb.native, `back=${back?.finInstrument?.native}`);
}
check('wildcard BINANCE:BTCUSDT.P', (() => {
  const back = fromVelaMarket('BINANCE:BTCUSDT.P');
  return back?.symbol === 'BTCUSDT' && back?.market === 'futures';
})());

// ---- Laporan ------------------------------------------------------------------
console.log('=== VERIFIKASI GERBANG CHART (aset & penyedia) ===');
console.log(`Penyedia      : ${sources.length}`);
console.log(`Instrument    : ${instrumentTotal} (+ ${customTotal} kustom)`);
console.log(`Kasus uji     : ${pass + failures.length}`);
console.log(`Lulus         : ${pass}`);
if (failures.length > 0) {
  console.log(`\nGAGAL (${failures.length}):`);
  for (const f of failures) console.log(`  ✗ ${f}`);
  process.exit(1);
}
console.log('\nSEMUA GERBANG LULUS ✓');

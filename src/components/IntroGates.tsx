import React, { useState } from 'react';
import {
  ArrowRight,
  Gauge,
  HardDrive,
  KeyRound,
  Layers,
  Moon,
  NotebookPen,
  PenTool,
  Radio,
  Search,
  Smartphone,
} from 'lucide-react';
import './introGates.css';

/**
 * Gerbang Pembuka — lapisan presentasi sebelum terminal.
 * Empat babak: Overture (identitas), Pengantar (cerita projek),
 * Kapabilitas (info fitur), Jelajah (workspace awal: cari & pilih tujuan).
 * Digerakkan dari AppGate. App terpasang (PWA standalone) melewati semuanya.
 */

const dly = (ms: number) => ({ '--d': `${ms}ms` } as React.CSSProperties);

const GateSkip: React.FC<{ onSkip: () => void }> = ({ onSkip }) => (
  <button type="button" className="ig-skip" onClick={onSkip} aria-label="Lewati ke gerbang masuk">
    Lewati gerbang
  </button>
);

const GateRail: React.FC<{ active: number }> = ({ active }) => (
  <div className="ig-rail" aria-hidden="true">
    {[1, 2, 3, 4].map((n) => (
      <span key={n} className={`ig-rail-seg${n <= active ? ' is-on' : ''}`} />
    ))}
  </div>
);

/* --- Gerbang 01 · Overture ------------------------------------------------- */

export const OvertureGate: React.FC<{ onContinue: () => void; onSkip: () => void }> = ({
  onContinue,
  onSkip,
}) => (
  <div className="ig-gate" data-ig-gate="overture">
    <div className="ig-gate-inner">
      <div className="ig-rise" style={dly(80)}>
        <span className="ig-kicker">Est. 2026 · Pro Market Terminal</span>
      </div>
      <h1 className="ig-wordmark ig-rise" style={dly(210)}>
        Deddy <em className="ig-grad-text">Vela</em>
      </h1>
      <div className="ig-hairline" aria-hidden="true" />
      <div className="ig-sub-mono ig-rise" style={dly(380)}>
        Super Terminal
      </div>
      <p className="ig-lede ig-rise" style={dly(500)}>
        Ruang kerja untuk pembaca ritme pasar — presisi di angka, tenang di rupa.
      </p>
      <div className="ig-rise" style={dly(680)}>
        <button type="button" className="ig-cta-ghost" onClick={onContinue}>
          Buka Gerbang
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
    <GateSkip onSkip={onSkip} />
    <GateRail active={1} />
  </div>
);

/* --- Gerbang 02 · Pengantar ------------------------------------------------- */

const INTRO_ROWS = [
  {
    num: '01',
    title: 'Engine Vela™',
    desc: 'Render mulus 60 fps — zoom sampai satu candle tanpa kehilangan detail.',
  },
  {
    num: '02',
    title: 'Data tanpa hambatan',
    desc: 'Spot, futures, dan pasar finansial dunia lewat penyedia publik, tanpa kunci API.',
  },
  {
    num: '03',
    title: 'Milik penuh Anda',
    desc: 'Ruang kerja, tema, dan preferensi indikator tersimpan lokal di perangkat.',
  },
] as const;

export const PengantarGate: React.FC<{ onContinue: () => void; onSkip: () => void }> = ({
  onContinue,
  onSkip,
}) => (
  <div className="ig-gate" data-ig-gate="pengantar">
    <div className="ig-gate-inner ig-gate-inner--left">
      <div className="ig-rise" style={dly(80)}>
        <span className="ig-kicker">Gerbang 02 · Pengantar</span>
      </div>
      <h2 className="ig-h2 ig-rise" style={dly(210)}>
        Terminal pasar,
        <br />
        dengan <em className="ig-grad-text">selera.</em>
      </h2>
      <p className="ig-body ig-rise" style={dly(350)}>
        Di dalamnya berdetak engine chart Vela™ — kanvas harga yang halus sampai piksel terakhir,
        hidup dengan data langsung dari Binance, Coinbase, hingga Hyperliquid.
      </p>
      <ul className="ig-rows ig-rise" style={dly(480)}>
        {INTRO_ROWS.map((r) => (
          <li className="ig-row" key={r.num}>
            <span className="ig-row-num">{r.num}</span>
            <div>
              <h3>{r.title}</h3>
              <p>{r.desc}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="ig-rise" style={dly(650)}>
        <button type="button" className="ig-cta-ghost" onClick={onContinue}>
          Lanjutkan
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
    <GateSkip onSkip={onSkip} />
    <GateRail active={2} />
  </div>
);

/* --- Gerbang 03 · Kapabilitas ------------------------------------------------ */

const CAPABILITIES = [
  {
    icon: Gauge,
    title: '70+ Indikator',
    desc: 'Pustaka klasik sampai overlay Deddy yang dirancang khusus.',
  },
  {
    icon: Radio,
    title: 'Data Real-Time',
    desc: 'Binance, Coinbase, Hyperliquid, dan 20 penyedia lainnya.',
  },
  {
    icon: NotebookPen,
    title: 'Paper Trading',
    desc: 'Uji strategi dengan saldo virtual — tanpa risiko.',
  },
  {
    icon: PenTool,
    title: 'Alat Menggambar',
    desc: 'Tren, Fibonacci, zona — presisi sampai piksel.',
  },
  {
    icon: Smartphone,
    title: 'PWA Layar Penuh',
    desc: 'Pasang di layar utama; ringan dan mandiri.',
  },
  {
    icon: Moon,
    title: 'Obsidian Hangat',
    desc: 'Tema matte champagne-amber, nyaman di mata.',
  },
] as const;

export const KapabilitasGate: React.FC<{ onEnter: () => void }> = ({ onEnter }) => (
  <div className="ig-gate ig-gate--page" data-ig-gate="kapabilitas">
    <div className="ig-gate-inner ig-gate-inner--left">
      <div className="ig-rise" style={dly(80)}>
        <span className="ig-kicker">Gerbang 03 · Kapabilitas</span>
      </div>
      <h2 className="ig-h2 ig-rise" style={dly(210)}>
        Yang menanti di <em className="ig-grad-text">balik gerbang.</em>
      </h2>
      <div className="ig-cards ig-rise" style={dly(370)}>
        {CAPABILITIES.map((c) => (
          <div className="ig-card" key={c.title} tabIndex={0} aria-label={c.title}>
            <span className="ig-card-icon">
              <c.icon className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
            <h3>{c.title}</h3>
            <p>{c.desc}</p>
          </div>
        ))}
      </div>
      <div className="ig-rise" style={dly(580)}>
        <button type="button" className="ig-cta-solid" onClick={onEnter}>
          Lanjutkan
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
    <GateRail active={3} />
  </div>
);

/* --- Gerbang 04 · Jelajah (workspace tampilan awal) -------------------------- */

export interface HubGateProps {
  /** Masuk terminal langsung ke chart aset aktif. */
  onEnterTerminal: () => void;
  /** Masuk terminal langsung ke Workspace Aset Global. */
  onBrowseAssets: () => void;
  /** Masuk terminal lalu buka pencarian aset global dengan query ini. */
  onSearchAsset: (query: string) => void;
}

export const HubGate: React.FC<HubGateProps> = ({
  onEnterTerminal,
  onBrowseAssets,
  onSearchAsset,
}) => {
  const [query, setQuery] = useState('');
  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    onSearchAsset(q);
  };
  return (
    <div className="ig-gate ig-gate--page" data-ig-gate="hub">
      <div className="ig-gate-inner ig-gate-inner--left">
        <div className="ig-rise" style={dly(80)}>
          <span className="ig-kicker">Gerbang 04 · Jelajah</span>
        </div>
        <h2 className="ig-h2 ig-rise" style={dly(200)}>
          Mulai dari <em className="ig-grad-text">mana?</em>
        </h2>
        <p className="ig-body ig-rise" style={dly(320)}>
          Pilih pintu masuk Anda — cari aset dulu, jelajahi katalog pasar global,
          atau langsung terjun ke terminal.
        </p>

        <form className="ig-search ig-rise" style={dly(450)} onSubmit={submitSearch}>
          <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari aset: BTC, XAUUSD, AAPL, EUR/USD…"
            aria-label="Cari aset sebelum masuk terminal"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="ig-search-go" disabled={!query.trim()}>
            Cari
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </form>

        <div className="ig-gate-grid ig-rise" style={dly(570)}>
          <button type="button" className="ig-cta-solid" onClick={onEnterTerminal} data-splash-enter>
            Masuk ke Terminal
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button type="button" className="ig-cta-ghost" onClick={onBrowseAssets}>
            <Layers className="w-4 h-4" aria-hidden="true" />
            Jelajah Aset Global
          </button>
        </div>

        <ul className="ig-rows ig-info ig-rise" style={dly(700)}>
          <li className="ig-row">
            <span className="ig-row-num"><KeyRound className="w-3.5 h-3.5" aria-hidden="true" /></span>
            <div>
              <h3>Akses terbuka</h3>
              <p>22 penyedia data publik tanpa kunci API — crypto, forex, saham, makro.</p>
            </div>
          </li>
          <li className="ig-row">
            <span className="ig-row-num"><Smartphone className="w-3.5 h-3.5" aria-hidden="true" /></span>
            <div>
              <h3>Siap di layar utama</h3>
              <p>Pasang sebagai app — layar penuh, langsung ke terminal tiap kali dibuka.</p>
            </div>
          </li>
          <li className="ig-row">
            <span className="ig-row-num"><HardDrive className="w-3.5 h-3.5" aria-hidden="true" /></span>
            <div>
              <h3>Milik perangkat Anda</h3>
              <p>Favorit, ruang kerja, dan preferensi tersimpan lokal — privat dan ringan.</p>
            </div>
          </li>
        </ul>
      </div>
      <GateRail active={4} />
    </div>
  );
};

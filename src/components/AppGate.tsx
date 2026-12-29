import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { warmupSymbolsBackground } from '../services/binanceApi';
import { SplashGlobe3D } from './SplashGlobe3D';
import { HubGate, KapabilitasGate, OvertureGate, PengantarGate } from './IntroGates';
import { setTerminalEntryIntent } from '../app/entryIntent';
import './introGates.css';

const BOOT_MIN_MS = 3_000;
const BOOT_MAX_MS = 5_000;

/**
 * Alur masuk aplikasi:
 *   overture → pengantar → kapabilitas → hub → boot → app
 *
 * Empat gerbang pembuka memperkenalkan projek di web; gerbang terakhir
 * (Jelajah) adalah workspace tampilan awal — cari aset, pilih tujuan.
 * App terpasang (PWA standalone / ?app=1) melewati semua gerbang dan
 * langsung boot ke terminal, sesuai peran app sebagai aplikasi harian.
 */
type GatePhase = 'overture' | 'pengantar' | 'kapabilitas' | 'hub' | 'boot' | 'app';

const GATE_ORDER: readonly GatePhase[] = ['overture', 'pengantar', 'kapabilitas', 'hub'];

const isGate = (p: GatePhase): p is Exclude<GatePhase, 'boot' | 'app'> =>
  GATE_ORDER.includes(p);

/** App terpasang? PWA standalone (Android/desktop) atau add-to-home-screen iOS. */
function isStandaloneApp(): boolean {
  try {
    const nav = navigator as Navigator & { standalone?: boolean };
    if (nav.standalone === true) return true;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches) {
      return true;
    }
    // Override eksplisit (ujian / tautan kiosk).
    return new URLSearchParams(window.location.search).get('app') === '1';
  } catch {
    return false;
  }
}

const BootScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [progress, setProgress] = useState(6);

  useEffect(() => {
    const started = Date.now();
    let done = false;
    warmupSymbolsBackground();
    const finish = () => {
      if (done) return;
      done = true;
      const elapsed = Date.now() - started;
      const wait = Math.max(0, BOOT_MIN_MS - elapsed);
      setTimeout(onDone, wait + 250);
    };
    // deadline keras 5 detik: preloading lambat tidak boleh membekukan akses
    const deadline = setTimeout(finish, BOOT_MAX_MS);
    const tick = setInterval(() => {
      const elapsed = Date.now() - started;
      setProgress(Math.min(97, 6 + (elapsed / (BOOT_MIN_MS + 600)) * 92));
    }, 120);
    // penyelesaian cepat bila preloading selesai sebelum deadline
    const quick = setTimeout(finish, Math.max(BOOT_MIN_MS, 800));
    return () => { clearTimeout(deadline); clearInterval(tick); clearTimeout(quick); };
  }, [onDone]);

  return (
    <div
      className="absolute inset-0 flex items-center justify-center"
      data-boot-screen
      style={{
        background:
          'radial-gradient(ellipse 60% 44% at 50% 8%, rgba(217,155,56,0.085), transparent 62%), radial-gradient(ellipse 50% 40% at 88% 92%, rgba(217,155,56,0.04), transparent 58%), #0B0B0D',
      }}
    >
      <div className="w-full max-w-sm px-6 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#D99B38]/12 border border-[#D99B38]/34 flex items-center justify-center">
          <BarChart3 className="w-6 h-6 text-[#EAB354]" />
        </div>
        <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden border border-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#C8882A] via-[#EAB354] to-[#F5C970] transition-[width] duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#78716C]">
          Gerbang terakhir · menyiapkan pasar
        </div>
      </div>
    </div>
  );
};

export const AppGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [phase, setPhase] = useState<GatePhase>(() => (isStandaloneApp() ? 'boot' : 'overture'));

  const advanceGate = useCallback(() => {
    setPhase((p) => {
      const i = GATE_ORDER.indexOf(p);
      if (i >= 0 && i < GATE_ORDER.length - 1) return GATE_ORDER[i + 1];
      if (p === 'hub') return 'boot';
      return p;
    });
  }, []);

  const skipToEntry = useCallback(() => setPhase('hub'), []);
  const enterTerminal = useCallback(() => {
    // Eksplisit ke chart: tombol "Masuk ke Terminal" berarti inti terminal,
    // bukan melanjutkan layar terakhir yang tersimpan di perangkat.
    setTerminalEntryIntent({ screen: 'chart' });
    setPhase('boot');
  }, []);
  const browseAssets = useCallback(() => {
    setTerminalEntryIntent({ screen: 'assets' });
    setPhase('boot');
  }, []);
  const searchFromHub = useCallback((query: string) => {
    setTerminalEntryIntent({ screen: 'chart', searchQuery: query });
    setPhase('boot');
  }, []);
  const handleBootDone = useCallback(() => setPhase('app'), []);

  // pemanasan katalog simbol selama gerbang dibuka (idempotent di service)
  useEffect(() => {
    warmupSymbolsBackground();
  }, []);

  // lanjut gerbang lewat keyboard; klik tombol sudah ditangani onClick masing-masing
  useEffect(() => {
    if (!isGate(phase)) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        advanceGate();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, advanceGate]);

  if (phase === 'app') {
    return <>{children}</>;
  }

  return (
    <div className="fixed inset-0 bg-[#09090B] overflow-hidden" data-app-gate={phase}>
      <SplashGlobe3D compact={phase !== 'overture'} />

      {isGate(phase) && (
        <div className="ig-root" data-ig-root={phase}>
          <div className="ig-scrim" aria-hidden="true" />
          <div className="ig-grain" aria-hidden="true" />
          {phase === 'overture' && <OvertureGate onContinue={advanceGate} onSkip={skipToEntry} />}
          {phase === 'pengantar' && <PengantarGate onContinue={advanceGate} onSkip={skipToEntry} />}
          {phase === 'kapabilitas' && <KapabilitasGate onEnter={advanceGate} />}
          {phase === 'hub' && (
            <HubGate
              onEnterTerminal={enterTerminal}
              onBrowseAssets={browseAssets}
              onSearchAsset={searchFromHub}
            />
          )}
          <div key={phase} className="ig-veil" aria-hidden="true" />
        </div>
      )}

      {phase === 'boot' && <BootScreen onDone={handleBootDone} />}
    </div>
  );
};

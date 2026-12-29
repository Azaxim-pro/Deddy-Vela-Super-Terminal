import React, { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { SplashGlobe3D } from './SplashGlobe3D';

export interface StandaloneGateProps {
  onEnterTerminal: () => void;
}

/**
 * StandaloneGate — tampilan awal khusus versi Web App terpasang (PWA standalone).
 *
 * Sengaja berbeda total dari versi browser/web: tanpa dasbor, tanpa navigasi,
 * tanpa katalog info — hanya identitas aplikasi dan satu tombol gerbang masuk
 * langsung ke terminal.
 */
export const StandaloneGate: React.FC<StandaloneGateProps> = ({ onEnterTerminal }) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onEnterTerminal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onEnterTerminal]);

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-[#09090B] text-[#F2F0EB]"
      data-app-gate="standalone"
      data-standalone-gate
    >
      <SplashGlobe3D compact={false} />

      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 68% 54% at 50% 44%, rgba(9,9,11,0.34), rgba(9,9,11,0.68) 76%, rgba(9,9,11,0.86) 100%)',
        }}
      />

      <main className="pointer-events-none relative z-10 flex h-full w-full flex-col items-center justify-center px-6 py-10 text-center">
        <div className="flex max-w-md flex-col items-center">
          <div
            className="mb-5 flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-[#EAB354]/30 bg-[#121215]/90"
            style={{ boxShadow: '0 12px 36px rgba(0, 0, 0, 0.55)' }}
          >
            <img src="/icon.svg" alt="Deddy ST" className="h-10 w-10 object-contain" />
          </div>

          <h1
            className="text-[clamp(44px,11vw,78px)] font-light leading-[0.98] tracking-[-0.02em] text-[#F2F0EB]"
            style={{
              fontFamily: "'Fraunces', var(--font-sans)",
              textShadow: '0 4px 36px rgba(9,9,11,0.75)',
            }}
          >
            Deddy <em className="font-normal italic text-[#F5C970]">Vela</em>
          </h1>

          <div className="mt-3 font-mono text-[11px] uppercase tracking-[0.38em] text-[#A8A29E] pl-[0.38em]">
            Super Terminal
          </div>

          <div
            className="my-5 h-px w-36 bg-gradient-to-r from-transparent via-[#EAB354]/75 to-transparent"
            aria-hidden="true"
          />

          <p className="max-w-[30ch] text-sm leading-relaxed text-[#D7D3CA]/85">
            Siap digunakan dalam mode aplikasi.
          </p>

          <button
            type="button"
            onClick={onEnterTerminal}
            data-splash-enter
            className="pointer-events-auto mt-8 inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl border border-[#F5C970]/50 bg-gradient-to-b from-[#F5C970] via-[#EAB354] to-[#D99B38] px-8 text-sm font-bold tracking-[0.01em] text-[#0B0B0D] transition hover:brightness-105 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C970]"
            style={{ boxShadow: '0 14px 38px rgba(0, 0, 0, 0.58)' }}
          >
            <span>Masuk ke Terminal</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </main>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Download, Info, X } from 'lucide-react';
import { PWAInstallModal } from './PWAInstallModal';
import { usePWAInstall } from '../hooks/usePWAInstall';

/**
 * PWAInstallGate — komponen mandiri untuk fitur "Install sebagai Web App".
 *
 * Dirancang agar TIDAK menutupi teks, chart, rail navigasi, price scale,
 * maupun atribusi Vela di berbagai ukuran layar (HP potret/lanskap, tablet,
 * desktop, foldable):
 *  - Auto-prompt muncul sebagai bar ramping non-blocking (tanpa backdrop
 *    gelap layar penuh) sehingga semua fitur & teks tetap terbaca dan bisa
 *    diklik normal.
 *  - Posisi menyesuaikan otomatis terhadap --pm-rail-width, --pm-header-h, dan
 *    safe-area-inset-* perangkat.
 *  - Panduan lengkap (PWAInstallModal) hanya dibuka saat pengguna menekan
 *    tombol "Panduan" / chip "Install" secara eksplisit, dengan scroll internal
 *    agar tidak terpotong di layar pendek.
 */
export const PWAInstallGate: React.FC = () => {
  const pwaInstall = usePWAInstall();
  const [isBannerOpen, setIsBannerOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [showChip, setShowChip] = useState(false);
  const [installing, setInstalling] = useState(false);
  const autoPromptedRef = useRef(false);

  // Chip ringkas tampil ketika perangkat bisa menginstall dan app belum terpasang.
  useEffect(() => {
    const installable =
      pwaInstall.canPrompt || pwaInstall.isIOS || pwaInstall.isAndroid;
    setShowChip(!pwaInstall.isInstalled && installable);
  }, [
    pwaInstall.canPrompt,
    pwaInstall.isInstalled,
    pwaInstall.isIOS,
    pwaInstall.isAndroid,
  ]);

  // Munculkan banner ramping non-blocking satu kali per sesi saat install tersedia.
  useEffect(() => {
    if (autoPromptedRef.current) return;
    if (
      !pwaInstall.canPrompt ||
      pwaInstall.isInstalled ||
      pwaInstall.isDismissedRecently
    ) {
      return;
    }
    autoPromptedRef.current = true;
    const timer = window.setTimeout(() => setIsBannerOpen(true), 2400);
    return () => window.clearTimeout(timer);
  }, [
    pwaInstall.canPrompt,
    pwaInstall.isInstalled,
    pwaInstall.isDismissedRecently,
  ]);

  const handleQuickInstall = async () => {
    if (installing) return;
    if (!pwaInstall.canPrompt) {
      setIsBannerOpen(false);
      setIsModalOpen(true);
      return;
    }
    setInstalling(true);
    try {
      const outcome = await pwaInstall.promptInstall();
      if (outcome === 'accepted') {
        setIsBannerOpen(false);
        setIsModalOpen(false);
      } else if (outcome === 'unavailable') {
        setIsBannerOpen(false);
        setIsModalOpen(true);
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleDismissBanner = () => {
    pwaInstall.dismissPrompt();
    setIsBannerOpen(false);
  };

  return (
    <>
      <style>{`
        @keyframes pm-pwa-slide-in {
          from { opacity: 0; transform: translateY(-10px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes pm-pwa-chip-in {
          from { opacity: 0; transform: translateY(8px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes pm-pwa-dot-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.4; transform: scale(0.76); }
        }
        /* Container non-blocking di area tengah aman (di luar side rail & header). */
        .pm-pwa-banner-wrap {
          position: fixed;
          top: calc(var(--pm-header-h, 54px) + env(safe-area-inset-top, 0px) + 8px);
          left: calc(var(--pm-rail-width, 58px) + env(safe-area-inset-left, 0px) + 8px);
          right: calc(env(safe-area-inset-right, 0px) + 8px);
          z-index: 95;
          display: flex;
          justify-content: center;
          pointer-events: none;
        }
        .pm-pwa-banner {
          pointer-events: auto;
          display: flex;
          align-items: center;
          gap: 8px;
          width: auto;
          max-width: min(460px, 100%);
          padding: 7px 10px;
          border-radius: 12px;
          border: 1px solid rgba(234, 179, 84, 0.34);
          background: rgba(18, 18, 21, 0.92);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          color: #F2F0EB;
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.46), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
          animation: pm-pwa-slide-in 0.28s cubic-bezier(0.21, 1.02, 0.73, 1) both;
        }
        .pm-pwa-banner-icon {
          width: 28px;
          height: 28px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 8px;
          border: 1px solid rgba(234, 179, 84, 0.3);
          background: #18181C;
        }
        .pm-pwa-banner-copy {
          min-width: 0;
          flex: 1 1 auto;
          line-height: 1.25;
        }
        .pm-pwa-banner-title {
          font-size: 12px;
          font-weight: 700;
          color: #F2F0EB;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pm-pwa-banner-sub {
          font-size: 10.5px;
          color: #B4AFA4;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pm-pwa-banner-actions {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          flex-shrink: 0;
        }
        .pm-pwa-btn-install {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          min-height: 30px;
          padding: 0 11px;
          border-radius: 8px;
          border: 1px solid rgba(234, 179, 84, 0.45);
          background: linear-gradient(180deg, #F5C970 0%, #EAB354 58%, #D99B38 100%);
          color: #0B0B0D;
          font-size: 11.5px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: filter 0.15s ease;
        }
        .pm-pwa-btn-install:hover { filter: brightness(1.06); }
        .pm-pwa-btn-install:disabled { opacity: 0.65; cursor: wait; }
        .pm-pwa-btn-ghost {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 28px;
          min-height: 28px;
          padding: 0 6px;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          background: rgba(255, 255, 255, 0.04);
          color: #C9C4BA;
          font-size: 11px;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .pm-pwa-btn-ghost:hover {
          background: rgba(255, 255, 255, 0.1);
          color: #F2F0EB;
        }
        /* Chip ringkas di tengah bawah (bebas dari side rail, price axis, dan atribusi kiri-bawah). */
        .pm-pwa-chip-wrap {
          position: fixed;
          bottom: calc(env(safe-area-inset-bottom, 0px) + 40px);
          left: calc(var(--pm-rail-width, 58px) + env(safe-area-inset-left, 0px) + 8px);
          right: calc(env(safe-area-inset-right, 0px) + 8px);
          z-index: 88;
          display: flex;
          justify-content: center;
          pointer-events: none;
        }
        .pm-pwa-chip {
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 30px;
          padding: 0 11px;
          border-radius: 999px;
          border: 1px solid rgba(234, 179, 84, 0.38);
          background: rgba(18, 18, 21, 0.86);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          color: #F5C970;
          font-family: inherit;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.01em;
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
          cursor: pointer;
          opacity: 0.9;
          animation: pm-pwa-chip-in 0.3s cubic-bezier(0.21, 1.02, 0.73, 1) both;
          transition: opacity 0.15s ease, transform 0.15s ease, border-color 0.15s ease;
        }
        .pm-pwa-chip:hover {
          opacity: 1;
          border-color: rgba(234, 179, 84, 0.65);
        }
        .pm-pwa-chip:active { transform: scale(0.97); }
        .pm-pwa-chip-dot {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: #22C58B;
          box-shadow: 0 0 6px rgba(34, 197, 139, 0.85);
          animation: pm-pwa-dot-pulse 1.9s ease-in-out infinite;
        }
        /* HP sempit potret */
        @media (max-width: 480px) {
          .pm-pwa-banner {
            width: 100%;
            max-width: 100%;
            padding: 6px 8px;
            gap: 6px;
          }
          .pm-pwa-banner-sub { display: none; }
          .pm-pwa-chip {
            height: 28px;
            padding: 0 9px;
            font-size: 11px;
          }
          .pm-pwa-chip-wrap {
            bottom: calc(env(safe-area-inset-bottom, 0px) + 34px);
          }
        }
        /* Lanskap pendek (HP miring) — super ramping & tetap di luar area teks */
        @media (max-height: 500px) {
          .pm-pwa-banner-wrap {
            top: calc(var(--pm-header-h, 40px) + env(safe-area-inset-top, 0px) + 4px);
          }
          .pm-pwa-banner {
            padding: 4px 8px;
          }
          .pm-pwa-banner-sub { display: none; }
          .pm-pwa-chip-wrap {
            bottom: calc(env(safe-area-inset-bottom, 0px) + 28px);
          }
          .pm-pwa-chip {
            height: 26px;
            padding: 0 9px;
            font-size: 10.5px;
          }
        }
      `}</style>

      {/* Banner ramping non-blocking saat auto-prompt */}
      {showChip && isBannerOpen && !isModalOpen && (
        <div
          className="pm-pwa-banner-wrap"
          role="region"
          aria-label="Instalasi aplikasi Deddy Super Terminal"
          data-pwa-install-banner
        >
          <div className="pm-pwa-banner">
            <div className="pm-pwa-banner-icon" aria-hidden="true">
              <img src="/icon.svg" alt="" width={18} height={18} />
            </div>
            <div className="pm-pwa-banner-copy">
              <div className="pm-pwa-banner-title">Install Deddy ST</div>
              <div className="pm-pwa-banner-sub">Fullscreen rapi di semua layar</div>
            </div>
            <div className="pm-pwa-banner-actions">
              <button
                type="button"
                className="pm-pwa-btn-install"
                disabled={installing}
                onClick={() => void handleQuickInstall()}
              >
                <Download size={13} aria-hidden="true" />
                <span>{installing ? 'Memasang…' : 'Install'}</span>
              </button>
              <button
                type="button"
                className="pm-pwa-btn-ghost"
                onClick={() => {
                  setIsBannerOpen(false);
                  setIsModalOpen(true);
                }}
                aria-label="Panduan instalasi"
                title="Lihat panduan & mode layar penuh"
              >
                <Info size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="pm-pwa-btn-ghost"
                onClick={handleDismissBanner}
                aria-label="Tutup banner instalasi"
                title="Nanti saja"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chip kecil non-intrusive saat banner ditutup */}
      {showChip && !isBannerOpen && !isModalOpen && (
        <div className="pm-pwa-chip-wrap">
          <button
            type="button"
            className="pm-pwa-chip"
            onClick={() => setIsModalOpen(true)}
            title="Install Deddy ST ke perangkat (tidak menutupi chart)"
            aria-label="Install aplikasi ke perangkat"
            data-pwa-install-fab
          >
            <Download size={13} aria-hidden="true" />
            <span>Install</span>
            <span className="pm-pwa-chip-dot" aria-hidden="true" />
          </button>
        </div>
      )}

      {isModalOpen && (
        <PWAInstallModal
          isOpen={isModalOpen}
          canPrompt={pwaInstall.canPrompt}
          isInstalled={pwaInstall.isInstalled}
          isIOS={pwaInstall.isIOS}
          isAndroid={pwaInstall.isAndroid}
          canFullscreen={pwaInstall.canFullscreen}
          isFullscreen={pwaInstall.isFullscreen}
          onClose={() => setIsModalOpen(false)}
          onDismiss={() => {
            pwaInstall.dismissPrompt();
            setIsModalOpen(false);
          }}
          onInstall={pwaInstall.promptInstall}
          onToggleFullscreen={pwaInstall.toggleFullscreen}
        />
      )}
    </>
  );
};

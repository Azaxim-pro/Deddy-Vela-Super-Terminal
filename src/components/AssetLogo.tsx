import React, { useEffect, useState } from 'react';

interface AssetLogoProps {
  /** URL logo asli yang disediakan oleh API (bila ada). */
  logoUrl?: string | null;
  /** Label simbol untuk fallback monogram (mis. "BTC", "XAUUSD", "AAPL"). */
  symbol: string;
  /** Warna aksen border fallback (biasanya badge penyedia API). */
  accentColor?: string;
  /** Kelas ukuran Tailwind, default "w-8 h-8". */
  sizeClassName?: string;
  /** Ukuran font monogram fallback. */
  textClassName?: string;
  className?: string;
}

function isSafeHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw) return false;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed);
}

/**
 * Menampilkan logo resmi aset dari URL yang disediakan penyedia API.
 * Bila API tidak menyediakan logo atau gambar gagal dimuat, jatuh kembali
 * dengan rapi ke monogram huruf awal tanpa ikon broken image.
 */
export const AssetLogo: React.FC<AssetLogoProps> = ({
  logoUrl,
  symbol,
  accentColor = '#EAB354',
  sizeClassName = 'w-8 h-8',
  textClassName = 'text-xs',
  className = '',
}) => {
  const safeUrl = isSafeHttpUrl(logoUrl) ? logoUrl.trim() : null;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [safeUrl]);

  const cleanSym = symbol.trim().replace(/^[^A-Za-z0-9]+/, '');
  const monogram = (cleanSym.slice(0, 1) || '?').toUpperCase();

  if (safeUrl && !failed) {
    return (
      <span
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[#121215] ${sizeClassName} ${className}`}
        style={{ borderColor: `${accentColor}66` }}
      >
        <img
          src={safeUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      </span>
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border bg-[#18181C] font-bold text-[#F2F0EB] select-none ${sizeClassName} ${textClassName} ${className}`}
      style={{ borderColor: `${accentColor}88` }}
      aria-hidden="true"
    >
      {monogram}
    </span>
  );
};

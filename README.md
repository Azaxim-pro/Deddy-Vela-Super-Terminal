# Deddy Super Terminal

Terminal pasar profesional (crypto, DEX, forex, emas/komoditas, saham, indeks, dan makro) dengan **engine chart tunggal Vela™**, **70+ indikator bawaan Vela + 68 indikator kustom Deddy**, **alat menggambar TradingView-class**, **paper trading multi-penyedia**, **katalog & pencarian global 100% lengkap dari 22 API publik tanpa API key**, dan dukungan **PWA installable fullscreen**.

> Engine chart: **Vela™** (`@luxalgo/vela` oleh LuxAlgo, lisensi Apache-2.0). Atribusi Vela ditampilkan di pojok kiri-bawah chart sesuai ketentuan lisensi (lihat `NOTICE`).

## Fitur Utama

### 1. Engine Chart Tunggal: Vela™ (`@luxalgo/vela`)
Seluruh fitur chart klasik telah dipindahkan penuh ke **Vela™** dan engine klasik (`TerminalChart` / `src/chart/`) telah dihapus:
- **Workspace lengkap**: topbar (simbol, timeframe, style, indikator, undo/redo, alert, data window, object tree, screenshot, fullscreen), status line OHLC, watermark simbol, bottom bar (rentang `1D–ALL`, jam, timezone).
- **Auto-fit otomatis**: tampilan awal chart otomatis menyesuaikan margin kiri, kanan, atas, dan bawah secara rapi dan tegak pada setiap pergantian aset, timeframe, maupun ukuran layar (`ResizeObserver` + `resetView`).
- **Alat menggambar lengkap**: trendline, ray, extended/hline/vline, box, ellipse, triangle, polyline, freehand, channel, Fibonacci family, Gann, pitchfork, harmonic patterns, Head & Shoulders, Elliott, price action, anotasi, measure, serta posisi long/short.
- **Overlay paper trading**: order aktif (Entry/TP/SL/LIQ) tampil langsung sebagai garis harga pada chart Vela (`deddy.orders`).
- **Persistensi otomatis**: layout, indikator, gambar, style, dan timezone tersimpan lokal di perangkat.

### 2. Indikator (70+ Native Vela + 68 Kustom Deddy)
Seluruh 68 indikator kustom di `src/vela/classicIndicators.ts` terintegrasi langsung ke Vela:
- **Support and Resistance (10 Zona)**: menampilkan 10 zona horizontal Support and Resistance yang dibagi rata dari 500 candle terakhir dengan ukuran jarak (*gap*) antar zona yang seragam.
- **TRM Array (500 Candle HD Liquid Glass)**: overlay visual sepanjang 500 candle history dengan warna terang mengkilap multi-lapisan (body, rim, glow, highlight specular, dan garis kontur puncak) **tanpa sinyal BUY/SELL**.
- **Indikator lainnya**: Dual Squeeze Momentum, VWAP + Bands, Volume Profile, BB4 SMMA, Stochastic, Horizontal Lines, serta seluruh indikator quant/momentum/volatilitas lainnya.

### 3. 22 API Publik Tanpa API Key (Katalog Lengkap + Logo Aset)
Semua penyedia yang terhubung di bawah ini aktif dan bebas API key; sumber non-REST/tidak dapat diakses (`dukascopy`, `eurostat`, `ustreasury`, `sec`, `cftc`) telah dikeluarkan:
- **Bursa Crypto (12)**: Binance (Spot & Futures), Gate.io, OKX, Bybit V5, KuCoin, Kraken, Coinbase Exchange, Bitfinex, Bitget, MEXC, Poloniex, Crypto.com Exchange.
- **Multi-Aset (2)**: biquote (FX / XAUUSD / CFD), Yahoo Finance (Saham / IDX / FX).
- **DEX & Agregator Crypto (4)**: GeckoTerminal (DEX Pools multi-network), DexPaprika, CoinPaprika, CoinGecko.
- **FX Referensi & Makro (4)**: Frankfurter (v2 currencies & rates), Bank of Canada Valet, World Bank Indicators, fawazahmed0 Currency CDN.

Kemampuan katalog & pencarian:
- **Cakupan katalog penuh**: batas pemotongan buatan pada daftar katalog dan pencarian telah dihapus (Bybit mendukung pagination kursor), sehingga seluruh aset yang disediakan masing-masing API bisa ditelusuri dan dicari lewat pemuatan bertahap (*"Tampilkan lebih banyak"*).
- **Pencarian global ter-deduplikasi**: menggabungkan aset lintas 22 API berdasarkan relevansi lalu volume 24h USD tertinggi, dengan pilihan venue alternatif per aset serta filter per penyedia/kategori.
- **Logo aset asli dari API**: komponen `AssetLogo` menampilkan gambar logo resmi yang disediakan API (seperti CoinGecko, CoinPaprika, GeckoTerminal, dan aset hasil deduplikasi lintas sumber) serta fallback monogram rapi jika URL logo tidak tersedia atau gagal dimuat.
- **Paper trading multi-penyedia**: simulasi trading dengan margin/leverage, TP/SL otomatis, likuidasi, dan riwayat dapat dijalankan di seluruh penyedia API aktif.

### 4. Dua Pengalaman Masuk: Web Portal vs Web App Terpasang (PWA)
- **Versi Browser Web** (`WebPortal.tsx`): menampilkan informasi projek lengkap dengan dasbor navigasi dan gerbang ke halaman **Engine Chart Vela™**, **Direktori 22 Penyedia API Publik**, **Indikator & Paper Trading**, serta **Panduan PWA & Deploy**, lengkap dengan pencarian aset cepat dan tombol **Masuk ke Terminal**.
- **Versi Web App Terpasang / PWA** (`StandaloneGate.tsx`): tanpa dasbor dan tanpa halaman info — hanya layar pembuka ringkas dengan satu tombol gerbang **Masuk ke Terminal** untuk akses harian cepat (deteksi otomatis mode `standalone` / `minimal-ui` / `fullscreen` / iOS `navigator.standalone`, atau override `?app=1` / `?web=1`).
- Banner instalasi tampil **ramping dan tidak menutupi teks maupun kontrol chart** di mobile, tablet, maupun desktop (memperhitungkan `--pm-header-h`, `--pm-rail-width`, dan `safe-area-inset`).
- Dialog panduan detail (`PWAInstallModal`, termasuk langkah manual iOS Safari) hanya terbuka saat pengguna menekan tombol **Info** atau **Install** dan mendukung scroll di layar pendek/landscape.
- Mendukung mode fullscreen (`display: fullscreen` + `display_override: ['fullscreen', 'standalone']`).
- Ikon **Deddy ST** (`pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`) digenerate otomatis saat `prebuild` dari `public/icon.svg` lewat `scripts/generate-pwa-icons.mjs`.

## Struktur Proyek

```text
.
├── index.html                        # Shell HTML + premount splash
├── src/
│   ├── main.tsx                      # Entry React + registerSW + PWAInstallGate
│   ├── App.tsx                       # Shell terminal (Vela™ workspace)
│   ├── app/
│   │   ├── entryIntent.ts            # Intent masuk terminal (screen, search, provider)
│   │   ├── useTerminalShellState.ts  # State shell, navigasi & pemulihan sesi
│   │   └── ...
│   ├── components/
│   │   ├── AppGate.tsx               # Router gerbang Web Portal vs PWA Standalone
│   │   ├── WebPortal.tsx             # Portal info projek & dasbor (versi browser web)
│   │   ├── StandaloneGate.tsx        # Gerbang minimal (versi Web App terpasang)
│   │   ├── VelaChartPanel.tsx        # Integrasi Vela™ + auto-fit view
│   │   ├── AssetHomeScreen.tsx       # Beranda aset global 22 API + pagination
│   │   ├── AssetSearchModal.tsx      # Pencarian global 22 API & katalog per API
│   │   ├── AssetLogo.tsx             # Logo aset dari API + fallback monogram
│   │   ├── IndicatorLibraryModal.tsx # Pustaka indikator kustom Deddy
│   │   ├── PaperTradingModal.tsx     # Trading simulasi multi-penyedia
│   │   ├── PWAInstallGate.tsx        # Banner/chip install non-blocking responsif
│   │   ├── PWAInstallModal.tsx       # Panduan install (scrollable, aman di mobile)
│   │   └── ...
│   ├── vela/
│   │   ├── classicIndicators.ts      # 68 indikator kustom Deddy untuk Vela™
│   │   ├── deddyOverlays.ts          # Overlay garis order paper-trading
│   │   ├── finProvider.ts            # DataProvider "DEDDY" (21 API non-Binance)
│   │   ├── marketMap.ts              # Pemetaan simbol/timeframe terminal ↔ Vela
│   │   └── theme.ts                  # Tema Vela selaras Deddy ST
│   ├── indicators/                   # Logika perhitungan Support and Resistance, TRM Array, VWAP, dll.
│   ├── services/                     # Binance API, financialSources, globalMarketIndex, paper trading
│   └── validation/                   # Validasi simbol, query, indikator, dan trading
├── server.ts                         # Express: static dist + proxy Binance/finansial
├── server/
│   ├── binance-proxy-core.mjs        # Proxy & streaming data Binance
│   └── financial-proxy-core.mjs      # Allowlist & cache TTL 21 API publik
├── api/                              # Serverless proxy (kompatibel Vercel)
├── vercel.json                       # Konfigurasi deploy Vercel: Vite + api/**, region sin1, fallback SPA
├── Dockerfile                        # Multi-stage Docker build (dist + server.ts + src/validation)
├── .vercelignore                     # File yang diabaikan saat unggah deploy ke Vercel
├── public/icon.svg                   # Sumber desain ikon Deddy ST
├── scripts/generate-pwa-icons.mjs    # Generator ikon PWA otomatis
├── scripts/verify-api-sync.mjs       # Verifikasi & stress test 22 penyedia API
├── scripts/verify-market-gates.ts    # Verifikasi gerbang aset & penyedia ke chart
├── docs/                             # Dokumen referensi internal (tidak ikut di-deploy)
├── vite.config.ts                    # Vite + vite-plugin-pwa (manifest, workbox)
├── NOTICE                            # Atribusi Vela™ dan penyedia data
├── package.json                      # Termasuk esbuild ^0.27.0 (kompatibel npm & bun)
└── package-lock.json                 # Lockfile npm — build reproducible (`npm ci`)
```

## Menjalankan Lokal

```bash
npm install          # memakai package-lock.json bila tersedia (atau: bun install)
npm run dev          # dev server (http://localhost:3000)
```

> **Catatan `esbuild`**: `package.json` menggunakan `"esbuild": "^0.27.0"` agar instalasi melalui `npm install` maupun `bun install` berjalan konsisten tanpa konflik versi.

## Build & Deploy Produksi

Untuk hosting mandiri (VPS/Docker) aplikasi memakai server Express bawaan untuk melayani frontend statis dari `dist/`, proxy data pasar publik, dan streaming Binance. Di Vercel, proxy berjalan sebagai Serverless Functions dari `api/` tanpa server Express (lihat **Deploy ke Vercel** di bawah).

```bash
npm install          # memakai package-lock.json bila tersedia (atau: bun install)
npm run build        # menghasilkan dist/ + ikon PWA + manifest + sw.js
NODE_ENV=production PORT=3000 npm run start
```

Atau dengan `bun`:

```bash
bun install
bun run build
NODE_ENV=production PORT=3000 bun run start
```

Variabel lingkungan (lihat `.env.example`):
- `DISABLE_HMR` — nonaktifkan HMR pada lingkungan tertentu
- `TRUST_PROXY_HOPS` — jumlah hop reverse proxy (mis. di belakang Vercel/Nginx)

### Deploy ke Vercel (Serverless)

Proxy data pasar berjalan sebagai Vercel Functions dari `api/` — `api/market/[...path].js` (Binance Spot & Futures) dan `api/financial/[...path].js` (21 API publik lainnya) — keduanya memakai inti proxy yang sama dengan server Express (`server/*.mjs`). Frontend statis disajikan dari `dist/`. Seluruh aturan deploy ada di `vercel.json`:

- `framework: vite`, `buildCommand: npm run build` (`prebuild` men-generate ikon PWA lalu `vite build`), `outputDirectory: dist`. Instalasi memakai default Vercel (`npm install`), yang mengikuti `package-lock.json` bila file itu ada.
- `regions: ["sin1"]` — region function Singapura: terdekat dari pengguna Indonesia/bursa Asia dan menghindari geo-block bursa crypto untuk IP Amerika (default `iad1`).
- Fallback SPA hanya untuk path tanpa ekstensi file dan di luar `/api/` (fungsi `api/**` tetap dilayani lebih dulu); aset ber-hash di `assets/` di-cache immutable, sedangkan `sw.js`, `workbox-*.js`, `manifest.webmanifest`, dan `index.html` selalu di-revalidate agar update PWA langsung terpakai.

Cara termudah: hubungkan repositori GitHub ini di Dashboard Vercel (framework **Vite** terdeteksi otomatis, branch produksi `main`); setiap push otomatis di-build dan deploy. Atau dari folder proyek:

```bash
npm install && npm run build   # verifikasi build lokal (opsional)
npx vercel --prod         # deploy CLI dari folder proyek
```

Catatan:
- Tidak ada variabel lingkungan wajib — seluruh API publik tanpa key.
- Streaming SSE (`/api/stream`, `/api/market-tickers-stream`) hanya ada di server Express (Docker/VPS); di Vercel aplikasi otomatis memakai WebSocket langsung ke Binance.
- Vercel Authentication (Deployment Protection) default aktif untuk URL `*.vercel.app`; agar situs dapat diakses publik, nonaktifkan di **Project Settings → Deployment Protection** atau gunakan domain kustom.
- Setelah deploy, jalankan `node scripts/verify-api-sync.mjs --base https://<proyek>.vercel.app` untuk memverifikasi seluruh rute proxy.
- Folder `docs/` (dokumen referensi internal) sengaja tidak ikut di-deploy (lihat `.vercelignore`).

### Deploy Docker

```bash
docker build -t deddy-super-terminal .
docker run -p 3000:3000 -e NODE_ENV=production deddy-super-terminal
```

### Deploy ke VPS

```bash
git clone https://github.com/Azaxim-pro/Deddy-Vela-Super-Terminal.git
cd Deddy-Vela-Super-Terminal
npm install && npm run build
NODE_ENV=production PORT=3000 pm2 start "npm run start" --name deddy-terminal
```

## Verifikasi & Stress Test Penyedia API

Script `scripts/verify-api-sync.mjs` menguji **seluruh 22 penyedia aktif** (Binance Spot + Futures + 21 penyedia finansial) melalui lapisan proxy produksi dengan parameter identik dengan yang dipakai aplikasi (`src/services/apiSyncTester.ts`):

```bash
node scripts/verify-api-sync.mjs                                     # default: production, 3 round x 4 concurrent
node scripts/verify-api-sync.mjs --base http://localhost:3000        # uji server lokal
node scripts/verify-api-sync.mjs --mode stress                       # 6 round x 8 concurrent (stress test)
node scripts/verify-api-sync.mjs --only okx,binance --mode quick     # subset cepat
node scripts/verify-api-sync.mjs --out laporan/api-sync              # simpan laporan .json + .md
```

- Exit code `0` = **zero error** (semua rute lulus setelah retry), `1` = ada kegagalan.
- Setiap rute diperiksa: HTTP 200 + JSON valid + sanity (harga > 0 / candle tersedia).
- Catatan: beberapa upstream membatasi akses dari IP datacenter (403/418/402 dari mesin CI lokal); jalankan `--base` production untuk hasil akhir yang authoritative.

## Lisensi & Atribusi

Kode proyek ini milik pemiliknya. Engine chart **Vela™** (`@luxalgo/vela`) dilisensikan Apache-2.0 oleh LuxAlgo — watermark atribusi Vela tetap dipertahankan pada chart dan kredit lengkap tercantum di `NOTICE`.

# REPLOG — Personal Workout Journal

REPLOG adalah aplikasi web jurnal olahraga pribadi berbasis **Progressive Web App (PWA)** yang dirancang untuk mencatat set, repetisi, beban, durasi, dan progres latihan secara manual tanpa memerlukan akun atau server backend.

## Fitur Utama

- **Penomoran Hari Konsisten:** Setiap sesi latihan otomatis diberi label **Hari 1**, **Hari 2**, dan seterusnya sesuai urutan jurnal dibuat.
- **Dua Metode Pencatatan Set:**
  - **Simple Mode:** Mencatat jumlah set dengan repetisi dan beban seragam.
  - **Detailed Mode:** Mencatat repetisi dan beban secara spesifik untuk setiap set (Set 1, Set 2, dst.).
- **Multi-Olahraga per Sesi:** Mencatat lebih dari satu jenis gerakan dalam satu hari latihan beserta durasi (menit) dan jarak (km).
- **Dashboard & Statistik Interaktif:** Ringkasan total hari aktif, volume set/repetisi, grafik mingguan/bulanan/per hari (Chart.js), dan rincian akumulasi per jenis gerakan.
- **Kalender Latihan:** Tampilan kalender bulanan dengan penanda tanggal aktif serta ringkasan sesi harian.
- **Manajemen Data & Backup JSON:** Penyimpanan otomatis di `LocalStorage` browser dengan fitur Export dan Import (Merge/Restore) berformat `.json`.
- **Offline-Ready PWA:** Dapat dipasang ke _Home Screen_ perangkat mobile maupun desktop dan tetap berjalan tanpa koneksi internet melalui Service Worker.

### Ringkasan Testing PWA di HP

1. **Verifikasi Offline:** Setelah membuka tautan tersebut sekali di browser HP, aktifkan **Mode Pesawat (Airplane Mode)** lalu muat ulang halaman—REPLOG akan tetap terbuka normal dan seluruh catatan tersimpan aman di memori HP.
2. **Cadangan Rutin:** Karena data disimpan di `LocalStorage` browser, gunakan menu **Data & Backup → Download Backup (.json)** secara berkala sebelum membersihkan data atau _cache_ browser HP.

## Struktur Proyek

```text
replog/
├── index.html          # Struktur 6 halaman SPA, meta PWA, & tautan manifest
├── style.css           # Dark Glassmorphism, animasi halus, & safe-area mobile
├── script.js           # Logika CRUD, LocalStorage, Chart.js, & instalasi PWA
├── manifest.json       # Konfigurasi Web App Manifest
├── sw.js               # Service Worker untuk caching aset & mode offline
├── README.md           # Dokumentasi proyek
└── icon/
    └── icon.svg        # Ikon aplikasi vektor
```

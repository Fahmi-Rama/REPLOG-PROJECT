# antislop.md

> **Anti Slop: Aturan Inti untuk AI Coding Agent (Edisi CSS Murni — Proyek Reploq)**
> Dokumen ini adalah aturan inti (*core*) dari sistem `antislop`. Baca dan jalankan bersama `skills/antislop-layoutmobile/SKILL.md` saat membangun atau mengubah antarmuka Reploq.

## Cara Menggunakan Dokumen Ini

1. **Prinsip Utama:** Jangan menghasilkan kode antarmuka yang asal jadi, kaku, atau sekadar menebak ukuran. Setiap keputusan CSS harus memiliki alasan yang jelas (*purpose test*).
2. **Aturan Bernomor (`R-XX`):** File skill akan merujuk pada nomor aturan di bawah ini tanpa mengulanginya.
3. **Verifikasi Wajib:** Sebuah tugas UI/layout tidak dianggap selesai sebelum lolos **Delivery Gate** di akhir dokumen ini beserta checklist dari skill yang sedang aktif.
4. **Prinsip Minimal-Risk Edit:** Saat memperbaiki bug atau menambah animasi, **jangan merusak komponen, warna, atau layout lain** yang sudah berjalan normal.

---

## Aturan Inti (Core Rules)

### R-01: Tanpa CSS Asal-Asalan (*Purpose Test*)
* Setiap deklarasi CSS (`width`, `height`, `padding`, `position`, `overflow`) harus memiliki alasan fungsional.
* Hindari "tambal sulam" CSS (seperti menambahkan `!important` atau margin negatif untuk menutupi bug layout). Perbaiki akar masalahnya di struktur layout (`display: grid` atau `display: flex`).

### R-03: Layout Mobile Bukan Desktop yang Diperkecil
* Desain responsif adalah kewajiban sejak awal, bukan tambahan di akhir.
* Layout harus benar-benar **reflow** (menumpuk ulang, menyesuaikan skala, dan mengubah urutan bila perlu) dari layar ponsel, tablet/laptop kecil, hingga desktop lebar.
* Gunakan CSS murni yang adaptif:
  * Gunakan `min-width` / `max-width` media query berdasarkan titik patah konten (*content-driven breakpoint*), bukan sekadar daftar ukuran merek ponsel.
  * Gunakan unit relatif (`rem`, `em`, `%`, `fr`, `minmax()`) alih-alih `px` kaku untuk lebar container dan grid.
  * Pastikan tidak ada *horizontal scroll leak* dan area sentuh (*tap target*) minimal `44px x 44px` dengan jarak antar tombol.
* *Detail mendalam untuk aturan ini ada di `skills/antislop-layoutmobile/SKILL.md`.*

### R-05: Ritme Spasi & Skala Desain (CSS Custom Properties)
* Gunakan variabel CSS (`:root`) untuk mengatur skala spasi (`--space-*`), ukuran font, durasi animasi (`--ease-*`, `--duration-*`), dan batas container agar ritme visual konsisten.
* Jangan biarkan ukuran padding/gap desktop terbawa mentah-mentah ke layar kecil. Buat skala khusus untuk mobile:

```css
:root {
  --space-sm: 0.75rem;
  --space-md: 1.25rem;
  --space-lg: 2rem;
  --section-py: 3rem;
  --ease-smooth: cubic-bezier(0.22, 1, 0.36, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --duration-fast: 160ms;
  --duration-base: 280ms;
}

@media (min-width: 60rem) {
  :root {
    --section-py: 5.5rem;
  }
}
```

### R-06: Tipografi yang Dapat Dibaca di Semua Layar
* Teks harus nyaman dibaca tanpa perlu *zoom* di ponsel dan tidak terlalu melebar di desktop.
* Gunakan tipografi fluida dengan `clamp()` alih-alih ukuran `px` tetap:

```css
body {
  font-size: clamp(0.95rem, 0.9rem + 0.25vw, 1.0625rem);
  line-height: 1.6;
}

h1 {
  font-size: clamp(1.75rem, 1.2rem + 2.5vw, 3rem);
  line-height: 1.15;
}
```

* Batasi panjang baris paragraf agar tetap nyaman dibaca (sekitar `max-width: 65ch`).

### R-08: Animasi Hidup, Ringan & Terukur (CSS Murni — Reploq)
Animasi di Reploq bertujuan membuat pengalaman terasa hidup, luwes, dan tidak kaku di laptop maupun mobile—bukan lambat, norak, atau mengganggu layout.

1. **Properti Ringan (Tanpa *Layout Shift*):**
   * Hanya animasikan `transform`, `opacity`, `background-color`, `border-color`, dan `box-shadow` (hindari `width`, `height`, `top`, `left`, atau `margin`).
   * Selalu bungkus efek gerak dengan `@media (prefers-reduced-motion: reduce)`.

2. **Animasi Scroll (*Scroll Reveal*):**
   * Gunakan `scroll-behavior: smooth;` pada `html` untuk perpindahan anchor yang mulus.
   * Elemen yang muncul saat di-scroll cukup bergeser halus (`translateY(16px)` ke `0`) sambil memudar masuk (`opacity: 0` ke `1`).

```css
html {
  scroll-behavior: smooth;
}

.reveal {
  opacity: 0;
  transform: translateY(16px);
  transition: opacity var(--duration-base) var(--ease-smooth),
              transform var(--duration-base) var(--ease-smooth);
}

.reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}
```

3. **Animasi Pindah Menu (Laptop/Desktop & Mobile):**
   * **Di Laptop/Desktop:** Berikan indikator aktif/hover yang bergeser halus pada item menu (`transform: scaleX()`).
   * **Di Mobile (Wajib ada animasi saat klik menu):**
     * Saat tombol menu mobile (*hamburger*/toggle) diklik, berikan respons tekan (`:active` `scale(0.94)`).
     * Panel/drawer menu mobile harus meluncur/memudar masuk dengan mulus (tidak langsung muncul/hilang kasar).

```css
.nav-link {
  position: relative;
  transition: color var(--duration-fast) var(--ease-smooth);
}

.nav-link::after {
  content: "";
  position: absolute;
  left: 0;
  bottom: -4px;
  width: 100%;
  height: 2px;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left;
  transition: transform var(--duration-fast) var(--ease-smooth);
}

.nav-link:hover::after,
.nav-link.is-active::after {
  transform: scaleX(1);
}

.menu-toggle:active {
  transform: scale(0.94);
}

.mobile-menu {
  opacity: 0;
  transform: translateY(-10px);
  pointer-events: none;
  transition: opacity var(--duration-base) var(--ease-smooth),
              transform var(--duration-base) var(--ease-smooth);
}

.mobile-menu.is-open {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
}
```

4. **Animasi Klik Rest Timer (`30d`, `60d`, `90d`, `2m`, `-15d`, `+15d`, `Mulai`, *reset*):**
   * Semua tombol timer wajib memiliki transisi respons tekan yang halus (`:active` `scale(0.95)`) dan hover ringan di desktop agar terasa interaktif dan taktil.
   * Saat status timer aktif/berjalan atau preset dipilih, beri transisi lembut pada lingkaran/angka dan perubahan warna latar/border tanpa menggeser tata letak tombol di sekitarnya.

```css
.timer-btn,
.timer-preset,
.timer-toggle {
  transition: transform var(--duration-fast) var(--ease-spring),
              background-color var(--duration-fast) var(--ease-smooth),
              border-color var(--duration-fast) var(--ease-smooth),
              box-shadow var(--duration-fast) var(--ease-smooth);
}

.timer-btn:hover,
.timer-preset:hover {
  transform: translateY(-1px);
}

.timer-btn:active,
.timer-preset:active,
.timer-toggle:active {
  transform: scale(0.94);
}
```

5. **Animasi Hover & Transisi Pilihan *Sesi Latihan* / *Rest Day (Istirahat)*:**
   * Kedua kartu/tab pilihan jenis aktivitas harus memiliki transisi `background-color`, `border-color`, `box-shadow`, dan `transform` yang halus saat di-hover (desktop) maupun ditekan (mobile).
   * **Di Mobile:** Jangan kaku—pastikan kedua tombol tetap luwes (menumpuk atau menyesuaikan proporsi lebar dengan rapi) dan memiliki `:active` *feedback* agar tetap terasa hidup meski tanpa kursor hover.

```css
.activity-option {
  transition: transform var(--duration-fast) var(--ease-smooth),
              background-color var(--duration-base) var(--ease-smooth),
              border-color var(--duration-base) var(--ease-smooth),
              box-shadow var(--duration-base) var(--ease-smooth);
}

@media (hover: hover) {
  .activity-option:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
  }
}

.activity-option:active {
  transform: scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
  .reveal,
  .nav-link,
  .nav-link::after,
  .mobile-menu,
  .timer-btn,
  .timer-preset,
  .timer-toggle,
  .activity-option {
    transition: none;
    animation: none;
  }
}
```

### R-12: Perbaikan Wajib Kalender Latihan (Bug Tanggal *Rest* Putih)
* **Masalah yang Harus Diperbaiki:** Saat pengguna mengklik sel tanggal berstatus **Rest** (contoh: tanggal `11` pada *Kalender Latihan*), angka tanggal ikut berubah menjadi **putih** sehingga hampir tidak terlihat di atas latar krem/kuning muda.
* **Aturan Perbaikan:**
  1. Saat sel tanggal **Rest** dalam keadaan **terpilih/aktif/diklik**, pastikan warna angka tanggal (`color`) tetap menggunakan **warna gelap yang kontras tinggi** (misalnya cokelat tua/amber gelap senada dengan teks `Rest` atau teks tanggal default)—**bukan putih**.
  2. Status terpilih pada sel *Rest* cukup ditandai dengan **border tegas / ring / sedikit perubahan tint latar** agar tetap jelas terlihat sedang aktif tanpa menghilangkan keterbacaan tanggal.
  3. **DILARANG MERUSAK BAGIAN LAIN:** Jangan mengubah warna/gaya sel latihan normal (`H1`, `H4`), penanda `Hari Ini`, panel detail tanggal terpilih di sebelah kanan, tombol `Edit`/`Hapus`, maupun tampilan/fungsi `Rest Timer`.

### R-35: Verifikasi Menyeluruh di Seluruh Rentang Lebar
* Jangan hanya memeriksa kode di pikiran atau di satu ukuran layar desktop.
* Pastikan layout sudah diuji pada seluruh rentang lebar layar:
  1. **Mobile sempit** (`320px–420px`)
  2. **Rentang menengah / tablet / laptop kecil** (`600px–1024px`)
  3. **Desktop lebar** (`1200px` ke atas).
* Pastikan kasus tepi (*edge cases*) seperti teks panjang tanpa spasi, animasi saat klik menu/timer, dan tombol di dalam `flex` tidak merusak layout (`min-width: 0`, `overflow-wrap: anywhere`, `flex-shrink: 0` pada ikon/tombol).

---

## Tiga Tingkat Pemeriksaan (The Three Tiers)

1. **Tier 1 — Struktur & Kontras (Kritis):** Tidak ada *horizontal overflow*, angka tanggal *Rest* yang diklik terbaca jelas (tidak putih), dan navigasi mobile tidak menutupi konten.
2. **Tier 2 — Skala & Keterbacaan:** Ukuran teks fluida (`clamp()`), padding/gap proporsional di mobile, dan ritme spasi konsisten menggunakan variabel CSS.
3. **Tier 3 — Interaksi, Sentuhan & Gerak:** Semua *tap target* minimal `44px x 44px`, interaksi *hover* selalu memiliki padanan *tap/active*, serta animasi scroll, menu mobile, *Rest Timer*, dan pilihan *Sesi Latihan*/*Rest Day* berjalan mulus tanpa merusak layout.

## Delivery Gate (Wajib Sebelum Selesai)

* [ ] **R-01:** Semua aturan CSS murni memiliki alasan yang jelas, tanpa tambal sulam seperti `!important` yang tidak perlu.
* [ ] **R-03:** Layout benar-benar *reflow* dari mobile hingga desktop, termasuk rentang tablet/laptop kecil.
* [ ] **R-05:** Spasi, padding, dan durasi animasi menggunakan variabel CSS dengan skala yang ringkas di mobile.
* [ ] **R-06:** Tipografi menggunakan `clamp()` dan mudah dibaca di semua layar.
* [ ] **R-08:** Animasi scroll, pindah menu desktop/mobile, klik menu mobile, klik *Rest Timer*, dan hover/aktif pilihan *Sesi Latihan*/*Rest Day* sudah ada, ringan (`transform`/`opacity`), luwes di mobile, dan mendukung `prefers-reduced-motion`.
* [ ] **R-12:** Bug angka tanggal *Rest* yang ikut memutih saat diklik di kalender sudah diperbaiki, dan **tidak ada bagian lain yang rusak**.
* [ ] **R-35:** Sudah diverifikasi pada mobile sempit, tablet/laptop kecil, dan desktop lebar.
* [ ] **Skill Checklist:** Seluruh checklist di `skills/antislop-layoutmobile/SKILL.md` (bila aktif) sudah terjawab **Ya**.
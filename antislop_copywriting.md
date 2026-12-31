# antislop.md — Aturan Inti AI Coding Agent (Reploq)

Dokumen ini adalah panduan inti (_core_) untuk membangun dan memperbaiki antarmuka, layout responsif, animasi CSS murni, serta kualitas teks (_copywriting_) pada proyek **Reploq**. Baca dan jalankan bersama `skills/antislop-layoutmobile/SKILL.md` dan `skills/antislop-copywriting/SKILL.md`.

---

## 1. Aturan Inti (`R-XX`)

### Tata Letak, Visual & Verifikasi

- **R-03 — Tata Letak Mobile & Responsif:** Desain mobile bukan versi desktop yang diperkecil. Layout wajib _reflow_ (menumpuk ulang, menyesuaikan skala, dan mengatur ulang urutan) di _breakpoint_ tempat konten mulai rusak. Tidak boleh ada _horizontal overflow_, konten terpotong, atau _tap target_ di bawah 44x44 px.
- **R-05 — Ritme Struktur & Spasi:** Spasi, padding, gap, dan ukuran komponen mengikuti ritme yang proporsional (lebih ringkas di mobile dibanding desktop). Struktur halaman mengikuti kebutuhan konten, bukan template kaku.
- **R-06 — Tipografi & Keterbacaan:** Ukuran huruf responsif (utamakan `clamp()` atau _step_ lebih kecil di mobile), kontras warna terbaca jelas di semua _state_, dan tidak ada teks yang bertabrakan.
- **R-08 — Animasi Hidup, Ringan & Terukur (CSS Murni):**
  - Prioritaskan properti ringan (`transform` dan `opacity`) agar tidak memicu _layout shift_.
  - Wajib membungkus animasi gerak dalam `@media (prefers-reduced-motion: reduce)`.
  - **Animasi Scroll:** Kemunculan elemen (_scroll reveal_) halus dengan pergeseran `translateY` kecil dan _fade_ tanpa memicu _overflow_.
  - **Animasi Pindah Menu (Desktop & Mobile):** Transisi indikator aktif di desktop (mis. garis bawah `scaleX`), dan animasi klik/sentuh (`:active` scale) serta _slide/fade_ panel menu di mobile.
  - **Rest Timer:** Efek _spring/ease_ lembut saat menekan tombol preset (`30d`, `60d`, `90d`, `2m`), tombol `-15d`/`+15d`, `Mulai`, dan _reset_, tanpa menggeser tata letak di sekitarnya.
  - **Pilihan Sesi Latihan & Rest Day (Istirahat):** Transisi _hover_ dan perubahan status aktif yang halus di desktop, serta menyesuaikan secara luwes (tidak kaku) saat dibuka di mobile.
- **R-35 — Verifikasi Hasil:** Wajib mengecek hasil di lebar layar sempit (mobile), menengah (tablet/laptop kecil), dan lebar (desktop). Pastikan tidak ada _overflow_, tidak ada kontras yang rusak, dan semua interaksi tetap berjalan.

### Kualitas Teks & Copywriting (`antislop-copywriting`)

- **R-02 — Bahasa Natural & Manusiawi:**
  - Hindari _em dash_ (`—`) maupun tanda hubung ganda (`--`) sebagai penyambung kalimat. Gunakan titik, koma, titik dua, atau tanda kurung.
  - Sebutkan aktor/subjek yang jelas; hindari kalimat pasif tanpa pelaku jika subjeknya ada, dan jangan memberi kata kerja manusiawi pada benda abstrak (mis. "dasbor memahami kebutuhanmu").
  - Hindari pembuka/penutup ala chatbot ("Tentu!", "Semoga membantu!"), pertanyaan pancingan yang dijawab sendiri, _teaser_ murahan ("Hasilnya?"), atau tanda seru bertumpuk pada pernyataan netral.
- **R-15 — Tombol / CTA Spesifik:** Gunakan label aksi yang jelas dan langsung ke fungsinya (mis. "Mulai Timer", "Simpan Catatan", "Edit Sesi"), bukan label generik.
- **R-16 — Hindari Buzzword & Klaim Kosong:** Hapus kosakata klise AI (seperti _seamless, game-changer, next-level, elevate, unlock, revolutionary_ atau padanan kosongnya seperti "tingkatkan ke level berikutnya", "solusi tanpa batas"). Tulis langsung apa yang dilakukan fitur.
- **R-17 — Tidak Ada Angka Palsu:** Jangan mengarang angka, statistik, atau persentase tanpa sumber nyata dari data aplikasi atau pengguna.
- **R-18 — Tidak Ada Testimoni Fiktif:** Dilarang menulis kutipan atau nama pengguna buatan.
- **R-36 — Tanpa Pola Klise AI & Format Berlebihan:**
  - Jangan mengarang klaim atau melebih-lebihkan fungsi ("era baru", "masa depan produktivitas").
  - Hindari _rule of three_ yang dipaksakan, paralelisme negatif ("Bukan sekadar X, tapi Y"), _staccato drama_, dan kalimat penutup _mic-drop_.
  - Hindari menebalkan semua kata kunci secara mekanis, _ALL CAPS_ untuk berteriak di dalam paragraf, tanda kutip berlebihan, dan emoji dekoratif di judul/daftar.
  - Gunakan _sentence case_ yang natural pada item daftar dan bullet.
- **R-37 — Pertahankan Suara Asli:** Jangan mensterilkan teks sampai terasa datar dan robotik. Jika pengguna sudah memiliki gaya bahasa sendiri di Reploq, pertahankan karakter tersebut.
- **R-38 — Jujur terhadap Sumber:** Jangan menambahkan fakta, tanggal, nama, atau fitur yang tidak ada di spesifikasi atau input pengguna.

---

## 2. Perbaikan Khusus Reploq (Jangan Rusak Bagian Lain)

- **Bug Kalender Latihan — Angka Tanggal pada Hari Rest:**
  - Saat pengguna mengklik atau memilih sel hari **Rest** di kalender (misalnya tanggal `11`), angka tanggal saat ini ikut memutih sehingga sulit terbaca di atas latar belakang terang.
  - **Perbaikan wajib:** Pastikan angka tanggal pada sel hari _Rest_ dalam keadaan terpilih/aktif/fokus tetap menggunakan warna gelap yang kontras dan terbaca jelas.
  - **Batasan ketat:** Jangan mengubah atau merusak warna indikator lain pada kalender (status _Rest_ lain, penanda `H1`/`H4`, batas _Hari Ini_), panel detail tanggal di samping, maupun tampilan _Rest Timer_.

---

## 3. Contoh CSS Murni (Animasi & Perbaikan Kontras)

```css
/* Transisi global ringan & ramah prefers-reduced-motion */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

/* Efek sentuh / klik pada tombol Rest Timer dan kontrol utama */
.timer-btn,
.activity-toggle-btn {
  transition:
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
    background-color 180ms ease,
    border-color 180ms ease,
    opacity 180ms ease;
}

.timer-btn:active,
.activity-toggle-btn:active {
  transform: scale(0.96);
}

/* Perbaikan kontras tanggal Rest saat dipilih/aktif di kalender */
.calendar-day.is-rest.is-selected .day-number,
.calendar-day.is-rest:active .day-number,
.calendar-day.is-rest:focus-visible .day-number {
  color: #1f2937; /* Tetap gelap dan terbaca jelas di atas latar Rest terang */
}
```

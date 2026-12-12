# Qur'an Play

Game edukasi menghafal Al-Qur'an **Juz 1–30 (114 Surat / 6.236 Ayat)** berbasis mobile-first PWA menggunakan **React**, **Vite**, **Tailwind CSS**, dan **IndexedDB** (`idb-keyval`).

## Fitur Utama
- **Lengkap 30 Juz & 114 Surat:** Pemilih Juz 1–30 (Juz 30 tetap menjadi titik awal ramah pemula) lengkap dengan pembagian segmen ayat pada batas juz (seperti Al-Baqarah yang terbagi di Juz 1–3).
- **Stage sebagai Level:** Surat dan segmen panjang otomatis dipecah per halaman mushaf (maksimal 10 ayat per stage), masing-masing dengan 5 nyawa, 3 hint, bintang & skor tersendiri, serta fitur auto-resume ke stage berikutnya yang belum selesai.
- **2 Mode Permainan:**
  - **Mode Susun Ayat (Mushaf):** Halaman mushaf bergaris tipis, banner nama surat, Basmalah, nomor ayat Arab-Indic, target kuning, dan toggle **Ghost Text**.
  - **Mode Susun Terjemahan:** Ayat Arab utuh di atas dan susunan kata terjemahan Kemenag RI di bawah.
- **Mode Offline per Juz:** Unduh seluruh halaman mushaf per juz langsung ke **IndexedDB** (`VerseCache`) dengan progres persentase & indikator `Offline ✓`, plus data fallback lokal (An-Naba 1–10, Al-Ikhlas, An-Nas).
- **Migrasi Progres Otomatis:** Profil lama (`quran_play_juz30_profile_v1`) dan cache surat lama dimigrasi otomatis ke `quran_play_profile_v2` dan IndexedDB.
- **Kustomisasi Avatar Bot & Audio:** 8 warna bot + 6 aksesoris topi SVG, audio murottal kata & ayat, serta Web Audio API SFX.

## Sumber Data & Atribusi
- **Teks Uthmani, Terjemahan Kemenag RI (`translations=33`), & Metadata Surat/Juz:** [Quran.com API v4](https://api.quran.com/api/v4/)
- **Audio Kata per Kata:** [QuranCDN](https://audio.qurancdn.com/)
- **Audio Murottal per Ayat (Mishary Rashid Alafasy):** [EveryAyah](https://everyayah.com/)

## Pengembangan & Build
```bash
npm install
npm run gen:meta   # Generate src/data/surahMeta.js & src/data/juzMeta.js dari API Quran.com
npm run dev
npm run build
```
CI/CD tersedia melalui GitHub Actions di `.github/workflows/build.yml`.

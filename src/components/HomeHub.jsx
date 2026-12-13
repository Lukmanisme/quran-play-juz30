import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ChevronRight,
  Gamepad2,
  Link2,
  Play,
  Presentation,
  RotateCw,
  Smartphone,
  Swords,
  X,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import AvatarBot from './AvatarBot.jsx';
import { JUZS } from '../data/juzMeta.js';
import { getJuzProgress, getResumeTarget } from '../data/progressHelper.js';
import audioManager from '../services/AudioManager.js';

const PWA_DISMISSED_KEY = 'quran_play_pwa_dismissed';

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function detectMobileBrowser() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches;
  const uaMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  return Boolean(coarse || uaMobile);
}

export default function HomeHub({
  profile,
  onSelectMode,
  onSelectJuz,
  onContinueSegment,
  onEditProfile,
  onToggleSfx,
  onOpenSettings,
  canInstallPwa = false,
  isStandalone = false,
  onInstallPwa,
  ps4Wallet = null,
}) {
  const audienceMode = profile?.audienceMode === 'dewasa' ? 'dewasa' : 'anak';
  const [installDismissed, setInstallDismissed] = useState(() => {
    try {
      return localStorage.getItem(PWA_DISMISSED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [showManualInstallTip, setShowManualInstallTip] = useState(false);
  const isMobileDevice = useMemo(() => detectMobileBrowser(), []);

  const stats = useMemo(() => {
    const stageCount = Object.values(profile.stageProgress || {}).filter(
      (s) => (s?.stars || 0) > 0
    ).length;
    const stageStars = Object.values(profile.stageProgress || {}).reduce(
      (sum, s) => sum + (s?.stars || 0),
      0
    );
    const murajaahStars = Object.values(profile.murajaahStars || {}).reduce(
      (sum, v) => sum + (Number(v) || 0),
      0
    );
    const wrongCount = Object.keys(profile.wrongAyahs || {}).length;
    const today = getTodayIsoDate();
    const murajaahToday =
      profile.murajaahToday?.date === today
        ? Number(profile.murajaahToday?.count) || 0
        : 0;
    let completedJuzCount = 0;
    for (const j of JUZS) {
      if (getJuzProgress(j.juz, profile).isComplete) completedJuzCount += 1;
    }
    return {
      stageCount,
      completedJuzCount,
      totalStars: stageStars + murajaahStars,
      murajaahStars,
      wrongCount,
      murajaahToday,
    };
  }, [profile]);

  const resumeTarget = useMemo(() => getResumeTarget(profile), [profile]);
  const juzPct = Math.round((stats.completedJuzCount / JUZS.length) * 100);
  const shouldOfferInstall =
    !isStandalone && !installDismissed && (canInstallPwa || isMobileDevice);

  const handleDismissInstall = () => {
    setInstallDismissed(true);
    try {
      localStorage.setItem(PWA_DISMISSED_KEY, 'true');
    } catch {
      // Abaikan
    }
  };

  return (
    <AppShell>
      <div className="flex-1 flex flex-col pb-12">
        <PlayerHeader
          profile={profile}
          subtitle={`${stats.totalStars} bintang`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        />

        <main className="px-3.5 sm:px-6 lg:px-8 pt-4 lg:pt-6 flex-1 flex flex-col max-w-7xl w-full mx-auto space-y-5">
          {/* Hero Mushaf Nusantara (Lebar penuh di laptop agar terasa seimbang) */}
          <section className="bg-sampul text-white rounded-page border-2 border-emas p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              {audienceMode === 'anak' && (
                <div className="bg-halaman rounded-card p-1.5 border-2 border-emas shrink-0">
                  <AvatarBot
                    colorId={profile.botColor}
                    hatId={profile.botHat}
                    size="md"
                    mood="happy"
                    animate={false}
                  />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold bg-sampul-gelap text-white px-3 py-0.5 rounded-chip border border-emas/60">
                    Juz 1 hingga 30
                  </span>
                  <span className="bg-sampul-gelap text-white text-sm font-semibold px-3 py-0.5 rounded-chip">
                    {stats.stageCount} bagian selesai
                  </span>
                  <span className="bg-sampul-gelap text-white text-sm font-semibold px-3 py-0.5 rounded-chip">
                    {stats.totalStars} bintang
                  </span>
                  {audienceMode === 'dewasa' && (
                    <span className="bg-sampul-gelap text-white text-sm font-semibold px-3 py-0.5 rounded-chip">
                      {stats.murajaahToday} ayat murajaah hari ini
                    </span>
                  )}
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-white break-words leading-snug pt-0.5">
                  Assalamu&apos;alaikum, {profile.name || 'Sahabat'}
                  {audienceMode === 'anak' ? '!' : ''}
                </h1>
                <p className="text-sm sm:text-base text-white/90">
                  {audienceMode === 'anak'
                    ? 'Ayo lanjutkan permainan hafalan Al-Qur\u2019an hari ini.'
                    : 'Latihan hafalan dan murajaah Al-Qur\u2019an secara tenang dan terstruktur.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between lg:flex-col lg:items-end gap-2 border-t lg:border-t-0 lg:border-l border-emas/45 pt-3 lg:pt-0 lg:pl-6 shrink-0">
              <span
                dir="rtl"
                lang="ar"
                className="font-quran text-2xl sm:text-3xl leading-normal text-white"
              >
                ٱلْقُرْآنُ ٱلْكَرِيمُ
              </span>
              <span className="text-sm font-medium text-white/85">
                Mushaf Nusantara
              </span>
            </div>
          </section>

          {/* Tawaran Pasang Aplikasi Android / PWA (otomatis hilang jika sudah terpasang) */}
          {shouldOfferInstall && (
            <section className="bg-white rounded-page border border-bantuan/45 p-3.5 sm:p-4 space-y-2">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-card bg-bantuan text-white flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-base font-bold text-tinta leading-snug">
                      Pasang Qur&apos;an Play
                    </span>
                    <span className="block text-sm text-tinta/75 leading-snug">
                      Buka lebih cepat langsung dari layar utama.
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      audioManager.playClick();
                      if (canInstallPwa && onInstallPwa) {
                        const accepted = await onInstallPwa();
                        if (!accepted) setShowManualInstallTip(true);
                      } else {
                        setShowManualInstallTip((prev) => !prev);
                      }
                    }}
                    className="min-h-[44px] px-3.5 rounded-card bg-bantuan hover:opacity-95 text-white text-sm font-semibold transition"
                  >
                    Pasang
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissInstall}
                    aria-label="Tutup tawaran pasang aplikasi"
                    className="w-11 h-11 rounded-card bg-halaman border border-daun text-tinta/70 hover:text-tinta flex items-center justify-center"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {showManualInstallTip && (
                <p className="text-sm text-tinta bg-halaman border border-daun rounded-card px-3 py-2">
                  Ketuk menu browser (titik tiga di kanan atas), lalu pilih{' '}
                  <strong>Tambahkan ke layar utama</strong> atau <strong>Instal aplikasi</strong>.
                </p>
              )}
            </section>
          )}

          {/* Grid Utama Desktop: 8 Kolom Kiri (Menu Utama) + 4 Kolom Kanan (Lanjutkan & Belajar Bersama) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Kolom Utama (8/12 di Laptop) */}
            <div className="lg:col-span-8 space-y-5">
              {/* Kartu Lanjutkan di HP tampil paling atas sebelum Menu Utama */}
              {resumeTarget && (
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    if (onContinueSegment && resumeTarget.segment) {
                      onContinueSegment(resumeTarget.segment);
                    } else {
                      onSelectMode('juzList');
                    }
                  }}
                  className="lg:hidden w-full min-h-[68px] text-left bg-daun/90 hover:bg-daun border-2 border-sampul rounded-page p-3.5 sm:p-4 flex items-center justify-between gap-3 transition"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                      <Play className="w-5 h-5 fill-white" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-sampul-gelap">
                        Lanjutkan hafalan
                      </span>
                      <span className="block text-base font-bold text-tinta leading-snug">
                        Juz {resumeTarget.juz}, {resumeTarget.surahName} (Bagian {resumeTarget.stageNumber})
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-card bg-sampul text-white text-sm font-semibold shrink-0">
                    <span>Lanjut</span>
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </button>
              )}

              <section className="space-y-3.5">
                <h2 className="text-base font-bold text-tinta px-1">Menu utama</h2>

                {/* 1. Kartu Utama: Susun Ayat & Arti */}
                <div className="bg-white rounded-page p-4 sm:p-6 border border-daun border-l-4 border-l-sampul space-y-4">
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onSelectMode('juzList');
                    }}
                    className="w-full text-left flex items-center justify-between gap-3 hover:opacity-90 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                        <BookOpenCheck className="w-6 h-6" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-lg text-tinta">
                            Susun Ayat &amp; Arti
                          </span>
                          <span className="text-sm font-semibold bg-daun text-sampul-gelap px-2.5 py-0.5 rounded-chip">
                            30 juz terbuka
                          </span>
                        </div>
                        <p className="text-sm text-tinta/75 mt-0.5">
                          Susun kata demi kata dalam bingkai mushaf beserta terjemahan Kemenag RI
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-sampul shrink-0" />
                  </button>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm font-medium text-tinta/75">
                      <span>Progres khatam susun</span>
                      <span className="font-semibold text-sampul-gelap">
                        {stats.completedJuzCount}/30 juz selesai
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-halaman rounded-chip overflow-hidden border border-daun">
                      <div
                        className="h-full bg-sampul rounded-chip transition-all duration-300"
                        style={{
                          width: `${Math.max(juzPct, stats.stageCount > 0 ? 4 : 0)}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Akses Cepat Juz di Laptop/Tablet */}
                  {onSelectJuz && (
                    <div className="hidden sm:flex items-center justify-between gap-2 pt-2 border-t border-daun flex-wrap">
                      <span className="text-sm font-medium text-tinta/75">
                        Akses cepat:
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {[30, 29, 1].map((jNum) => (
                          <button
                            key={jNum}
                            type="button"
                            onClick={() => {
                              audioManager.playClick();
                              onSelectJuz(jNum);
                            }}
                            className="min-h-[44px] px-3.5 rounded-card bg-halaman hover:bg-daun/60 border border-daun text-sm font-semibold text-sampul-gelap transition"
                          >
                            Juz {jNum}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => {
                            audioManager.playClick();
                            onSelectMode('juzList');
                          }}
                          className="min-h-[44px] px-3.5 rounded-card bg-sampul hover:bg-sampul-gelap text-white text-sm font-semibold transition"
                        >
                          Semua 30 juz
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2 & 3. Grid Dua Kolom: Sambung Ayat & Murajaah */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onSelectMode('sambungAyat');
                    }}
                    className="w-full min-h-[156px] text-left bg-white hover:bg-halaman rounded-page p-5 border border-daun border-t-4 border-t-bantuan flex flex-col justify-between gap-3 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 rounded-card bg-bantuan text-white flex items-center justify-center shrink-0">
                          <Link2 className="w-5 h-5" />
                        </div>
                        {stats.wrongCount > 0 && (
                          <span className="text-sm font-semibold bg-emas/15 text-tinta border border-emas px-2.5 py-0.5 rounded-chip">
                            {stats.wrongCount} perlu diulang
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="block font-bold text-base sm:text-lg text-tinta">
                          Sambung Ayat
                        </span>
                        <p className="text-sm text-tinta/75 mt-1">
                          Tebak ayat sesudah atau sebelum dengan tingkat Mudah hingga Lafal Mirip beserta murottal
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-bantuan">
                      <span>Buka latihan</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onSelectMode('murajaah');
                    }}
                    className="w-full min-h-[156px] text-left bg-white hover:bg-halaman rounded-page p-5 border border-daun border-t-4 border-t-emas flex flex-col justify-between gap-3 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="w-11 h-11 rounded-card bg-emas text-tinta flex items-center justify-center shrink-0">
                          <RotateCw className="w-5 h-5" />
                        </div>
                        <span className="text-sm font-semibold bg-daun text-tinta px-2.5 py-0.5 rounded-chip">
                          {stats.murajaahStars} bintang
                        </span>
                      </div>
                      <div>
                        <span className="block font-bold text-base sm:text-lg text-tinta">
                          Murajaah
                        </span>
                        <p className="text-sm text-tinta/75 mt-1">
                          Tebak surat, lengkapi ayat, sambung cepat, dan tebak terjemah (3 level)
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-sampul-gelap">
                      <span>Buka murajaah</span>
                      <ChevronRight className="w-4 h-4" />
                    </span>
                  </button>
                </div>
              </section>
            </div>

            {/* Kolom Samping (4/12 di Laptop): Lanjutkan + Belajar Bersama */}
            <aside className="lg:col-span-4 space-y-5">
              {resumeTarget && (
                <div className="hidden lg:block bg-daun/90 border-2 border-sampul rounded-page p-5 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                      <Play className="w-5 h-5 fill-white" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-sampul-gelap">
                        Lanjutkan hafalan
                      </span>
                      <span className="block text-base font-bold text-tinta leading-snug">
                        Juz {resumeTarget.juz}, {resumeTarget.surahName}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-tinta/80">
                    Siap melanjutkan dari Bagian {resumeTarget.stageNumber}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      if (onContinueSegment && resumeTarget.segment) {
                        onContinueSegment(resumeTarget.segment);
                      } else {
                        onSelectMode('juzList');
                      }
                    }}
                    className="w-full min-h-[48px] px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white text-base font-semibold flex items-center justify-center gap-1.5 transition"
                  >
                    <span>Lanjutkan sekarang</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {ps4Wallet && (
                <section className="bg-white rounded-page border-2 border-emas p-4 sm:p-5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 rounded-card bg-emas text-tinta flex items-center justify-center shrink-0">
                        <Gamepad2 className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-sm font-semibold text-tinta/75">
                          Saldo PS4 Timer (Zaidan)
                        </span>
                        <span className="block text-lg font-bold text-sampul-gelap">
                          {ps4Wallet.available_minutes || 0} menit
                        </span>
                      </div>
                    </div>
                    <span className="text-sm font-semibold bg-daun text-sampul-gelap px-3 py-1 rounded-chip shrink-0">
                      {ps4Wallet.balance_points || 0} koin
                    </span>
                  </div>
                  <p className="text-sm text-tinta/75">
                    Hari ini {ps4Wallet.daily_earned || 0}/{ps4Wallet.daily_limit || 1200} koin (10 koin = 1 menit PS4)
                  </p>
                </section>
              )}

              <section className="space-y-3">
                <h2 className="text-base font-bold text-tinta px-1">Belajar bersama</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onSelectMode('kelas');
                    }}
                    className="w-full min-h-[84px] text-left bg-white hover:bg-halaman rounded-page p-4 sm:p-5 border border-daun flex items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                        <Presentation className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-bold text-base text-tinta">
                          Mode Kelas
                        </span>
                        <span className="block text-sm text-tinta/75 mt-0.5">
                          Tampilan proyektor untuk murojaah bersama
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-sampul shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onSelectMode('duel');
                    }}
                    className="w-full min-h-[84px] text-left bg-white hover:bg-halaman rounded-page p-4 sm:p-5 border border-daun flex items-center justify-between gap-3 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-card bg-bantuan text-white flex items-center justify-center shrink-0">
                        <Swords className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <span className="block font-bold text-base text-tinta">
                          Duel Room
                        </span>
                        <span className="block text-sm text-tinta/75 mt-0.5">
                          Lomba cepat tepat dengan kode lima huruf
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-bantuan shrink-0" />
                  </button>
                </div>
              </section>
            </aside>
          </div>
        </main>
      </div>
    </AppShell>
  );
}

import React, { useMemo } from 'react';
import {
  BookOpenCheck,
  ChevronRight,
  Link2,
  Play,
  Presentation,
  RotateCw,
  Swords,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import AvatarBot from './AvatarBot.jsx';
import { JUZS } from '../data/juzMeta.js';
import { getJuzProgress, getResumeTarget } from '../data/progressHelper.js';
import audioManager from '../services/AudioManager.js';

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function HomeHub({
  profile,
  onSelectMode,
  onContinueSegment,
  onEditProfile,
  onToggleSfx,
  onOpenSettings,
}) {
  const audienceMode = profile?.audienceMode === 'dewasa' ? 'dewasa' : 'anak';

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

  return (
    <AppShell>
      <div className="flex-1 flex flex-col pb-12">
        <PlayerHeader
          profile={profile}
          subtitle={`${stats.totalStars} bintang terkumpul`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        />

        <main className="px-4 pt-5 flex-1 flex flex-col max-w-2xl w-full mx-auto space-y-5">
          {/* Hero Mushaf Nusantara */}
          <section className="bg-sampul text-white rounded-page border-2 border-emas p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-emas/50 pb-3">
              <span className="text-sm font-semibold bg-sampul-gelap text-white px-3 py-1 rounded-chip border border-emas/60">
                Juz 1 hingga 30
              </span>
              <span
                dir="rtl"
                lang="ar"
                className="font-quran text-2xl sm:text-3xl leading-none text-white"
              >
                ٱلْقُرْآنُ ٱلْكَرِيمُ
              </span>
            </div>

            <div className="flex items-center gap-4">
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
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-xl sm:text-2xl font-bold text-white truncate">
                  {audienceMode === 'anak'
                    ? `Assalamu'alaikum, ${profile.name || 'Sahabat'}!`
                    : `Assalamu'alaikum, ${profile.name || 'Sahabat'}`}
                </h1>
                <p className="text-sm text-white/90">
                  {audienceMode === 'anak'
                    ? 'Ayo lanjutkan permainan hafalan Al-Qur\u2019an hari ini.'
                    : 'Latihan hafalan dan murajaah Al-Qur\u2019an secara tenang dan terstruktur.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="bg-sampul-gelap text-white text-sm font-semibold px-3 py-1 rounded-chip">
                {stats.stageCount} bagian selesai
              </span>
              <span className="bg-sampul-gelap text-white text-sm font-semibold px-3 py-1 rounded-chip">
                {stats.totalStars} bintang
              </span>
              {audienceMode === 'dewasa' && (
                <span className="bg-sampul-gelap text-white text-sm font-semibold px-3 py-1 rounded-chip">
                  {stats.murajaahToday} ayat murajaah hari ini
                </span>
              )}
            </div>
          </section>

          {/* Kartu Lanjutkan Terakhir */}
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
              className="w-full min-h-[68px] text-left bg-daun/90 hover:bg-daun border-2 border-sampul rounded-page p-4 flex items-center justify-between gap-3 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                  <Play className="w-5 h-5 fill-white" />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-semibold text-sampul-gelap">
                    Lanjutkan hafalan
                  </span>
                  <span className="block text-base font-bold text-tinta truncate">
                    {resumeTarget.label}
                  </span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 min-h-[44px] px-4 rounded-card bg-sampul text-white text-sm font-semibold shrink-0">
                <span>Lanjut</span>
                <ChevronRight className="w-4 h-4" />
              </span>
            </button>
          )}

          {/* Menu Utama */}
          <section className="space-y-3.5">
            <h2 className="text-base font-bold text-tinta px-1">
              Menu utama
            </h2>

            {/* 1. Kartu Utama: Susun Ayat & Arti */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('juzList');
              }}
              className="w-full text-left bg-white hover:bg-halaman rounded-page p-5 border border-daun border-l-4 border-l-sampul space-y-3 transition"
            >
              <div className="flex items-center justify-between gap-3">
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
              </div>

              <div className="space-y-1.5 pt-1">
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
            </button>

            {/* 2 & 3. Grid Dua Kolom: Sambung Ayat & Murajaah */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onSelectMode('sambungAyat');
                }}
                className="w-full min-h-[140px] text-left bg-white hover:bg-halaman rounded-page p-4 border border-daun border-t-4 border-t-bantuan flex flex-col justify-between gap-3 transition"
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
                    <span className="block font-bold text-base text-tinta">
                      Sambung Ayat
                    </span>
                    <p className="text-sm text-tinta/75 mt-1">
                      Tebak ayat sesudah atau sebelum beserta murottal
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
                className="w-full min-h-[140px] text-left bg-white hover:bg-halaman rounded-page p-4 border border-daun border-t-4 border-t-emas flex flex-col justify-between gap-3 transition"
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
                    <span className="block font-bold text-base text-tinta">
                      Murajaah
                    </span>
                    <p className="text-sm text-tinta/75 mt-1">
                      Tebak surat, sambung cepat, dan tebak terjemah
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

          {/* Belajar Bersama */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-tinta px-1">
              Belajar bersama
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onSelectMode('kelas');
                }}
                className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun flex items-center justify-between gap-3 transition"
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
                      Tampilan layar lebar untuk bersama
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
                className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun flex items-center justify-between gap-3 transition"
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
                      Tantangan cepat dengan kode room
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-bantuan shrink-0" />
              </button>
            </div>
          </section>
        </main>
      </div>
    </AppShell>
  );
}

import React, { useMemo } from 'react';
import {
  BookOpenCheck,
  ChevronRight,
  Link2,
  Presentation,
  RotateCw,
  Swords,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import AvatarBot from './AvatarBot.jsx';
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
    return {
      stageCount,
      totalStars: stageStars + murajaahStars,
      murajaahStars,
      wrongCount,
      murajaahToday,
    };
  }, [profile]);

  return (
    <AppShell>
      <div className="flex-1 flex flex-col pb-10">
        <PlayerHeader
          profile={profile}
          subtitle={`${stats.totalStars} bintang terkumpul`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        />

        <main className="px-4 pt-5 flex-1 flex flex-col max-w-2xl w-full mx-auto space-y-6">
          {/* Kartu Sambutan */}
          <section className="bg-white rounded-page border border-daun p-4 sm:p-5 flex items-center gap-4">
            {audienceMode === 'anak' && (
              <AvatarBot
                colorId={profile.botColor}
                hatId={profile.botHat}
                size="md"
                mood="happy"
                animate={false}
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center bg-daun text-sampul-gelap text-sm font-semibold px-3 py-0.5 rounded-chip">
                  Juz 1 hingga 30
                </span>
                {audienceMode === 'dewasa' && (
                  <span className="inline-flex items-center bg-halaman border border-daun text-tinta text-sm font-medium px-3 py-0.5 rounded-chip">
                    {stats.murajaahToday} ayat murajaah hari ini
                  </span>
                )}
              </div>
              <h1 className="text-xl font-bold text-tinta truncate">
                {audienceMode === 'anak'
                  ? `Assalamu'alaikum, ${profile.name || 'Sahabat'}!`
                  : `Assalamu'alaikum, ${profile.name || 'Sahabat'}`}
              </h1>
              <p className="text-sm text-tinta/75">
                {audienceMode === 'anak'
                  ? 'Ayo pilih permainan hafalan Al-Qur\u2019an hari ini.'
                  : 'Pilih mode latihan dan murajaah Al-Qur\u2019an.'}
              </p>
            </div>
          </section>

          {/* Tiga Menu Permainan Utama */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-tinta px-1">
              Menu utama
            </h2>

            {/* 1. Susun Ayat & Terjemahan */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('juzList');
              }}
              className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun border-l-4 border-l-sampul flex items-center justify-between gap-3 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                  <BookOpenCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-base sm:text-lg text-tinta">
                      Susun Ayat &amp; Arti
                    </span>
                    <span className="text-sm font-semibold bg-daun text-sampul-gelap px-2.5 py-0.5 rounded-chip">
                      30 juz
                    </span>
                  </div>
                  <p className="text-sm text-tinta/75">
                    Susun kata ayat mushaf dan terjemahan Kemenag RI ({stats.stageCount} bagian selesai)
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-sampul shrink-0" />
            </button>

            {/* 2. Sambung Ayat */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('sambungAyat');
              }}
              className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun border-l-4 border-l-bantuan flex items-center justify-between gap-3 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-card bg-bantuan text-white flex items-center justify-center shrink-0">
                  <Link2 className="w-6 h-6" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-base sm:text-lg text-tinta">
                      Sambung Ayat
                    </span>
                    {stats.wrongCount > 0 && (
                      <span className="text-sm font-semibold bg-emas/15 text-tinta border border-emas px-2.5 py-0.5 rounded-chip">
                        {stats.wrongCount} perlu diulang
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-tinta/75">
                    Tebak ayat sesudah atau sebelum beserta audio per ayat
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-bantuan shrink-0" />
            </button>

            {/* 3. Murajaah */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('murajaah');
              }}
              className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun border-l-4 border-l-emas flex items-center justify-between gap-3 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-card bg-emas text-tinta flex items-center justify-center shrink-0">
                  <RotateCw className="w-6 h-6" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-base sm:text-lg text-tinta">
                      Murajaah
                    </span>
                    <span className="text-sm font-semibold bg-daun text-tinta px-2.5 py-0.5 rounded-chip">
                      {stats.murajaahStars} bintang
                    </span>
                  </div>
                  <p className="text-sm text-tinta/75">
                    Tebak surat, lengkapi ayat, sambung cepat, dan tebak terjemah
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-tinta shrink-0" />
            </button>
          </section>

          {/* Mode Bersama */}
          <section className="space-y-3">
            <h2 className="text-base font-bold text-tinta px-1">
              Mode bersama
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onSelectMode('kelas');
                }}
                className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun flex items-center gap-3.5 transition"
              >
                <div className="w-11 h-11 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                  <Presentation className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <span className="block font-bold text-base text-tinta">
                    Mode Kelas
                  </span>
                  <span className="block text-sm text-tinta/75 mt-0.5">
                    Tampilan layar lebar dan murojaah bersama
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onSelectMode('duel');
                }}
                className="w-full min-h-[76px] text-left bg-white hover:bg-halaman rounded-card p-4 border border-daun flex items-center gap-3.5 transition"
              >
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
              </button>
            </div>
          </section>
        </main>
      </div>
    </AppShell>
  );
}

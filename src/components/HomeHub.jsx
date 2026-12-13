import React, { useMemo, useState } from 'react';
import {
  BookOpenCheck,
  ChevronRight,
  Link2,
  Presentation,
  RotateCcw,
  Sparkles,
  Swords,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import AvatarBot from './AvatarBot.jsx';
import { ConfirmResetModal } from './Modals.jsx';
import audioManager from '../services/AudioManager.js';

export default function HomeHub({
  profile,
  onSelectMode,
  onEditProfile,
  onToggleSfx,
  onResetProgress,
}) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);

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
    return {
      stageCount,
      totalStars: stageStars + murajaahStars,
      murajaahStars,
      wrongCount,
    };
  }, [profile]);

  return (
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col pb-8">
        <PlayerHeader
          profile={profile}
          subtitle={`★ ${stats.totalStars} Bintang • Ganti Pemain`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        />

        <main className="px-4 pt-4 flex-1 flex flex-col max-w-2xl w-full mx-auto space-y-4">
          {/* Welcome Banner */}
          <div className="bg-white/95 backdrop-blur-sm rounded-3xl border-2 border-sky-200 border-b-[5px] shadow-md p-4 flex items-center gap-3.5">
            <AvatarBot
              colorId={profile.botColor}
              hatId={profile.botHat}
              size="md"
              mood="happy"
            />
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-[10px] font-black px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3" />
                QUR&apos;AN PLAY • JUZ 1–30
              </span>
              <h1 className="text-lg sm:text-xl font-black text-slate-800 truncate mt-0.5">
                Ahlan, {profile.name || 'Sahabat'}!
              </h1>
              <p className="text-xs font-bold text-slate-500">
                Pilih mode game hafalan Al-Qur&apos;an hari ini:
              </p>
            </div>
          </div>

          {/* 3 Main Game Modes */}
          <section className="space-y-3">
            <h2 className="text-xs font-black uppercase tracking-wider text-sky-900/70 px-1">
              3 Menu Game Utama
            </h2>

            {/* 1. Susun Ayat & Terjemahan */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('juzList');
              }}
              className="btn-3d w-full text-left bg-white/95 hover:bg-white rounded-3xl p-4 border-2 border-emerald-300 border-b-[6px] shadow-md flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-13 h-13 w-12 h-12 rounded-2xl bg-emerald-500 text-white border-2 border-emerald-600 flex items-center justify-center shrink-0 shadow-sm">
                  <BookOpenCheck className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-base sm:text-lg text-slate-800">
                      Susun Ayat &amp; Arti
                    </span>
                    <span className="text-[10px] font-black bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
                      30 Juz
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 mt-0.5">
                    Susun kata ayat mushaf &amp; terjemahan Kemenag RI per stage ({stats.stageCount} stage selesai)
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-emerald-600 shrink-0" strokeWidth={3} />
            </button>

            {/* 2. Sambung Ayat */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('sambungAyat');
              }}
              className="btn-3d w-full text-left bg-white/95 hover:bg-white rounded-3xl p-4 border-2 border-sky-300 border-b-[6px] shadow-md flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-sky-500 text-white border-2 border-sky-600 flex items-center justify-center shrink-0 shadow-sm">
                  <Link2 className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-base sm:text-lg text-slate-800">
                      Sambung Ayat
                    </span>
                    {stats.wrongCount > 0 && (
                      <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                        {stats.wrongCount} perlu diulang
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-slate-500 mt-0.5">
                    Tebak ayat sesudah/sebelum dengan tingkat Mudah hingga Lafal Mirip + audio
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-sky-600 shrink-0" strokeWidth={3} />
            </button>

            {/* 3. Murajaah */}
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onSelectMode('murajaah');
              }}
              className="btn-3d w-full text-left bg-white/95 hover:bg-white rounded-3xl p-4 border-2 border-amber-300 border-b-[6px] shadow-md flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-amber-500 text-white border-2 border-amber-600 flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-base sm:text-lg text-slate-800">
                      Murajaah
                    </span>
                    <span className="text-[10px] font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                      ★ {stats.murajaahStars}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-500 mt-0.5">
                    Tebak Surat &amp; Lengkapi Ayat, Sambung Cepat, dan Tebak Terjemah (3 level)
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-amber-600 shrink-0" strokeWidth={3} />
            </button>
          </section>

          {/* 2 Shared / Group Modes */}
          <section className="space-y-2.5 pt-1">
            <h2 className="text-xs font-black uppercase tracking-wider text-sky-900/70 px-1">
              Mode Bersama
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onSelectMode('kelas');
                }}
                className="btn-3d text-left bg-white/95 hover:bg-white rounded-2xl p-3.5 border-2 border-indigo-200 border-b-[5px] shadow-sm flex flex-col gap-2"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-500 text-white border border-indigo-600 flex items-center justify-center">
                  <Presentation className="w-5 h-5" />
                </div>
                <div>
                  <span className="block font-black text-sm text-slate-800">
                    Mode Kelas
                  </span>
                  <span className="block text-[11px] font-bold text-slate-500 leading-snug mt-0.5">
                    Tampilan proyektor &amp; murojaah bareng
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onSelectMode('duel');
                }}
                className="btn-3d text-left bg-white/95 hover:bg-white rounded-2xl p-3.5 border-2 border-rose-200 border-b-[5px] shadow-sm flex flex-col gap-2"
              >
                <div className="w-10 h-10 rounded-xl bg-rose-500 text-white border border-rose-600 flex items-center justify-center">
                  <Swords className="w-5 h-5" />
                </div>
                <div>
                  <span className="block font-black text-sm text-slate-800">
                    Duel Room
                  </span>
                  <span className="block text-[11px] font-bold text-slate-500 leading-snug mt-0.5">
                    Lomba cepat tepat kode 5 huruf
                  </span>
                </div>
              </button>
            </div>
          </section>

          <div className="pt-4 pb-4 flex justify-center">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                setShowResetConfirm(true);
              }}
              className="btn-3d inline-flex items-center gap-2 bg-white/95 hover:bg-rose-50 text-rose-600 font-extrabold text-sm px-5 py-2.5 rounded-2xl border-2 border-rose-300 border-b-4 shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Progres</span>
            </button>
          </div>
        </main>
      </div>

      {showResetConfirm && (
        <ConfirmResetModal
          playerName={profile.name}
          onCancel={() => {
            audioManager.playClick();
            setShowResetConfirm(false);
          }}
          onConfirm={() => {
            audioManager.playWrong();
            setShowResetConfirm(false);
            onResetProgress();
          }}
        />
      )}
    </SkyBackground>
  );
}

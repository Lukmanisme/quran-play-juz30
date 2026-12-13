import React from 'react';
import {
  Star,
  Coins,
  ChevronRight,
  RotateCcw,
  LayoutGrid,
  AlertTriangle,
  Trophy,
  BookOpenCheck,
} from 'lucide-react';
import AvatarBot from './AvatarBot.jsx';
import audioManager from '../services/AudioManager.js';

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function LevelCompleteModal({
  profile,
  surah,
  stageInfo = null,
  isPartialSegment = false,
  segmentRange = null,
  stars,
  score,
  earnedCoins,
  hasNextStage = false,
  hasNextSurah = false,
  nextJuz = null,
  onNextStage,
  onNextSurah,
  onNextJuz,
  onReplay,
  onBackToList,
}) {
  const isKids = profile?.audienceMode !== 'dewasa';
  const today = getTodayIsoDate();
  const murajaahTodayCount =
    profile?.murajaahToday?.date === today
      ? Number(profile.murajaahToday?.count) || 0
      : 0;

  const isFinalStage = !hasNextStage;
  const badgeText = !isFinalStage
    ? 'Bagian selesai'
    : isPartialSegment
    ? 'Rentang selesai'
    : 'Surat selesai';

  const subtitleText = !isFinalStage && stageInfo
    ? `${surah.nameSimple}, Bagian ${stageInfo.stageNumber} dari ${stageInfo.totalStages} (Ayat ${stageInfo.startVerse}–${stageInfo.endVerse})`
    : isPartialSegment && segmentRange
    ? `${surah.nameSimple}, Ayat ${segmentRange.fromVerse}–${segmentRange.toVerse} selesai disusun`
    : `Surat ${surah.nameSimple} selesai disusun`;

  const nextStageLabel = stageInfo
    ? `Lanjut ke bagian ${stageInfo.stageNumber + 1}`
    : 'Lanjut';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/60 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-complete-title"
        className={`relative w-full max-w-[400px] bg-white rounded-page border-2 border-sampul p-6 text-center space-y-4 ${
          isKids ? 'animate-celebrate-once' : 'animate-pop-in'
        }`}
      >
        <div className="inline-flex items-center gap-2 bg-daun text-sampul-gelap text-sm font-semibold px-3.5 py-1.5 rounded-chip">
          <Trophy className="w-4 h-4 text-emas" />
          <span>{badgeText}</span>
        </div>

        {isKids && (
          <div className="flex justify-center">
            <AvatarBot
              colorId={profile.botColor}
              hatId={profile.botHat}
              size="lg"
              mood="celebrate"
              animate={false}
            />
          </div>
        )}

        <div className="space-y-1">
          <h2 id="level-complete-title" className="text-2xl font-bold text-tinta">
            {isKids
              ? `Bagus sekali, ${profile.name || 'Sahabat'}!`
              : `Bagian selesai, ${profile.name || 'Sahabat'}`}
          </h2>
          <p className="text-sm text-tinta/75">{subtitleText}</p>
        </div>

        {/* Bintang */}
        <div className="flex items-center justify-center gap-2.5 py-1" aria-label={`${stars} bintang`}>
          {[1, 2, 3].map((idx) => {
            const active = idx <= stars;
            return (
              <Star
                key={idx}
                className={`w-11 h-11 ${
                  active
                    ? 'text-emas fill-emas'
                    : 'text-daun fill-daun/35'
                }`}
              />
            );
          })}
        </div>

        {/* Ringkasan */}
        {isKids ? (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-halaman border border-daun rounded-card p-3">
              <span className="block text-sm font-medium text-tinta/75">
                Skor bagian
              </span>
              <span className="text-xl font-bold text-tinta">{score}</span>
            </div>
            <div className="bg-halaman border border-emas rounded-card p-3">
              <span className="block text-sm font-medium text-tinta/75">
                Tambahan koin
              </span>
              <span className="inline-flex items-center justify-center gap-1.5 text-xl font-bold text-tinta">
                <Coins className="w-5 h-5 text-emas" />
                <span>+{earnedCoins}</span>
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-halaman border border-daun rounded-card p-3.5 flex items-center justify-center gap-2 text-sm font-semibold text-sampul-gelap">
            <BookOpenCheck className="w-5 h-5 text-sampul shrink-0" />
            <span>{murajaahTodayCount} ayat murajaah hari ini</span>
          </div>
        )}

        {/* Aksi */}
        <div className="space-y-2.5 pt-1">
          {hasNextStage ? (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onNextStage?.();
              }}
              className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-1.5 transition"
            >
              <span>{nextStageLabel}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          ) : hasNextSurah ? (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onNextSurah?.();
              }}
              className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-1.5 transition"
            >
              <span>Surat berikutnya</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          ) : nextJuz ? (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onNextJuz?.();
              }}
              className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-1.5 transition"
            >
              <span>Lanjut Juz {nextJuz}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onReplay();
              }}
              className="min-h-[48px] py-2.5 px-3 rounded-card bg-halaman hover:bg-daun/50 text-tinta font-semibold text-sm border border-daun flex items-center justify-center gap-1.5 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Ulangi</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onBackToList();
              }}
              className="min-h-[48px] py-2.5 px-3 rounded-card bg-white hover:bg-halaman text-tinta font-semibold text-sm border border-daun flex items-center justify-center gap-1.5 transition"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Daftar surat</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameOverModal({ profile, surah, stageInfo = null, onReplay, onBackToList }) {
  const isKids = profile?.audienceMode !== 'dewasa';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-over-title"
        className="w-full max-w-[380px] bg-white rounded-page border-2 border-koreksi p-6 text-center space-y-4 animate-pop-in"
      >
        {isKids && (
          <div className="flex justify-center">
            <AvatarBot
              colorId={profile.botColor}
              hatId={profile.botHat}
              size="lg"
              mood="sad"
              animate={false}
            />
          </div>
        )}

        <div className="space-y-1">
          <h2 id="game-over-title" className="text-xl font-bold text-tinta">
            Kesempatan habis. Ulangi bagian ini?
          </h2>
          <p className="text-sm text-tinta/75">
            {surah.nameSimple}
            {stageInfo
              ? `, Bagian ${stageInfo.stageNumber} (Ayat ${stageInfo.startVerse}–${stageInfo.endVerse})`
              : ''}
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onReplay();
            }}
            className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-2 transition"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Ulangi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onBackToList();
            }}
            className="w-full min-h-[48px] py-2.5 px-4 rounded-card bg-white hover:bg-halaman text-tinta font-semibold text-sm border border-daun flex items-center justify-center gap-1.5 transition"
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Daftar surat</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmResetModal({ playerName = '', onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[360px] bg-white rounded-page border-2 border-koreksi p-6 text-center space-y-4 animate-pop-in"
      >
        <div className="w-12 h-12 mx-auto rounded-card bg-koreksi/10 text-koreksi flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-tinta">
            Hapus semua progres {playerName ? playerName : 'pemain'}?
          </h3>
          <p className="text-sm text-tinta/75 leading-relaxed">
            Semua bintang dan koin pada profil ini akan dikembalikan ke nol. Progres pemain lain di perangkat ini tetap aman.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] py-2.5 px-3 rounded-card bg-halaman hover:bg-daun/50 text-tinta font-semibold text-sm border border-daun"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[48px] py-2.5 px-3 rounded-card bg-koreksi text-white font-semibold text-sm"
          >
            Hapus progres
          </button>
        </div>
      </div>
    </div>
  );
}

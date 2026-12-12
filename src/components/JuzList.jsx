import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Lock, RotateCcw, Sparkles, BookOpen } from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { JUZS } from '../data/juzMeta.js';
import { getSurah } from '../data/quranIndex.js';
import { ENABLED_JUZ } from '../config.js';
import audioManager from '../services/AudioManager.js';
import { ConfirmResetModal } from './Modals.jsx';

export default function JuzList({
  profile,
  onSelectJuz,
  onEditProfile,
  onToggleSfx,
  onToggleSortOrder,
  onResetProgress,
}) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const enabledSet = useMemo(() => new Set(ENABLED_JUZ), []);

  const sortedJuzs = useMemo(() => {
    const list = [...JUZS];
    return profile.sortOrder === 'desc'
      ? list.sort((a, b) => b.juz - a.juz)
      : list.sort((a, b) => a.juz - b.juz);
  }, [profile.sortOrder]);

  const juzProgressStats = useMemo(() => {
    const stats = new Map();
    let completedJuzCount = 0;
    let totalStars = 0;
    let maxStars = 0;

    for (const juz of JUZS) {
      let completedSegs = 0;
      let juzStars = 0;
      for (const seg of juz.segments) {
        const stars = profile.surahProgress?.[seg.surahId]?.stars || 0;
        if (stars > 0) completedSegs += 1;
        juzStars += stars;
      }
      const totalSegs = juz.segments.length;
      const pct = totalSegs > 0 ? Math.round((completedSegs / totalSegs) * 100) : 0;
      const isDone = totalSegs > 0 && completedSegs === totalSegs;
      if (isDone) completedJuzCount += 1;
      if (enabledSet.has(juz.juz)) {
        totalStars += juzStars;
        maxStars += totalSegs * 3;
      }
      stats.set(juz.juz, {
        completedSegs,
        totalSegs,
        pct,
        isDone,
      });
    }

    return { stats, completedJuzCount, totalStars, maxStars };
  }, [profile.surahProgress, enabledSet]);

  const overallPct = Math.round((juzProgressStats.completedJuzCount / JUZS.length) * 100);

  return (
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col pb-8">
        <PlayerHeader
          profile={profile}
          subtitle={`★ ${juzProgressStats.totalStars}/${juzProgressStats.maxStars} Bintang`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        >
          <div className="bg-white/90 rounded-2xl p-2.5 border-2 border-sky-200 shadow-sm">
            <div className="flex items-center justify-between text-xs font-extrabold mb-1.5">
              <span className="text-slate-700">Progres Al-Qur'an</span>
              <span className="text-emerald-600">
                {juzProgressStats.completedJuzCount}/30 Juz Selesai
              </span>
            </div>
            <div className="w-full h-3.5 bg-slate-200 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(
                    overallPct,
                    juzProgressStats.completedJuzCount > 0 ? 5 : 0
                  )}%`,
                }}
              />
            </div>
          </div>
        </PlayerHeader>

        {/* Sort Controls */}
        <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-black text-slate-800">Pilih Juz (1–30)</h2>
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onToggleSortOrder();
            }}
            className="btn-3d inline-flex items-center gap-1.5 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-sky-600" />
            <span>{profile.sortOrder === 'desc' ? 'Juz 30 → 1' : 'Juz 1 → 30'}</span>
          </button>
        </div>

        {/* 30 Juz Cards */}
        <main className="px-4 flex-1 flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {sortedJuzs.map((juz) => {
              const isEnabled = enabledSet.has(juz.juz);
              const isJuz30 = juz.juz === 30;
              const firstSeg = juz.segments[0];
              const firstSurah = firstSeg ? getSurah(firstSeg.surahId) : null;
              const startLabel = firstSurah
                ? `${firstSurah.nameSimple} ${firstSeg.fromVerse}`
                : juz.firstVerseKey;
              const prog = juzProgressStats.stats.get(juz.juz) || {
                completedSegs: 0,
                totalSegs: juz.segments.length,
                pct: 0,
                isDone: false,
              };

              return (
                <button
                  key={juz.juz}
                  type="button"
                  disabled={!isEnabled}
                  onClick={() => {
                    if (!isEnabled) return;
                    audioManager.playClick();
                    onSelectJuz(juz.juz);
                  }}
                  className={`w-full text-left rounded-2xl p-3 border-2 border-b-[5px] shadow-sm transition flex flex-col gap-2 ${
                    !isEnabled
                      ? 'bg-slate-100/85 border-slate-200 opacity-70 cursor-not-allowed'
                      : prog.isDone
                      ? 'btn-3d bg-emerald-50/95 border-emerald-300 hover:bg-white'
                      : isJuz30
                      ? 'btn-3d bg-white border-emerald-400 hover:bg-emerald-50/40 ring-2 ring-emerald-200/70'
                      : 'btn-3d bg-white/95 border-sky-200 hover:border-sky-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-base shrink-0 border-2 ${
                          !isEnabled
                            ? 'bg-slate-200 text-slate-500 border-slate-300'
                            : prog.isDone
                            ? 'bg-emerald-500 text-white border-emerald-600'
                            : isJuz30
                            ? 'bg-emerald-500 text-white border-emerald-600'
                            : 'bg-sky-100 text-sky-800 border-sky-200'
                        }`}
                      >
                        {isEnabled ? juz.juz : <Lock className="w-4 h-4" />}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-black text-slate-800 text-base">
                            Juz {juz.juz}
                          </span>
                          {isJuz30 && (
                            <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black px-2 py-0.5 rounded-full">
                              <Sparkles className="w-3 h-3 text-amber-500" />
                              Mulai di sini
                            </span>
                          )}
                          {!isEnabled && (
                            <span className="inline-flex items-center gap-1 bg-slate-200 text-slate-600 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                              Segera hadir
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-bold text-slate-500 truncate">
                          {startLabel} • {juz.segments.length} surat • {juz.versesCount} ayat
                        </p>
                      </div>
                    </div>

                    {isEnabled && (
                      <div className="shrink-0 text-right">
                        <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                          <BookOpen className="w-3 h-3" />
                          {prog.completedSegs}/{prog.totalSegs}
                        </span>
                      </div>
                    )}
                  </div>

                  {isEnabled && (
                    <div className="w-full h-2 bg-slate-200/90 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-500"
                        style={{ width: `${prog.pct}%` }}
                      />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-6 pb-6 flex justify-center">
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

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Lock,
  RotateCcw,
  Sparkles,
  BookOpen,
  Download,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { JUZS } from '../data/juzMeta.js';
import { getSurah } from '../data/quranIndex.js';
import { getJuzProgress } from '../data/progressHelper.js';
import { ENABLED_JUZ } from '../config.js';
import QuranService from '../services/QuranService.js';
import VerseCache from '../services/VerseCache.js';
import audioManager from '../services/AudioManager.js';
import { ConfirmResetModal } from './Modals.jsx';

export default function JuzList({
  profile,
  onSelectJuz,
  onBackToHub,
  onEditProfile,
  onToggleSfx,
  onToggleSortOrder,
  onResetProgress,
}) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [offlineJuzSet, setOfflineJuzSet] = useState(() => new Set());
  const [downloadingPct, setDownloadingPct] = useState({});
  const [downloadError, setDownloadError] = useState({});

  const enabledSet = useMemo(() => new Set(ENABLED_JUZ), []);

  const refreshOfflineStatus = useCallback(async () => {
    try {
      const [cachedPages, savedRanges] = await Promise.all([
        VerseCache.getCachedPages(),
        VerseCache.getAllJuzPageRanges(),
      ]);

      const ready = new Set();
      for (const juz of JUZS) {
        let range = savedRanges.get(juz.juz);
        if (!range && juz.segments.length > 0) {
          const firstSeg = juz.segments[0];
          const lastSeg = juz.segments[juz.segments.length - 1];
          const firstSurah = getSurah(firstSeg.surahId);
          const lastSurah = getSurah(lastSeg.surahId);
          if (
            firstSurah &&
            lastSurah &&
            firstSeg.fromVerse === 1 &&
            lastSeg.toVerse === lastSurah.versesCount
          ) {
            range = [firstSurah.pages[0], lastSurah.pages[1]];
          }
        }
        if (range) {
          const [startP, endP] = range;
          let allPresent = startP <= endP;
          for (let p = startP; p <= endP; p += 1) {
            if (!cachedPages.has(p)) {
              allPresent = false;
              break;
            }
          }
          if (allPresent) ready.add(juz.juz);
        }
      }
      setOfflineJuzSet(ready);
    } catch {
      // Ignore cache status errors
    }
  }, []);

  useEffect(() => {
    refreshOfflineStatus();
  }, [refreshOfflineStatus]);

  const handleDownloadJuz = async (juzNumber) => {
    if (downloadingPct[juzNumber] !== undefined) return;
    audioManager.playClick();
    setDownloadError((prev) => {
      const next = { ...prev };
      delete next[juzNumber];
      return next;
    });
    setDownloadingPct((prev) => ({ ...prev, [juzNumber]: 0 }));

    try {
      await QuranService.downloadJuzForOffline(juzNumber, (pct) => {
        setDownloadingPct((prev) => ({ ...prev, [juzNumber]: pct }));
      });
      await refreshOfflineStatus();
    } catch {
      setDownloadError((prev) => ({
        ...prev,
        [juzNumber]: 'Gagal mengunduh. Periksa koneksi internet.',
      }));
    } finally {
      setDownloadingPct((prev) => {
        const next = { ...prev };
        delete next[juzNumber];
        return next;
      });
    }
  };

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
      const prog = getJuzProgress(juz.juz, profile);
      if (prog.isComplete) completedJuzCount += 1;
      if (enabledSet.has(juz.juz)) {
        totalStars += prog.totalStars;
        maxStars += prog.maxStars;
      }
      stats.set(juz.juz, prog);
    }

    return { stats, completedJuzCount, totalStars, maxStars };
  }, [profile, enabledSet]);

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

        {/* Back & Sort Controls */}
        <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            {onBackToHub && (
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onBackToHub();
                }}
                className="btn-3d inline-flex items-center gap-1 bg-white hover:bg-sky-50 px-2.5 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Beranda</span>
              </button>
            )}
            <h2 className="text-base font-black text-slate-800">Pilih Juz (1–30)</h2>
          </div>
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
                doneStages: 0,
                totalStages: 1,
                pct: 0,
                isComplete: false,
              };
              const isOffline = offlineJuzSet.has(juz.juz);
              const dlPct = downloadingPct[juz.juz];
              const isDownloading = dlPct !== undefined;
              const errText = downloadError[juz.juz];

              return (
                <div
                  key={juz.juz}
                  className={`w-full rounded-2xl p-3 border-2 border-b-[5px] shadow-sm transition flex flex-col gap-2 ${
                    !isEnabled
                      ? 'bg-slate-100/85 border-slate-200 opacity-70'
                      : prog.isComplete
                      ? 'bg-emerald-50/95 border-emerald-300'
                      : isJuz30
                      ? 'bg-white border-emerald-400 ring-2 ring-emerald-200/70'
                      : 'bg-white/95 border-sky-200'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!isEnabled}
                    onClick={() => {
                      if (!isEnabled) return;
                      audioManager.playClick();
                      onSelectJuz(juz.juz);
                    }}
                    className={`w-full text-left flex flex-col gap-2 ${
                      isEnabled ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-base shrink-0 border-2 ${
                            !isEnabled
                              ? 'bg-slate-200 text-slate-500 border-slate-300'
                              : prog.isComplete || isJuz30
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
                            {startLabel} • {juz.segments.length} bagian • {juz.versesCount} ayat
                          </p>
                        </div>
                      </div>

                      {isEnabled && (
                        <div className="shrink-0 text-right">
                          <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <BookOpen className="w-3 h-3" />
                            {prog.doneStages}/{prog.totalStages}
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

                  {isEnabled && (
                    <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-100">
                      {errText ? (
                        <span className="text-[11px] font-bold text-rose-500 truncate">
                          {errText}
                        </span>
                      ) : (
                        <span className="text-[11px] font-bold text-slate-400">
                          {isOffline ? 'Siap dimainkan tanpa internet' : 'Simpan di perangkat'}
                        </span>
                      )}

                      {isOffline ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-700 bg-emerald-100/80 border border-emerald-200 px-2.5 py-1 rounded-xl shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Offline ✓
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isDownloading}
                          onClick={() => handleDownloadJuz(juz.juz)}
                          className="btn-3d inline-flex items-center gap-1 text-[11px] font-extrabold text-sky-800 bg-sky-50 hover:bg-sky-100 disabled:opacity-75 border border-sky-200 border-b-2 px-2.5 py-1 rounded-xl shrink-0"
                        >
                          {isDownloading ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-sky-600" />
                              <span>{dlPct}%</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3 h-3 text-sky-600" />
                              <span>Unduh untuk offline</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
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

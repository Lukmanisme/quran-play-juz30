import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Download,
  CheckCircle2,
  Loader2,
  Play,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { JUZS } from '../data/juzMeta.js';
import { getSurah } from '../data/quranIndex.js';
import { getJuzProgress, getSegmentProgress } from '../data/progressHelper.js';
import QuranService from '../services/QuranService.js';
import VerseCache from '../services/VerseCache.js';
import audioManager from '../services/AudioManager.js';

export default function JuzList({
  profile,
  onSelectJuz,
  onContinueSegment,
  onBackToHub,
  onEditProfile,
  onToggleSfx,
  onToggleSortOrder,
  onOpenSettings,
}) {
  const [offlineJuzSet, setOfflineJuzSet] = useState(() => new Set());
  const [downloadingPct, setDownloadingPct] = useState({});
  const [downloadError, setDownloadError] = useState({});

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
      // Abaikan error pemeriksaan cache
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
      totalStars += prog.totalStars;
      maxStars += prog.maxStars;
      stats.set(juz.juz, prog);
    }

    return { stats, completedJuzCount, totalStars, maxStars };
  }, [profile]);

  // Temukan bagian terakhir atau titik mulai yang direkomendasikan ("Lanjutkan: ...")
  const resumeTarget = useMemo(() => {
    const juzOrder = [...JUZS].sort((a, b) => b.juz - a.juz);
    for (const juzObj of juzOrder) {
      for (const seg of juzObj.segments) {
        const segProg = getSegmentProgress(seg, profile);
        if (segProg.doneStages > 0 && !segProg.isComplete) {
          const surah = getSurah(seg.surahId);
          return {
            juz: juzObj.juz,
            segment: {
              surahId: seg.surahId,
              fromVerse: seg.fromVerse,
              toVerse: seg.toVerse,
              juz: juzObj.juz,
            },
            label: `Lanjutkan: Juz ${juzObj.juz}, ${surah?.nameSimple || 'Surat'} bagian ${
              segProg.doneStages + 1
            }`,
          };
        }
      }
    }

    const juz30 = JUZS.find((j) => j.juz === 30) || JUZS[JUZS.length - 1];
    const firstSeg = juz30?.segments?.[0];
    const firstSurah = firstSeg ? getSurah(firstSeg.surahId) : null;
    return {
      juz: 30,
      segment: firstSeg
        ? {
            surahId: firstSeg.surahId,
            fromVerse: firstSeg.fromVerse,
            toVerse: firstSeg.toVerse,
            juz: 30,
          }
        : null,
      label: `Lanjutkan: Juz 30, ${firstSurah?.nameSimple || 'An-Naba'} bagian 1`,
    };
  }, [profile]);

  const overallPct = Math.round((juzProgressStats.completedJuzCount / JUZS.length) * 100);

  return (
    <AppShell>
      <div className="flex-1 flex flex-col pb-10">
        <PlayerHeader
          profile={profile}
          subtitle={`${juzProgressStats.totalStars} dari ${juzProgressStats.maxStars} bintang`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        >
          <div className="bg-halaman rounded-card p-3 border border-daun">
            <div className="flex items-center justify-between text-sm font-semibold mb-2">
              <span className="text-tinta">Progres Al-Qur&apos;an</span>
              <span className="text-sampul-gelap">
                {juzProgressStats.completedJuzCount}/30 juz selesai
              </span>
            </div>
            <div className="w-full h-3 bg-daun/60 rounded-chip overflow-hidden">
              <div
                className="h-full bg-sampul rounded-chip transition-all duration-300"
                style={{
                  width: `${Math.max(
                    overallPct,
                    juzProgressStats.completedJuzCount > 0 ? 4 : 0
                  )}%`,
                }}
              />
            </div>
          </div>
        </PlayerHeader>

        <main className="px-4 pt-4 flex-1 flex flex-col max-w-2xl w-full mx-auto space-y-4">
          {/* Kartu Lanjutkan */}
          {resumeTarget && (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                if (onContinueSegment && resumeTarget.segment) {
                  onContinueSegment(resumeTarget.segment);
                } else {
                  onSelectJuz(resumeTarget.juz);
                }
              }}
              className="w-full min-h-[60px] bg-daun/65 hover:bg-daun border-2 border-sampul rounded-card p-4 flex items-center justify-between gap-3 text-left transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-card bg-sampul text-white flex items-center justify-center shrink-0">
                  <Play className="w-5 h-5 fill-white" />
                </div>
                <div className="min-w-0">
                  <span className="block text-sm font-medium text-sampul-gelap">
                    Terakhir dipelajari
                  </span>
                  <span className="block text-base font-bold text-tinta truncate">
                    {resumeTarget.label}
                  </span>
                </div>
              </div>
              <span className="text-sm font-bold text-sampul-gelap shrink-0">
                Buka
              </span>
            </button>
          )}

          {/* Bar Kontrol Kembali & Urutan */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              {onBackToHub && (
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    onBackToHub();
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Beranda</span>
                </button>
              )}
              <h1 className="text-lg font-bold text-tinta">Daftar Juz (1–30)</h1>
            </div>

            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onToggleSortOrder();
              }}
              className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
            >
              <ArrowUpDown className="w-4 h-4 text-sampul shrink-0" />
              <span>
                {profile.sortOrder === 'desc' ? 'Urutan: 30 ke 1' : 'Urutan: 1 ke 30'}
              </span>
            </button>
          </div>

          {/* Daftar 30 Juz (divide-y divide-daun, semua terbuka) */}
          <div className="bg-white rounded-page border border-daun divide-y divide-daun overflow-hidden">
            {sortedJuzs.map((juz) => {
              const isJuz30 = juz.juz === 30;
              const firstSeg = juz.segments[0];
              const firstSurah = firstSeg ? getSurah(firstSeg.surahId) : null;
              const startLabel = firstSurah
                ? `${firstSurah.nameSimple} ayat ${firstSeg.fromVerse}`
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
                <div key={juz.juz} className="p-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onSelectJuz(juz.juz);
                    }}
                    className="w-full min-h-[56px] text-left flex flex-col gap-2.5 hover:opacity-90 transition"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-card flex items-center justify-center font-bold text-base shrink-0 ${
                            prog.isComplete || isJuz30
                              ? 'bg-sampul text-white'
                              : 'bg-daun text-sampul-gelap'
                          }`}
                        >
                          {juz.juz}
                        </div>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-tinta text-base">
                              Juz {juz.juz}
                            </span>
                            {isJuz30 && (
                              <span className="bg-emas/15 text-tinta border border-emas text-sm font-semibold px-2.5 py-0.5 rounded-chip">
                                Mulai dari sini
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-tinta/75 truncate">
                            {startLabel}, {juz.segments.length} bagian, {juz.versesCount} ayat
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sampul-gelap bg-daun/65 px-3 py-1 rounded-chip">
                          <BookOpen className="w-4 h-4 shrink-0" />
                          <span>
                            {prog.doneStages}/{prog.totalStages}
                          </span>
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-2 bg-halaman rounded-chip overflow-hidden border border-daun/70">
                      <div
                        className="h-full bg-sampul rounded-chip transition-all duration-300"
                        style={{ width: `${prog.pct}%` }}
                      />
                    </div>
                  </button>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    {errText ? (
                      <span className="text-sm font-medium text-koreksi">
                        {errText}
                      </span>
                    ) : (
                      <span className="text-sm text-tinta/70">
                        {isOffline
                          ? 'Siap dimainkan tanpa internet'
                          : 'Belum tersimpan lengkap di perangkat'}
                      </span>
                    )}

                    {isOffline ? (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-sampul-gelap bg-daun/60 px-3 py-1.5 rounded-chip shrink-0">
                        <CheckCircle2 className="w-4 h-4 text-sampul shrink-0" />
                        <span>Tersimpan offline</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isDownloading}
                        onClick={() => handleDownloadJuz(juz.juz)}
                        className="inline-flex items-center gap-1.5 min-h-[48px] text-sm font-semibold text-tinta bg-halaman hover:bg-daun/50 disabled:opacity-75 border border-daun px-3.5 rounded-card shrink-0 transition"
                      >
                        {isDownloading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-sampul" />
                            <span>Mengunduh {dlPct}%</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4 text-sampul" />
                            <span>Unduh untuk offline</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    </AppShell>
  );
}

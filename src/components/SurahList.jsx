import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Star,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { getSegmentsInJuz } from '../data/quranIndex.js';
import { getJuzProgress, getSegmentKey, getSegmentProgress } from '../data/progressHelper.js';
import { FALLBACK_SURAHS } from '../data/fallbackSurahs.js';
import QuranService from '../services/QuranService.js';
import audioManager from '../services/AudioManager.js';

export default function SurahList({
  juz,
  profile,
  onSelectSegment,
  onBackToJuzList,
  onEditProfile,
  onToggleSfx,
  onToggleSortOrder,
  onOpenSettings,
}) {
  const [cachedSegments, setCachedSegments] = useState(() => new Set());

  const segments = useMemo(() => getSegmentsInJuz(juz), [juz]);

  useEffect(() => {
    let active = true;
    Promise.all(
      segments.map(async (seg) => {
        const key = getSegmentKey(seg.surah.id, seg.fromVerse, seg.toVerse);
        const ok = await QuranService.isSegmentCached({
          surahId: seg.surah.id,
          fromVerse: seg.fromVerse,
          toVerse: seg.toVerse,
        });
        return ok ? key : null;
      })
    )
      .then((results) => {
        if (active) {
          setCachedSegments(new Set(results.filter(Boolean)));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [juz, segments, profile]);

  const sortedSegments = useMemo(() => {
    const list = [...segments];
    return profile.sortOrder === 'desc'
      ? list.sort((a, b) => b.surah.id - a.surah.id)
      : list.sort((a, b) => a.surah.id - b.surah.id);
  }, [segments, profile.sortOrder]);

  const juzProg = useMemo(() => getJuzProgress(juz, profile), [juz, profile]);

  const sortLabel = useMemo(() => {
    if (sortedSegments.length < 2) {
      return profile.sortOrder === 'desc' ? 'Urutan turun' : 'Urutan naik';
    }
    return `Urutan: ${sortedSegments[0].surah.nameSimple} ke ${
      sortedSegments[sortedSegments.length - 1].surah.nameSimple
    }`;
  }, [sortedSegments, profile.sortOrder]);

  return (
    <AppShell>
      <div className="flex-1 flex flex-col pb-10">
        <PlayerHeader
          profile={profile}
          subtitle={`${juzProg.totalStars} dari ${juzProg.maxStars} bintang`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        >
          <div className="bg-halaman rounded-card p-3 border border-daun">
            <div className="flex items-center justify-between text-sm font-semibold mb-2">
              <span className="text-tinta">Progres Juz {juz}</span>
              <span className="text-sampul-gelap">
                {juzProg.doneStages} dari {juzProg.totalStages} bagian selesai
              </span>
            </div>
            <div className="w-full h-3 bg-daun/60 rounded-chip overflow-hidden">
              <div
                className="h-full bg-sampul rounded-chip transition-all duration-300"
                style={{ width: `${Math.max(juzProg.pct, juzProg.doneStages > 0 ? 4 : 0)}%` }}
              />
            </div>
          </div>
        </PlayerHeader>

        <main className="px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 flex-1 flex flex-col max-w-7xl w-full mx-auto space-y-4">
          {/* Bar Kembali & Urutkan */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onBackToJuzList();
                }}
                className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Semua Juz</span>
              </button>
              <h1 className="text-lg font-bold text-tinta">
                Juz {juz} ({segments.length} bagian)
              </h1>
            </div>

            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onToggleSortOrder();
              }}
              className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta max-w-full transition"
            >
              <ArrowUpDown className="w-4 h-4 text-sampul shrink-0" />
              <span className="truncate">{sortLabel}</span>
            </button>
          </div>

          {/* Daftar Surat (1 kolom di HP, 2 kolom di tablet, 3 kolom di laptop) */}
          <div className="bg-white rounded-page border border-daun divide-y divide-daun md:divide-y-0 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-px md:bg-daun overflow-hidden">
            {sortedSegments.map((seg) => {
              const { surah, fromVerse, toVerse, isPartial } = seg;
              const segProg = getSegmentProgress(seg, profile);
              const segKey = getSegmentKey(surah.id, fromVerse, toVerse);
              const isCached = cachedSegments.has(segKey);
              const hasFallback = Boolean(FALLBACK_SURAHS[String(surah.id)]);

              return (
                <button
                  key={`${surah.id}:${fromVerse}-${toVerse}`}
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    onSelectSegment({
                      surahId: surah.id,
                      fromVerse,
                      toVerse,
                      juz,
                    });
                  }}
                  className={`w-full min-h-[72px] text-left p-4 flex items-center justify-between gap-3 transition ${
                    segProg.isComplete
                      ? 'bg-halaman hover:bg-daun/45'
                      : 'bg-white hover:bg-halaman'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-card flex items-center justify-center font-bold text-base shrink-0 ${
                        segProg.isComplete
                          ? 'bg-sampul text-white'
                          : 'bg-daun text-sampul-gelap'
                      }`}
                    >
                      {surah.id}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-tinta text-base truncate">
                          {surah.nameSimple}
                        </span>
                        {isCached ? (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-sampul-gelap">
                            <CheckCircle2 className="w-4 h-4 text-sampul shrink-0" />
                            <span className="hidden sm:inline">Tersimpan offline</span>
                          </span>
                        ) : hasFallback ? (
                          <span className="inline-flex items-center gap-1 text-sm font-medium text-tinta/65">
                            <WifiOff className="w-4 h-4 shrink-0" />
                            <span className="hidden sm:inline">Mode offline ringkas</span>
                          </span>
                        ) : null}
                      </div>

                      <p className="text-sm text-tinta/75 truncate">
                        {isPartial ? `Ayat ${fromVerse}–${toVerse}` : surah.meaningId}
                      </p>

                      <p className="text-sm font-semibold text-sampul-gelap">
                        {segProg.doneStages} dari {segProg.totalStages} bagian
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-2xl leading-normal text-sampul-gelap"
                    >
                      {surah.nameArabic}
                    </span>
                    <div className="flex items-center gap-1" aria-label={`${segProg.displayStars} bintang`}>
                      {[1, 2, 3].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx <= segProg.displayStars
                              ? 'text-emas fill-emas'
                              : 'text-daun fill-daun/35'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </main>
      </div>
    </AppShell>
  );
}

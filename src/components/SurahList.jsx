import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  RotateCcw,
  Star,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { getSegmentsInJuz } from '../data/quranIndex.js';
import { getJuzProgress, getSegmentKey, getSegmentProgress } from '../data/progressHelper.js';
import { FALLBACK_SURAHS } from '../data/fallbackSurahs.js';
import QuranService from '../services/QuranService.js';
import audioManager from '../services/AudioManager.js';
import { ConfirmResetModal } from './Modals.jsx';

export default function SurahList({
  juz,
  profile,
  onSelectSegment,
  onBackToJuzList,
  onEditProfile,
  onToggleSfx,
  onToggleSortOrder,
  onResetProgress,
}) {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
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
    if (sortedSegments.length < 2) return profile.sortOrder === 'desc' ? 'Turun' : 'Naik';
    return `${sortedSegments[0].surah.nameSimple} → ${
      sortedSegments[sortedSegments.length - 1].surah.nameSimple
    }`;
  }, [sortedSegments, profile.sortOrder]);

  return (
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col pb-8">
        <PlayerHeader
          profile={profile}
          subtitle={`★ ${juzProg.totalStars}/${juzProg.maxStars} Bintang`}
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        >
          <div className="bg-white/90 rounded-2xl p-2.5 border-2 border-sky-200 shadow-sm">
            <div className="flex items-center justify-between text-xs font-extrabold mb-1.5">
              <span className="text-slate-700">Progres Juz {juz}</span>
              <span className="text-emerald-600">
                {juzProg.doneStages}/{juzProg.totalStages} Stage Selesai
              </span>
            </div>
            <div className="w-full h-3.5 bg-slate-200 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.max(juzProg.pct, juzProg.doneStages > 0 ? 5 : 0)}%` }}
              />
            </div>
          </div>
        </PlayerHeader>

        {/* Back & Sort Controls */}
        <div className="px-4 pt-3 pb-2 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onBackToJuzList();
              }}
              className="btn-3d inline-flex items-center gap-1 bg-white hover:bg-sky-50 px-2.5 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Semua Juz</span>
            </button>
            <h2 className="text-base font-black text-slate-800">
              Juz {juz} • {segments.length} Bagian
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onToggleSortOrder();
            }}
            className="btn-3d inline-flex items-center gap-1.5 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm max-w-full"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-sky-600 shrink-0" />
            <span className="truncate">{sortLabel}</span>
          </button>
        </div>

        {/* Segment Cards */}
        <main className="px-4 flex-1 flex flex-col">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {sortedSegments.map((seg) => {
              const { surah, fromVerse, toVerse, isPartial } = seg;
              const segProg = getSegmentProgress(seg, profile);
              const segKey = getSegmentKey(surah.id, fromVerse, toVerse);
              const isCached = cachedSegments.has(segKey);
              const hasFallback = Boolean(FALLBACK_SURAHS[String(surah.id)]);
              const stageBadge = `${segProg.doneStages}/${segProg.totalStages} stage`;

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
                  className={`btn-3d w-full text-left rounded-2xl p-3 border-2 border-b-[5px] shadow-sm transition flex items-center justify-between gap-3 ${
                    segProg.isComplete
                      ? 'bg-emerald-50/95 border-emerald-300 hover:bg-white'
                      : segProg.doneStages > 0
                      ? 'bg-sky-50/90 border-sky-300 hover:bg-white'
                      : 'bg-white/95 border-sky-200 hover:border-sky-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 border-2 ${
                        segProg.isComplete
                          ? 'bg-emerald-500 text-white border-emerald-600'
                          : 'bg-sky-100 text-sky-800 border-sky-200'
                      }`}
                    >
                      {surah.id}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-slate-800 text-base truncate">
                          {surah.nameSimple}
                        </span>
                        {isCached ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-500 shrink-0"
                            title="Tersimpan offline"
                          />
                        ) : hasFallback ? (
                          <WifiOff
                            className="w-3 h-3 text-sky-400 shrink-0"
                            title="Tersedia fallback offline"
                          />
                        ) : null}
                      </div>
                      <p className="text-xs font-bold text-slate-500 truncate">
                        {isPartial
                          ? `Ayat ${fromVerse}–${toVerse}`
                          : surah.meaningId}{' '}
                        • {stageBadge}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end shrink-0">
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-xl leading-relaxed text-emerald-800"
                    >
                      {surah.nameArabic}
                    </span>
                    <div className="flex items-center gap-0.5 -mt-1">
                      {[1, 2, 3].map((idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx <= segProg.displayStars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-300 fill-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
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

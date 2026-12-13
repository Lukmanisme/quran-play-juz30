import React, { useEffect, useRef } from 'react';
import { BookOpen, Volume2 } from 'lucide-react';
import { toArabicIndic } from '../services/QuranService.js';
import audioManager from '../services/AudioManager.js';

export default function TranslationBoard({
  surah,
  verse,
  stageIndex,
  verseIndex,
  wordCursor,
  arabicSize = 28,
  ghostText,
  onToggleGhostText,
  lastHintIndex,
  recitingVerseNumber,
  onListenAyah,
  targetSlotRef,
  inFlightKeys,
}) {
  const activeRef = useRef(null);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
  }, [wordCursor, verse?.id]);

  if (!verse) return null;

  const isReciting = recitingVerseNumber === verse.verseNumber;

  return (
    <div className="flex-1 flex flex-col min-h-0 px-3 sm:px-5 pt-2 pb-2">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 px-1">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-tinta bg-daun px-3 py-1 rounded-chip truncate">
            <BookOpen className="w-4 h-4 text-sampul shrink-0" />
            <span>{surah.nameSimple}</span>
          </span>
          <span className="text-sm font-semibold text-tinta bg-daun px-3 py-1 rounded-chip">
            Ayat {verse.verseNumber}
          </span>
          <span className="text-sm font-semibold text-tinta bg-daun px-3 py-1 rounded-chip">
            Halaman {verse.pageNumber}
          </span>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={ghostText}
          onClick={() => {
            audioManager.playClick();
            onToggleGhostText();
          }}
          className="inline-flex items-center gap-2.5 min-h-[48px] px-3 py-1.5 rounded-card bg-white border border-daun text-sm font-medium text-tinta hover:bg-daun/35 transition"
        >
          <span>Tampilkan petunjuk teks</span>
          <span
            aria-hidden="true"
            className={`relative inline-flex items-center w-11 h-6 rounded-chip transition-colors ${
              ghostText ? 'bg-sampul' : 'bg-daun'
            }`}
          >
            <span
              className={`w-5 h-5 rounded-chip bg-white border border-tinta/15 transition-transform ${
                ghostText ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Konten Utama: Ayat Arab Utuh + Slot Terjemahan */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3">
        {/* Kartu Ayat Arab Utuh */}
        <div
          className={`rounded-page border-2 border-sampul p-2 transition-colors ${
            isReciting ? 'bg-daun' : 'bg-halaman'
          }`}
        >
          <div className="mushaf-paper rounded-card border-2 border-emas p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-chip border-2 border-emas bg-halaman font-quran text-base font-bold text-tinta">
                {toArabicIndic(verse.verseNumber)}
              </span>

              {onListenAyah && (
                <button
                  type="button"
                  onClick={() => onListenAyah(verse.verseNumber)}
                  className={`inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-chip border text-sm font-semibold transition ${
                    isReciting
                      ? 'bg-sampul text-white border-sampul'
                      : 'bg-white text-sampul-gelap border-daun hover:bg-daun/50'
                  }`}
                >
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isReciting ? 'Hentikan suara' : 'Dengarkan ayat'}
                  </span>
                </button>
              )}
            </div>

            <p
              dir="rtl"
              lang="ar"
              style={{ fontSize: `${arabicSize}px` }}
              className={`font-quran leading-[2.25] text-tinta text-center rounded-card p-2 transition-colors ${
                isReciting ? 'bg-daun text-sampul-gelap' : ''
              }`}
            >
              {verse.arabicFull}
            </p>
          </div>
        </div>

        {/* Kartu Slot Susun Terjemahan */}
        <div className="rounded-card bg-white border border-daun p-4">
          <p className="text-base font-bold text-tinta mb-3">
            Susun terjemahan bahasa Indonesia:
          </p>
          <div className="flex flex-wrap gap-2">
            {verse.translationWords.map((word, idx) => {
              const isSolved = idx < wordCursor;
              const isTarget = idx === wordCursor;
              const wasHinted = lastHintIndex === idx;
              const isFlying = inFlightKeys?.has(`tr:${stageIndex}:${verseIndex}:${idx}`);

              if (isSolved) {
                return (
                  <span
                    key={`${verse.id}-tr-${idx}`}
                    className={`inline-flex items-center px-3 py-1.5 rounded-card font-semibold text-base border transition-opacity ${
                      isFlying
                        ? 'opacity-0 border-transparent'
                        : wasHinted
                        ? 'bg-emas/15 border-emas text-tinta animate-pop-in'
                        : 'bg-daun/65 border-sampul/30 text-tinta animate-pop-in'
                    }`}
                  >
                    {word}
                  </span>
                );
              }

              if (isTarget) {
                return (
                  <span
                    key={`${verse.id}-tr-${idx}`}
                    ref={(el) => {
                      activeRef.current = el;
                      if (targetSlotRef) targetSlotRef.current = el;
                    }}
                    className="inline-flex items-center justify-center min-w-[76px] min-h-[44px] px-3 py-1.5 rounded-card bg-daun border-b-2 border-dotted border-sampul font-bold text-base text-tinta"
                  >
                    {ghostText ? (
                      <span className="text-tinta/35 select-none">{word}</span>
                    ) : (
                      <span className="text-sampul text-sm font-semibold">Isi di sini</span>
                    )}
                  </span>
                );
              }

              return (
                <span
                  key={`${verse.id}-tr-${idx}`}
                  className="inline-flex items-center justify-center min-w-[56px] min-h-[40px] px-3 py-1.5 border-b-2 border-dotted border-sampul/40 font-medium text-base text-tinta/30"
                >
                  {ghostText ? (
                    <span className="text-tinta/30 select-none">{word}</span>
                  ) : (
                    <span className="sr-only">Kata terjemahan kosong</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

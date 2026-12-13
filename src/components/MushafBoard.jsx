import React, { useEffect, useRef } from 'react';
import { Volume2 } from 'lucide-react';
import { toArabicIndic } from '../services/QuranService.js';
import audioManager from '../services/AudioManager.js';

function AyahOrnament({ verseNumber, isReciting }) {
  return (
    <span
      title={`Ayat ${verseNumber}`}
      className={`relative inline-flex items-center justify-center w-10 h-10 mx-1 shrink-0 transition-transform ${
        isReciting ? 'scale-105' : ''
      }`}
    >
      <svg
        viewBox="0 0 40 40"
        className="w-10 h-10"
        aria-hidden="true"
      >
        <circle
          cx="20"
          cy="20"
          r="17"
          fill={isReciting ? '#D3EBDF' : '#F6FAF7'}
          stroke="#B8862B"
          strokeWidth="2.5"
        />
        <circle
          cx="20"
          cy="20"
          r="13.5"
          fill="none"
          stroke="#B8862B"
          strokeWidth="1"
          strokeDasharray="2 2"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-quran text-base font-bold text-tinta leading-none">
        {toArabicIndic(verseNumber)}
      </span>
    </span>
  );
}

export default function MushafBoard({
  surah,
  stage,
  stageIndex,
  cursor,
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
  }, [cursor, stageIndex]);

  let runningIndex = 0;

  return (
    <div className="flex-1 flex flex-col min-h-0 px-3 sm:px-5 pt-1.5 pb-1.5">
      {/* Toolbar ringkas satu baris di atas mushaf */}
      <div className="flex items-center justify-between gap-2 mb-1.5 px-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm font-semibold text-tinta bg-daun px-2.5 py-1 rounded-chip whitespace-nowrap">
            Hal. {stage.pageNumber}
          </span>
          <span className="hidden min-[400px]:inline-flex text-sm font-semibold text-tinta bg-daun px-2.5 py-1 rounded-chip whitespace-nowrap">
            Ayat {stage.startVerse}–{stage.endVerse}
          </span>
          {recitingVerseNumber !== null && (
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-sampul-gelap bg-daun border border-sampul px-2.5 py-1 rounded-chip whitespace-nowrap">
              <Volume2 className="w-4 h-4 shrink-0" />
              <span>{recitingVerseNumber}</span>
            </span>
          )}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={ghostText}
          aria-label="Tampilkan petunjuk teks"
          onClick={() => {
            audioManager.playClick();
            onToggleGhostText();
          }}
          className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-[48px] px-2.5 sm:px-3 py-1 rounded-card bg-white border border-daun text-sm font-medium text-tinta hover:bg-daun/35 shrink-0 transition"
        >
          <span className="sm:hidden">Petunjuk</span>
          <span className="hidden sm:inline">Tampilkan petunjuk teks</span>
          <span
            aria-hidden="true"
            className={`relative inline-flex items-center w-10 h-5 rounded-chip transition-colors ${
              ghostText ? 'bg-sampul' : 'bg-daun'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-chip bg-white border border-tinta/15 transition-transform ${
                ghostText ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Halaman Mushaf (bingkai ganda sampul + emas di atas halaman gading) */}
      <div className="flex-1 min-h-0 overflow-y-auto rounded-page border-2 border-sampul bg-halaman p-1.5 sm:p-2.5">
        <div className="mushaf-paper min-h-full rounded-card border-2 border-emas p-3 sm:p-5 md:p-6">
          {/* Banner Hijau Nama Surat */}
          <div className="rounded-card bg-sampul text-white px-3.5 py-2 sm:py-2.5 mb-3 border border-emas flex items-center justify-between gap-3">
            <div className="text-left min-w-0">
              <span className="block text-sm font-medium text-white/90">
                Surat ke-{surah.id}
              </span>
              <span className="font-bold text-base sm:text-lg text-white truncate block">
                {surah.nameSimple}
              </span>
            </div>
            <span
              dir="rtl"
              lang="ar"
              className="font-quran text-xl sm:text-2xl leading-normal text-white shrink-0"
            >
              سُورَةُ {surah.nameArabic}
            </span>
          </div>

          {/* Basmalah pada bagian awal surat */}
          {stageIndex === 0 && surah.bismillahPre && (
            <div className="text-center pb-3 mb-4 border-b border-emas/40">
              <p
                dir="rtl"
                lang="ar"
                style={{ fontSize: `${arabicSize}px` }}
                className="font-quran leading-[2.2] text-sampul-gelap"
              >
                بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
              </p>
            </div>
          )}

          {/* Aliran Kata-kata Ayat RTL */}
          <div
            dir="rtl"
            lang="ar"
            className="flex flex-wrap items-center justify-start gap-x-2.5 gap-y-3.5 text-right"
          >
            {stage.verses.map((verse) => {
              const verseStart = runningIndex;
              runningIndex += verse.arabicWords.length;
              const isReciting = recitingVerseNumber === verse.verseNumber;
              const isVerseComplete = verseStart + verse.arabicWords.length <= cursor;

              return (
                <React.Fragment key={verse.id}>
                  {verse.arabicWords.map((word, wIdx) => {
                    const globalIdx = verseStart + wIdx;
                    const isSolved = globalIdx < cursor;
                    const isTarget = globalIdx === cursor;
                    const wasHinted = lastHintIndex === globalIdx;
                    const isFlying = inFlightKeys?.has(`mushaf:${stageIndex}:${globalIdx}`);

                    if (isSolved) {
                      return (
                        <span
                          key={`${verse.id}-${wIdx}`}
                          style={{ fontSize: `${arabicSize}px` }}
                          className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded-lg font-quran leading-[2.2] transition-colors duration-200 ${
                            isFlying
                              ? 'opacity-0'
                              : isReciting
                              ? 'bg-daun text-sampul-gelap'
                              : wasHinted
                              ? 'bg-emas/15 text-tinta animate-pop-in'
                              : 'text-tinta animate-pop-in'
                          }`}
                        >
                          {word}
                        </span>
                      );
                    }

                    if (isTarget) {
                      return (
                        <span
                          key={`${verse.id}-${wIdx}`}
                          ref={(el) => {
                            activeRef.current = el;
                            if (targetSlotRef) targetSlotRef.current = el;
                          }}
                          style={{ fontSize: `${arabicSize}px` }}
                          className="inline-flex items-end justify-center min-w-[68px] min-h-[48px] px-2.5 pb-1 rounded-lg bg-daun border-b-2 border-dotted border-sampul font-quran leading-[2.0]"
                        >
                          {ghostText ? (
                            <span className="text-tinta/30 select-none">{word}</span>
                          ) : (
                            <span className="text-sampul text-sm font-sans font-semibold pb-1">
                              Isi di sini
                            </span>
                          )}
                        </span>
                      );
                    }

                    return (
                      <span
                        key={`${verse.id}-${wIdx}`}
                        style={{ fontSize: `${arabicSize}px` }}
                        className="inline-flex items-end justify-center min-w-[54px] min-h-[44px] px-2 pb-1 border-b-2 border-dotted border-sampul/40 font-quran leading-[2.0]"
                      >
                        {ghostText ? (
                          <span className="text-tinta/25 select-none">{word}</span>
                        ) : (
                          <span className="sr-only">Kata berikutnya</span>
                        )}
                      </span>
                    );
                  })}

                  <AyahOrnament
                    verseNumber={verse.verseNumber}
                    isReciting={isReciting}
                  />

                  {isVerseComplete && onListenAyah && (
                    <button
                      type="button"
                      dir="ltr"
                      lang="id"
                      aria-label={
                        isReciting
                          ? `Hentikan suara ayat ${verse.verseNumber}`
                          : `Dengarkan ayat ${verse.verseNumber}`
                      }
                      title={
                        isReciting
                          ? `Hentikan ayat ${verse.verseNumber}`
                          : `Dengarkan ayat ${verse.verseNumber}`
                      }
                      onClick={() => onListenAyah(verse.verseNumber)}
                      className={`inline-flex items-center justify-center w-11 h-11 rounded-chip border transition shrink-0 ${
                        isReciting
                          ? 'bg-sampul text-white border-sampul'
                          : 'bg-white text-sampul border-daun hover:bg-daun/50'
                      }`}
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

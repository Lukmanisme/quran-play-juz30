import React from 'react';
import { Lightbulb, X } from 'lucide-react';

export default function WordBank({
  choices,
  mode,
  audienceMode = 'anak',
  hintsLeft,
  wrongChoiceId,
  highlightedHintId,
  disabled,
  dockedDesktop = false,
  gridRef,
  onSelectChoice,
  onUseHint,
}) {
  const isArabic = mode === 'mushaf';
  const isKids = audienceMode !== 'dewasa';

  return (
    <section
      aria-label="Pilihan kata"
      className={`bg-white border-t-2 border-daun rounded-t-page px-3.5 sm:px-6 pt-2.5 pb-3 shrink-0 ${
        dockedDesktop
          ? 'lg:border-t-0 lg:rounded-none lg:px-5 lg:py-5 lg:flex-1 lg:flex lg:flex-col lg:justify-center'
          : ''
      }`}
    >
      {/* Label + Tombol Bantuan */}
      <div className="flex items-center justify-between gap-2 mb-2 lg:mb-4">
        <span className="text-base font-bold text-tinta">
          Pilih kata berikutnya
        </span>

        <button
          type="button"
          disabled={disabled || hintsLeft <= 0}
          onClick={(e) => onUseHint(e.currentTarget)}
          title="Bantuan (tombol H)"
          className={`btn-3d inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[48px] px-3.5 rounded-card border-2 border-b-[4px] text-sm font-bold transition ${
            hintsLeft > 0 && !disabled
              ? 'bg-bantuan text-white border-bantuan hover:opacity-95'
              : 'bg-daun/40 border-daun text-tinta/45 cursor-not-allowed'
          }`}
        >
          <Lightbulb className="w-4 h-4 shrink-0" />
          <span>Bantuan ({hintsLeft})</span>
        </button>
      </div>

      {/* Pilihan Kata (4 besar untuk Anak, 6 ringkas untuk Dewasa) */}
      <div
        ref={gridRef}
        className={
          isKids
            ? 'grid grid-cols-2 gap-2.5 lg:gap-3'
            : `grid grid-cols-2 gap-2 lg:gap-2.5 ${dockedDesktop ? 'sm:grid-cols-3 lg:grid-cols-2' : 'sm:grid-cols-3'}`
        }
      >
        {choices.map((choice, idx) => {
          const isWrong = wrongChoiceId === choice.id;
          const isHinted = highlightedHintId === choice.id;

          return (
            <button
              key={choice.id}
              type="button"
              disabled={disabled}
              data-choice-text={choice.text}
              onClick={(e) => onSelectChoice(choice, e.currentTarget)}
              dir={isArabic ? 'rtl' : 'ltr'}
              lang={isArabic ? 'ar' : 'id'}
              aria-label={`Pilihan ${idx + 1}: ${choice.text}`}
              className={`btn-3d relative px-3 py-2 rounded-card border-2 border-b-[4px] flex items-center justify-center gap-2 text-center transition ${
                isKids ? 'min-h-[64px] lg:min-h-[76px]' : 'min-h-[52px] lg:min-h-[62px]'
              } ${
                isWrong
                  ? 'bg-koreksi/10 border-koreksi text-koreksi animate-shake'
                  : isHinted
                  ? 'bg-emas/15 border-emas text-tinta'
                  : 'bg-halaman hover:bg-daun/50 border-daun text-tinta'
              }`}
            >
              {isWrong && (
                <X
                  className="w-5 h-5 text-koreksi shrink-0"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              )}
              <span
                className={
                  isArabic
                    ? 'font-quran text-[26px] leading-[1.9] select-none'
                    : 'font-bold text-base leading-snug select-none break-words'
                }
              >
                {choice.text}
              </span>
            </button>
          );
        })}
      </div>

      {dockedDesktop && choices.length > 0 && (
        <p className="hidden lg:block text-sm text-tinta/65 mt-4 text-center">
          Pintasan keyboard: tombol 1–{choices.length} pilih kata, H untuk bantuan.
        </p>
      )}
    </section>
  );
}

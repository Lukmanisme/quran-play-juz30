import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Heart,
  Coins,
  RotateCcw,
  Flame,
  Loader2,
  WifiOff,
  BookOpenCheck,
  Languages,
  Volume2,
  VolumeX,
} from 'lucide-react';
import QuranService, {
  buildSurahStages,
  buildWordChoices,
} from '../services/QuranService.js';
import { getSurah } from '../data/quranIndex.js';
import audioManager from '../services/AudioManager.js';
import MushafBoard from './MushafBoard.jsx';
import TranslationBoard from './TranslationBoard.jsx';
import WordBank from './WordBank.jsx';
import { GameOverModal, LevelCompleteModal } from './Modals.jsx';

const MAX_LIVES = 5;
const MAX_HINTS = 3;
const FLIGHT_DURATION_MS = 280;

export default function Gameplay({
  profile,
  segment,
  startStageIndex = null,
  hasNextSegment,
  nextJuz,
  onToggleSfx,
  onExit,
  onRegisterSegmentStages,
  onCompleteStage,
  onNextSegment,
  onNextJuz,
}) {
  const surah = useMemo(() => getSurah(segment.surahId), [segment.surahId]);
  const isPartialSegment = useMemo(
    () =>
      Boolean(
        surah &&
          (Number(segment.fromVerse) !== 1 ||
            Number(segment.toVerse) !== surah.versesCount)
      ),
    [surah, segment.fromVerse, segment.toVerse]
  );

  const [mode, setMode] = useState('mushaf'); // 'mushaf' | 'translation'
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [surahData, setSurahData] = useState(null);

  const [stageIndex, setStageIndex] = useState(0);
  const [mushafCursor, setMushafCursor] = useState(0);
  const [trVerseIndex, setTrVerseIndex] = useState(0);
  const [trWordCursor, setTrWordCursor] = useState(0);

  const [lives, setLives] = useState(MAX_LIVES);
  const [score, setScore] = useState(0);
  const [sessionCoins, setSessionCoins] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(MAX_HINTS);
  const [ghostText, setGhostText] = useState(false);

  const [wrongChoiceId, setWrongChoiceId] = useState(null);
  const [lastHintIndex, setLastHintIndex] = useState(null);
  const [recitingVerseNumber, setRecitingVerseNumber] = useState(null);
  const [floatingPoints, setFloatingPoints] = useState(null);
  const [isFinishingStage, setIsFinishingStage] = useState(false);
  const [isWin, setIsWin] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [flyingWords, setFlyingWords] = useState([]);

  const targetSlotRef = useRef(null);
  const wordBankGridRef = useRef(null);
  const timersRef = useRef([]);
  const lastChoicesRef = useRef([]);
  const stageProgressRef = useRef(profile.stageProgress || {});
  const onRegisterRef = useRef(onRegisterSegmentStages);

  useEffect(() => {
    stageProgressRef.current = profile.stageProgress || {};
  }, [profile.stageProgress]);

  useEffect(() => {
    onRegisterRef.current = onRegisterSegmentStages;
  }, [onRegisterSegmentStages]);

  const registerTimer = useCallback((fn, delay) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, delay);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearFlyingState = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
    setFlyingWords([]);
    setIsFinishingStage(false);
  }, []);

  useEffect(() => {
    return () => {
      audioManager.stopMurottal();
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!profile.sfxEnabled) {
      setRecitingVerseNumber(null);
    }
  }, [profile.sfxEnabled]);

  const resetStageState = useCallback(
    (targetIdx) => {
      audioManager.stopMurottal();
      clearFlyingState();
      setRecitingVerseNumber(null);
      if (typeof targetIdx === 'number') {
        setStageIndex(targetIdx);
      }
      setMushafCursor(0);
      setTrVerseIndex(0);
      setTrWordCursor(0);
      setLives(MAX_LIVES);
      setScore(0);
      setSessionCoins(0);
      setCombo(0);
      setHintsLeft(MAX_HINTS);
      setWrongChoiceId(null);
      setLastHintIndex(null);
      setFloatingPoints(null);
      setIsWin(false);
      setIsGameOver(false);
    },
    [clearFlyingState]
  );

  const loadSegmentContent = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await QuranService.fetchSegment(segment);
      const computedStages = buildSurahStages(data.verses || [], 10);
      onRegisterRef.current?.(
        segment,
        computedStages.map((s) => s.stageId)
      );

      let initialIdx = 0;
      if (
        typeof startStageIndex === 'number' &&
        startStageIndex >= 0 &&
        startStageIndex < computedStages.length
      ) {
        initialIdx = startStageIndex;
      } else {
        const progressMap = stageProgressRef.current;
        const firstIncomplete = computedStages.findIndex(
          (s) => (progressMap?.[s.stageId]?.stars || 0) === 0
        );
        initialIdx = firstIncomplete !== -1 ? firstIncomplete : 0;
      }

      setSurahData(data);
      resetStageState(initialIdx);
    } catch (err) {
      setLoadError(err?.message || 'Gagal memuat data surat.');
    } finally {
      setLoading(false);
    }
  }, [segment, startStageIndex, resetStageState]);

  useEffect(() => {
    loadSegmentContent();
  }, [loadSegmentContent]);

  const stages = useMemo(() => {
    if (!surahData?.verses) return [];
    return buildSurahStages(surahData.verses, 10);
  }, [surahData]);

  const currentStage = stages[stageIndex] || null;

  // Pool kata pengecoh dari stage aktif + 1 stage tetangga sebelum & sesudah
  const nearbyArabicWords = useMemo(() => {
    if (!stages.length) return [];
    const from = Math.max(0, stageIndex - 1);
    const to = Math.min(stages.length, stageIndex + 2);
    return stages
      .slice(from, to)
      .flatMap((st) => st.verses.flatMap((v) => v.arabicWords));
  }, [stages, stageIndex]);

  const nearbyTranslationWords = useMemo(() => {
    if (!stages.length) return [];
    const from = Math.max(0, stageIndex - 1);
    const to = Math.min(stages.length, stageIndex + 2);
    return stages
      .slice(from, to)
      .flatMap((st) => st.verses.flatMap((v) => v.translationWords));
  }, [stages, stageIndex]);

  const stageArabicItems = useMemo(() => {
    if (!currentStage) return [];
    return currentStage.verses.flatMap((v) =>
      v.arabicWords.map((word, idx) => ({
        word,
        audioUrl: v.arabicWordAudios?.[idx] || null,
        verseNumber: v.verseNumber,
        isLastInVerse: idx === v.arabicWords.length - 1,
      }))
    );
  }, [currentStage]);

  const currentTrVerse = currentStage?.verses?.[trVerseIndex] || null;

  const targetWord = useMemo(() => {
    if (!currentStage) return null;
    if (mode === 'mushaf') {
      return stageArabicItems[mushafCursor]?.word ?? null;
    }
    return currentTrVerse?.translationWords?.[trWordCursor] ?? null;
  }, [mode, currentStage, stageArabicItems, mushafCursor, currentTrVerse, trWordCursor]);

  const choices = useMemo(() => {
    if (!targetWord) return isFinishingStage ? lastChoicesRef.current : [];
    const pool = mode === 'mushaf' ? nearbyArabicWords : nearbyTranslationWords;
    const nextChoices = buildWordChoices(targetWord, pool, mode);
    lastChoicesRef.current = nextChoices;
    return nextChoices;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    targetWord,
    isFinishingStage,
    mode,
    stageIndex,
    mushafCursor,
    trVerseIndex,
    trWordCursor,
    nearbyArabicWords,
    nearbyTranslationWords,
  ]);

  const triggerFloatingScore = (points, currentCombo) => {
    setFloatingPoints({
      id: Date.now() + Math.random(),
      points,
      combo: currentCombo,
    });
  };

  const finishStage = useCallback(
    (finalScore, finalLives, currentSessionCoins, { skipWinSfx = false } = {}) => {
      if (!currentStage) return;
      const stars = finalLives >= 5 ? 3 : finalLives >= 3 ? 2 : 1;
      const bonusCoins = stars * 15 + Math.floor(finalScore / 20);
      const totalEarned = currentSessionCoins + bonusCoins;

      setIsWin(true);
      if (!skipWinSfx) {
        if (stageIndex + 1 < stages.length) {
          audioManager.playStageClear();
        } else {
          audioManager.playWin();
        }
      }
      onCompleteStage?.({
        stageId: currentStage.stageId,
        surahId: surah.id,
        juz: segment.juz,
        stars,
        score: finalScore,
        earnedCoins: totalEarned,
        mode,
      });
    },
    [currentStage, stageIndex, stages.length, surah.id, segment.juz, mode, onCompleteStage]
  );

  const inFlightKeys = useMemo(
    () => new Set(flyingWords.map((item) => item.slotKey)),
    [flyingWords]
  );

  const launchFlyingWord = useCallback(
    ({ slotKey, text, isArabic, isHint, sourceEl }) => {
      const targetEl = targetSlotRef.current;
      if (!sourceEl || !targetEl || !text) return false;

      const from = sourceEl.getBoundingClientRect();
      const to = targetEl.getBoundingClientRect();
      if (!from.width || !from.height || !to.width || !to.height) return false;

      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      const scale = Math.min(1.05, Math.max(0.68, to.height / from.height));
      const flightId = `${slotKey}-${Date.now()}-${Math.random()}`;

      setFlyingWords((prev) => [
        ...prev,
        {
          id: flightId,
          slotKey,
          text,
          isArabic,
          isHint,
          from: {
            left: from.left,
            top: from.top,
            width: from.width,
            height: from.height,
          },
          dx,
          dy,
          scale,
          launched: false,
        },
      ]);

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlyingWords((prev) =>
            prev.map((item) =>
              item.id === flightId ? { ...item, launched: true } : item
            )
          );
        });
      });

      registerTimer(() => {
        setFlyingWords((prev) => prev.filter((item) => item.id !== flightId));
      }, FLIGHT_DURATION_MS);

      return true;
    },
    [registerTimer]
  );

  const advanceCorrectStep = useCallback(
    (isHint = false, sourceEl = null) => {
      const nextCombo = isHint ? combo : combo + 1;
      const gained = isHint
        ? 5
        : nextCombo >= 10
        ? 20
        : nextCombo >= 5
        ? 15
        : 10;
      const coinGain = isHint ? 0 : 1;

      const nextScore = score + gained;
      const nextSessionCoins = sessionCoins + coinGain;

      setScore(nextScore);
      setSessionCoins(nextSessionCoins);
      setCombo(nextCombo);
      triggerFloatingScore(gained, isHint ? 0 : nextCombo);
      setLastHintIndex(isHint ? (mode === 'mushaf' ? mushafCursor : trWordCursor) : null);

      if (mode === 'mushaf') {
        const currentItem = stageArabicItems[mushafCursor];
        const didFly = launchFlyingWord({
          slotKey: `mushaf:${stageIndex}:${mushafCursor}`,
          text: currentItem?.word || targetWord,
          isArabic: true,
          isHint,
          sourceEl,
        });

        if (currentItem?.isLastInVerse) {
          const verseNum = currentItem.verseNumber;
          setRecitingVerseNumber(verseNum);
          audioManager.playAyahAudio(surah.id, verseNum, {
            onEnded: () =>
              setRecitingVerseNumber((prev) => (prev === verseNum ? null : prev)),
          });
        } else {
          setRecitingVerseNumber(null);
          audioManager.playWordAudio(currentItem?.audioUrl);
        }

        const nextCursor = mushafCursor + 1;
        setMushafCursor(nextCursor);
        if (nextCursor >= stageArabicItems.length) {
          const completeDelay = didFly ? FLIGHT_DURATION_MS : 0;
          setIsFinishingStage(true);
          registerTimer(() => {
            setIsFinishingStage(false);
            finishStage(nextScore, lives, nextSessionCoins, {
              skipWinSfx: Boolean(currentItem?.isLastInVerse),
            });
          }, completeDelay);
        }
      } else {
        const wordsLen = currentTrVerse?.translationWords?.length || 0;
        const nextWordCursor = trWordCursor + 1;
        const isLastWordInVerse = nextWordCursor >= wordsLen;
        const didFly = launchFlyingWord({
          slotKey: `tr:${stageIndex}:${trVerseIndex}:${trWordCursor}`,
          text: currentTrVerse?.translationWords?.[trWordCursor] || targetWord,
          isArabic: false,
          isHint,
          sourceEl,
        });

        if (isLastWordInVerse && currentTrVerse?.verseNumber) {
          const verseNum = currentTrVerse.verseNumber;
          setRecitingVerseNumber(verseNum);
          audioManager.playAyahAudio(surah.id, verseNum, {
            onEnded: () =>
              setRecitingVerseNumber((prev) => (prev === verseNum ? null : prev)),
          });
        } else {
          setRecitingVerseNumber(null);
          audioManager.stopMurottal();
          audioManager.playCorrect();
        }

        if (nextWordCursor < wordsLen) {
          setTrWordCursor(nextWordCursor);
        } else if (trVerseIndex + 1 < (currentStage?.verses?.length || 0)) {
          setTrWordCursor(nextWordCursor);
          const verseDelay = didFly ? FLIGHT_DURATION_MS : 0;
          setIsFinishingStage(true);
          registerTimer(() => {
            setIsFinishingStage(false);
            setTrVerseIndex((idx) => idx + 1);
            setTrWordCursor(0);
            setLastHintIndex(null);
          }, verseDelay);
        } else {
          setTrWordCursor(nextWordCursor);
          const completeDelay = didFly ? FLIGHT_DURATION_MS : 0;
          setIsFinishingStage(true);
          registerTimer(() => {
            setIsFinishingStage(false);
            finishStage(nextScore, lives, nextSessionCoins, {
              skipWinSfx: Boolean(isLastWordInVerse),
            });
          }, completeDelay);
        }
      }
    },
    [
      combo,
      score,
      sessionCoins,
      mode,
      mushafCursor,
      trWordCursor,
      stageArabicItems,
      targetWord,
      surah.id,
      stageIndex,
      currentTrVerse,
      trVerseIndex,
      currentStage,
      lives,
      finishStage,
      launchFlyingWord,
      registerTimer,
    ]
  );

  const handleSelectChoice = (choice, sourceEl) => {
    if (isWin || isGameOver || isFinishingStage || !targetWord) return;

    if (choice.text === targetWord) {
      advanceCorrectStep(false, sourceEl);
    } else {
      // Hening saat salah: cukup animasi getar merah tanpa SFX
      setCombo(0);
      setWrongChoiceId(choice.id);
      setTimeout(() => {
        setWrongChoiceId((prev) => (prev === choice.id ? null : prev));
      }, 420);

      const nextLives = lives - 1;
      setLives(nextLives);
      if (nextLives <= 0) {
        audioManager.stopMurottal();
        setRecitingVerseNumber(null);
        audioManager.playGameOver();
        setIsGameOver(true);
      }
    }
  };

  const handleUseHint = (hintBtnEl) => {
    if (hintsLeft <= 0 || isWin || isGameOver || isFinishingStage || !targetWord) {
      return;
    }
    const buttons = wordBankGridRef.current?.querySelectorAll('[data-choice-text]') || [];
    const matchedBtn =
      Array.from(buttons).find((el) => el.dataset.choiceText === targetWord) || hintBtnEl;
    setHintsLeft((h) => h - 1);
    advanceCorrectStep(true, matchedBtn);
  };

  const handleNextStage = () => {
    if (stageIndex + 1 >= stages.length) return;
    resetStageState(stageIndex + 1);
  };

  const handleToggleMode = (nextMode) => {
    if (nextMode === mode) return;
    audioManager.playClick();
    setMode(nextMode);
    resetStageState(stageIndex);
  };

  const handleExit = () => {
    audioManager.stopMurottal();
    setRecitingVerseNumber(null);
    audioManager.playClick();
    onExit();
  };

  const earnedStars = lives >= 5 ? 3 : lives >= 3 ? 2 : 1;
  const totalBonusPreview = earnedStars * 15 + Math.floor(score / 20) + sessionCoins;

  const progressLabel = useMemo(() => {
    if (!stages.length || !currentStage) return '';
    if (mode === 'mushaf') {
      return `Stage ${stageIndex + 1}/${stages.length} • Hal. ${currentStage.pageNumber} (Ayat ${currentStage.startVerse}–${currentStage.endVerse})`;
    }
    const verse = currentTrVerse || currentStage.verses[0];
    return `Stage ${stageIndex + 1}/${stages.length} • Ayat ${verse?.verseNumber}`;
  }, [stages.length, currentStage, mode, stageIndex, currentTrVerse]);

  return (
    <div className="min-h-[100dvh] w-full bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-50 flex justify-center md:py-3 md:px-4">
      <div className="relative w-full max-w-4xl h-[100dvh] md:h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden bg-sky-50/70 shadow-xl md:rounded-3xl md:border-2 md:border-sky-200/90">
        {/* Top Header */}
        <header className="px-3 pt-3 pb-2 bg-white/95 border-b-2 border-sky-200 shadow-sm shrink-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <button
              type="button"
              onClick={handleExit}
              aria-label="Keluar ke daftar surat"
              className="btn-3d w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 border-b-4 flex items-center justify-center text-slate-600 shrink-0"
            >
              <X className="w-5 h-5" strokeWidth={2.5} />
            </button>

            <div className="text-center min-w-0 flex-1">
              <div className="flex items-center justify-center gap-1.5">
                <span className="font-black text-slate-800 text-sm sm:text-base truncate">
                  {surah.nameSimple}
                </span>
                <span dir="rtl" lang="ar" className="font-arabic text-lg text-emerald-700 leading-none">
                  {surah.nameArabic}
                </span>
              </div>
              {progressLabel && (
                <p className="text-[11px] font-extrabold text-sky-700 truncate">
                  {progressLabel}
                </p>
              )}
            </div>

            <div className="inline-flex bg-sky-100 p-0.5 rounded-xl border border-sky-200 shrink-0">
              <button
                type="button"
                onClick={() => handleToggleMode('mushaf')}
                title="Mode Susun Ayat (Mushaf)"
                className={`px-2 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 transition ${
                  mode === 'mushaf'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-sky-800 hover:bg-white/60'
                }`}
              >
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span className="hidden min-[380px]:inline">Ayat</span>
              </button>
              <button
                type="button"
                onClick={() => handleToggleMode('translation')}
                title="Mode Susun Terjemahan"
                className={`px-2 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 transition ${
                  mode === 'translation'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-sky-800 hover:bg-white/60'
                }`}
              >
                <Languages className="w-3.5 h-3.5" />
                <span className="hidden min-[380px]:inline">Arti</span>
              </button>
            </div>
          </div>

          {/* Status Bar */}
          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
            <div className="flex items-center gap-0.5" aria-label={`Nyawa tersisa ${lives}`}>
              {Array.from({ length: MAX_LIVES }, (_, idx) => {
                const alive = idx < lives;
                return (
                  <Heart
                    key={idx}
                    className={`w-5 h-5 transition-all ${
                      alive
                        ? 'text-rose-500 fill-rose-500 scale-100'
                        : 'text-slate-300 fill-slate-200 scale-90'
                    }`}
                  />
                );
              })}
            </div>

            <div className="relative flex items-center gap-1.5">
              <div className="inline-flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                <span className="text-[11px] font-extrabold text-emerald-700">Skor</span>
                <span className="text-xs font-black text-emerald-900">{score}</span>
              </div>

              <div className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span className="text-xs font-black text-amber-800">
                  {(profile.coins || 0) + sessionCoins}
                </span>
              </div>

              {floatingPoints && (
                <span
                  key={floatingPoints.id}
                  className="pointer-events-none absolute -top-5 right-6 text-xs font-black text-emerald-600 bg-white/95 px-2 py-0.5 rounded-full shadow border border-emerald-200 animate-float-up"
                >
                  +{floatingPoints.points}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {stages.length > 1 && (
                <select
                  aria-label="Pilih stage"
                  value={stageIndex}
                  onChange={(e) => {
                    audioManager.playClick();
                    resetStageState(Number(e.target.value));
                  }}
                  className="bg-sky-50 border border-sky-300 rounded-xl px-2 py-1 text-[11px] font-extrabold text-sky-900 focus:outline-none focus:border-emerald-400"
                >
                  {stages.map((st, idx) => {
                    const done = (profile.stageProgress?.[st.stageId]?.stars || 0) > 0;
                    return (
                      <option key={st.stageId} value={idx}>
                        {done ? '✓ ' : ''}Stg {idx + 1} ({st.startVerse}–{st.endVerse})
                      </option>
                    );
                  })}
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  onToggleSfx?.();
                  audioManager.playClick();
                }}
                aria-label={profile.sfxEnabled ? 'Matikan suara' : 'Nyalakan suara'}
                title={profile.sfxEnabled ? 'Suara Aktif' : 'Suara Mati'}
                className="btn-3d p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 border-b-2 text-slate-700"
              >
                {profile.sfxEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  resetStageState(stageIndex);
                }}
                title="Ulangi stage ini dari awal"
                className="btn-3d inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 border-b-2 text-[11px] font-extrabold text-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </header>

        {/* Banner Fallback Parsial atau Combo Badge */}
        {(surahData?.isPartialFallback || combo >= 5) && (
          <div className="px-3 pt-1.5 flex items-center justify-between gap-2 shrink-0">
            {surahData?.isPartialFallback ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2.5 py-0.5 rounded-full">
                <WifiOff className="w-3 h-3" />
                Mode Offline (Ayat 1–10)
              </span>
            ) : (
              <span />
            )}

            {combo >= 5 && (
              <span className="inline-flex items-center gap-1 text-xs font-black text-white bg-gradient-to-r from-orange-500 to-rose-500 px-3 py-0.5 rounded-full shadow animate-pop-in">
                <Flame className="w-3.5 h-3.5 fill-amber-200 text-amber-200" />
                Combo x{combo}! 🔥
              </span>
            )}
          </div>
        )}

        {/* Area Permainan Tengah */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 className="w-10 h-10 text-emerald-500 animate-spin mb-3" />
            <p className="font-black text-slate-700">Memuat {surah.nameSimple}...</p>
            <p className="text-xs font-bold text-slate-500 mt-1">
              Menyiapkan ayat per kata &amp; terjemahan Kemenag RI
            </p>
          </div>
        ) : loadError ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-500 flex items-center justify-center mb-3">
              <WifiOff className="w-7 h-7" />
            </div>
            <p className="font-black text-slate-800 mb-1">Ups, Gagal Memuat Surat</p>
            <p className="text-xs font-bold text-slate-500 mb-5 max-w-[280px]">{loadError}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={loadSegmentContent}
                className="btn-3d px-4 py-2.5 rounded-2xl bg-emerald-500 text-white font-black text-sm border-2 border-emerald-600 border-b-4"
              >
                Coba Lagi
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="btn-3d px-4 py-2.5 rounded-2xl bg-white text-slate-700 font-extrabold text-sm border-2 border-slate-300 border-b-4"
              >
                Kembali
              </button>
            </div>
          </div>
        ) : currentStage ? (
          <>
            {mode === 'mushaf' ? (
              <MushafBoard
                surah={surah}
                stage={currentStage}
                stageIndex={stageIndex}
                cursor={mushafCursor}
                ghostText={ghostText}
                onToggleGhostText={() => setGhostText((g) => !g)}
                lastHintIndex={lastHintIndex}
                recitingVerseNumber={recitingVerseNumber}
                targetSlotRef={targetSlotRef}
                inFlightKeys={inFlightKeys}
              />
            ) : (
              <TranslationBoard
                surah={surah}
                verse={currentTrVerse}
                stageIndex={stageIndex}
                verseIndex={trVerseIndex}
                wordCursor={trWordCursor}
                ghostText={ghostText}
                onToggleGhostText={() => setGhostText((g) => !g)}
                lastHintIndex={lastHintIndex}
                recitingVerseNumber={recitingVerseNumber}
                targetSlotRef={targetSlotRef}
                inFlightKeys={inFlightKeys}
              />
            )}

            <WordBank
              choices={choices}
              mode={mode}
              hintsLeft={hintsLeft}
              wrongChoiceId={wrongChoiceId}
              highlightedHintId={null}
              disabled={isWin || isGameOver || isFinishingStage}
              gridRef={wordBankGridRef}
              onSelectChoice={handleSelectChoice}
              onUseHint={handleUseHint}
            />
          </>
        ) : null}

        {/* Popup Stage / Level Selesai */}
        {isWin && currentStage && (
          <LevelCompleteModal
            profile={profile}
            surah={surah}
            stageInfo={{
              stageNumber: stageIndex + 1,
              totalStages: stages.length,
              startVerse: currentStage.startVerse,
              endVerse: currentStage.endVerse,
            }}
            isPartialSegment={isPartialSegment}
            segmentRange={{
              fromVerse: segment.fromVerse,
              toVerse: segment.toVerse,
            }}
            stars={earnedStars}
            score={score}
            earnedCoins={totalBonusPreview}
            hasNextStage={stageIndex + 1 < stages.length}
            hasNextSurah={hasNextSegment}
            nextJuz={nextJuz}
            onNextStage={handleNextStage}
            onNextSurah={() => {
              audioManager.stopMurottal();
              setRecitingVerseNumber(null);
              onNextSegment?.();
            }}
            onNextJuz={() => {
              audioManager.stopMurottal();
              setRecitingVerseNumber(null);
              onNextJuz?.();
            }}
            onReplay={() => resetStageState(stageIndex)}
            onBackToList={handleExit}
          />
        )}

        {/* Popup Game Over */}
        {isGameOver && (
          <GameOverModal
            profile={profile}
            surah={surah}
            stageInfo={
              currentStage
                ? {
                    stageNumber: stageIndex + 1,
                    startVerse: currentStage.startVerse,
                    endVerse: currentStage.endVerse,
                  }
                : null
            }
            onReplay={() => resetStageState(stageIndex)}
            onBackToList={handleExit}
          />
        )}

        {/* Flying Word Overlay */}
        {flyingWords.length > 0 && (
          <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
            {flyingWords.map((flight) => (
              <div
                key={flight.id}
                dir={flight.isArabic ? 'rtl' : 'ltr'}
                lang={flight.isArabic ? 'ar' : 'id'}
                style={{
                  left: flight.from.left,
                  top: flight.from.top,
                  width: flight.from.width,
                  height: flight.from.height,
                  transform: flight.launched
                    ? `translate3d(${flight.dx}px, ${flight.dy}px, 0) scale(${flight.scale})`
                    : 'translate3d(0px, 0px, 0) scale(1)',
                  opacity: flight.launched ? 0.92 : 1,
                  transition: `transform ${FLIGHT_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${FLIGHT_DURATION_MS}ms ease`,
                }}
                className={`fixed rounded-2xl border-2 border-b-[5px] px-3 py-1.5 flex items-center justify-center text-center shadow-lg ${
                  flight.isHint
                    ? 'bg-amber-100 border-amber-400 text-amber-900'
                    : 'bg-emerald-50 border-emerald-400 text-emerald-900'
                }`}
              >
                <span
                  className={
                    flight.isArabic
                      ? 'font-arabic text-[22px] sm:text-[24px] leading-[1.9] select-none'
                      : 'font-extrabold text-sm leading-snug select-none break-words'
                  }
                >
                  {flight.text}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

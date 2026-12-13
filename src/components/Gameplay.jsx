import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  RotateCcw,
  Loader2,
  WifiOff,
  BookOpenCheck,
  Languages,
  Settings,
} from 'lucide-react';
import QuranService, {
  buildSurahStages,
  buildWordChoices,
} from '../services/QuranService.js';
import { getSurah } from '../data/quranIndex.js';
import audioManager from '../services/AudioManager.js';
import AvatarBot from './AvatarBot.jsx';
import MushafBoard from './MushafBoard.jsx';
import TranslationBoard from './TranslationBoard.jsx';
import WordBank from './WordBank.jsx';
import { GameOverModal, LevelCompleteModal } from './Modals.jsx';

const MAX_LIVES = 5;
const MAX_HINTS = 3;
const FLIGHT_DURATION_MS = 260;

export default function Gameplay({
  profile,
  segment,
  startStageIndex = null,
  hasNextSegment,
  nextJuz,
  onOpenSettings,
  onExit,
  onRegisterSegmentStages,
  onCompleteStage,
  onRecordMurajaahAyahs,
  onNextSegment,
  onNextJuz,
}) {
  const audienceMode = profile?.audienceMode === 'dewasa' ? 'dewasa' : 'anak';
  const arabicSize = profile?.arabicSize || (audienceMode === 'anak' ? 32 : 28);
  const choiceCount = audienceMode === 'dewasa' ? 6 : 4;
  const reduceMotion = Boolean(profile?.reduceMotion);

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
  const [isFinishingStage, setIsFinishingStage] = useState(false);
  const [isWin, setIsWin] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [flyingWords, setFlyingWords] = useState([]);
  const [botNote, setBotNote] = useState('Pilih kata yang tepat untuk menyusun ayat.');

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
      setIsWin(false);
      setIsGameOver(false);
      setBotNote('Pilih kata yang tepat untuk menyusun ayat.');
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
    const nextChoices = buildWordChoices(targetWord, pool, mode, choiceCount);
    lastChoicesRef.current = nextChoices;
    return nextChoices;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    targetWord,
    isFinishingStage,
    mode,
    choiceCount,
    stageIndex,
    mushafCursor,
    trVerseIndex,
    trWordCursor,
    nearbyArabicWords,
    nearbyTranslationWords,
  ]);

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
      onRecordMurajaahAyahs?.(currentStage.verses?.length || 0);
    },
    [
      currentStage,
      stageIndex,
      stages.length,
      surah.id,
      segment.juz,
      mode,
      onCompleteStage,
      onRecordMurajaahAyahs,
    ]
  );

  const inFlightKeys = useMemo(
    () => new Set(flyingWords.map((item) => item.slotKey)),
    [flyingWords]
  );

  const launchFlyingWord = useCallback(
    ({ slotKey, text, isArabic, isHint, sourceEl }) => {
      if (reduceMotion) return false;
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
    [registerTimer, reduceMotion]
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
      setLastHintIndex(isHint ? (mode === 'mushaf' ? mushafCursor : trWordCursor) : null);
      if (audienceMode === 'anak') {
        setBotNote(
          isHint
            ? 'Bagus, kita lanjut ke kata berikutnya!'
            : nextCombo >= 3
            ? 'Hebat! Teruskan hafalanmu!'
            : 'Tepat sekali, lanjut!'
        );
      }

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
      audienceMode,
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

  const handleSelectChoice = useCallback(
    (choice, sourceEl) => {
      if (isWin || isGameOver || isFinishingStage || !targetWord) return;

      if (choice.text === targetWord) {
        advanceCorrectStep(false, sourceEl);
      } else {
        // Hening saat salah (tanpa SFX kesalahan, cukup getar singkat + tanda koreksi)
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(40);
        }
        setCombo(0);
        setWrongChoiceId(choice.id);
        if (audienceMode === 'anak') {
          setBotNote('Tidak apa-apa, coba lihat lagi dengan tenang!');
        }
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
    },
    [isWin, isGameOver, isFinishingStage, targetWord, advanceCorrectStep, audienceMode, lives]
  );

  const handleUseHint = useCallback(
    (hintBtnEl) => {
      if (hintsLeft <= 0 || isWin || isGameOver || isFinishingStage || !targetWord) {
        return;
      }
      const buttons = wordBankGridRef.current?.querySelectorAll('[data-choice-text]') || [];
      const matchedBtn =
        Array.from(buttons).find((el) => el.dataset.choiceText === targetWord) || hintBtnEl;
      setHintsLeft((h) => h - 1);
      advanceCorrectStep(true, matchedBtn);
    },
    [hintsLeft, isWin, isGameOver, isFinishingStage, targetWord, advanceCorrectStep]
  );

  const handleListenAyah = useCallback(
    (verseNumber) => {
      if (!verseNumber) return;
      if (recitingVerseNumber === verseNumber) {
        audioManager.stopMurottal();
        setRecitingVerseNumber(null);
        return;
      }
      setRecitingVerseNumber(verseNumber);
      audioManager.playAyahAudio(surah.id, verseNumber, {
        onEnded: () =>
          setRecitingVerseNumber((prev) => (prev === verseNumber ? null : prev)),
      });
    },
    [recitingVerseNumber, surah.id]
  );

  // Navigasi keyboard: tombol 1-6 memilih kata, tombol H untuk Bantuan
  useEffect(() => {
    const onKeyDown = (e) => {
      if (isWin || isGameOver || isFinishingStage || !targetWord) return;
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key >= '1' && e.key <= '6') {
        const idx = Number(e.key) - 1;
        if (idx < choices.length) {
          e.preventDefault();
          const btnEl = wordBankGridRef.current?.children?.[idx] || null;
          handleSelectChoice(choices[idx], btnEl);
        }
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        handleUseHint(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isWin,
    isGameOver,
    isFinishingStage,
    targetWord,
    choices,
    handleSelectChoice,
    handleUseHint,
  ]);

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
    return `Bagian ${stageIndex + 1} dari ${stages.length}`;
  }, [stages.length, currentStage, stageIndex]);

  return (
    <div className="min-h-[100dvh] w-full bg-halaman md:nusantara-canvas text-tinta flex justify-center md:py-3 md:px-4">
      <div className="relative w-full max-w-7xl h-[100dvh] md:h-[calc(100dvh-1.5rem)] flex flex-col overflow-hidden bg-halaman md:rounded-page md:border-2 md:border-daun">
        {/* Header Fokus */}
        <header className="px-3 sm:px-5 pt-2.5 pb-2 bg-white border-b border-daun shrink-0">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <button
              type="button"
              onClick={handleExit}
              aria-label="Kembali ke daftar surat"
              className="w-11 h-11 sm:w-12 sm:h-12 rounded-card bg-halaman hover:bg-daun/50 border border-daun flex items-center justify-center text-tinta shrink-0 transition"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="text-center min-w-0 flex-1 space-y-0.5">
              <div className="flex items-baseline justify-center gap-1.5">
                <span className="font-bold text-tinta text-base sm:text-lg truncate leading-snug">
                  {surah.nameSimple}
                </span>
                <span
                  dir="rtl"
                  lang="ar"
                  className="font-quran text-lg sm:text-xl text-sampul-gelap leading-normal shrink-0"
                >
                  {surah.nameArabic}
                </span>
              </div>
              {progressLabel && (
                <p className="text-sm font-medium text-tinta/75 leading-tight truncate">
                  {progressLabel}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="inline-flex bg-halaman p-1 rounded-card border border-daun">
                <button
                  type="button"
                  onClick={() => handleToggleMode('mushaf')}
                  title="Mode Susun Ayat"
                  className={`min-h-[40px] px-2.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition ${
                    mode === 'mushaf'
                      ? 'bg-sampul text-white'
                      : 'text-tinta hover:bg-daun/50'
                  }`}
                >
                  <BookOpenCheck className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Ayat</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMode('translation')}
                  title="Mode Susun Terjemahan"
                  className={`min-h-[40px] px-2.5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition ${
                    mode === 'translation'
                      ? 'bg-sampul text-white'
                      : 'text-tinta hover:bg-daun/50'
                  }`}
                >
                  <Languages className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Arti</span>
                </button>
              </div>

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    onOpenSettings();
                  }}
                  aria-label="Pengaturan"
                  title="Pengaturan"
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-card bg-halaman hover:bg-daun/50 border border-daun flex items-center justify-center text-tinta shrink-0 transition"
                >
                  <Settings className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>

          {/* Bar Kesempatan & Pilih Bagian */}
          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            <div
              className="flex items-center gap-0.5 sm:gap-1 shrink-0"
              aria-label={`${lives} kesempatan tersisa`}
            >
              {Array.from({ length: MAX_LIVES }, (_, idx) => {
                const alive = idx < lives;
                return (
                  <Heart
                    key={idx}
                    className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors ${
                      alive
                        ? 'text-koreksi fill-koreksi'
                        : 'text-daun fill-daun/35'
                    }`}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 min-w-0">
              {stages.length > 1 && (
                <select
                  aria-label="Pilih bagian"
                  value={stageIndex}
                  onChange={(e) => {
                    audioManager.playClick();
                    resetStageState(Number(e.target.value));
                  }}
                  className="min-h-[44px] sm:min-h-[48px] max-w-[146px] sm:max-w-none bg-halaman border border-daun rounded-card px-2 sm:px-3 text-sm font-semibold text-tinta truncate focus:outline-none focus:border-bantuan"
                >
                  {stages.map((st, idx) => {
                    const done = (profile.stageProgress?.[st.stageId]?.stars || 0) > 0;
                    return (
                      <option key={st.stageId} value={idx}>
                        {done ? 'Selesai - ' : ''}Bagian {idx + 1} ({st.startVerse}–{st.endVerse})
                      </option>
                    );
                  })}
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  resetStageState(stageIndex);
                }}
                title="Ulangi bagian ini dari awal"
                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[48px] px-2.5 sm:px-3.5 rounded-card bg-halaman hover:bg-daun/50 border border-daun text-sm font-semibold text-tinta shrink-0 transition"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Ulangi</span>
              </button>
            </div>
          </div>
        </header>

        {/* Banner Mode Offline Parsial */}
        {surahData?.isPartialFallback && (
          <div className="px-4 pt-2 flex items-center shrink-0">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-tinta bg-emas/15 border border-emas px-3 py-1 rounded-chip">
              <WifiOff className="w-4 h-4 text-emas shrink-0" />
              <span>Mode offline (ayat 1–10)</span>
            </span>
          </div>
        )}

        {/* Area Permainan Tengah */}
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <Loader2 className="w-10 h-10 text-sampul animate-spin mb-3" />
            <p className="font-bold text-base text-tinta">Memuat {surah.nameSimple}...</p>
            <p className="text-sm text-tinta/75 mt-1">
              Menyiapkan ayat per kata dan terjemahan Kemenag RI
            </p>
          </div>
        ) : loadError ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-14 h-14 rounded-card bg-koreksi/10 text-koreksi flex items-center justify-center mb-3">
              <WifiOff className="w-7 h-7" />
            </div>
            <p className="font-bold text-lg text-tinta mb-1">Gagal memuat surat</p>
            <p className="text-sm text-tinta/75 mb-5 max-w-[300px]">{loadError}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={loadSegmentContent}
                className="min-h-[48px] px-5 rounded-card bg-sampul text-white font-semibold text-base"
              >
                Coba lagi
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="min-h-[48px] px-5 rounded-card bg-white text-tinta font-semibold text-base border border-daun"
              >
                Kembali
              </button>
            </div>
          </div>
        ) : currentStage ? (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
            <div className="flex-1 min-w-0 min-h-0 flex flex-col">
              {mode === 'mushaf' ? (
                <MushafBoard
                  surah={surah}
                  stage={currentStage}
                  stageIndex={stageIndex}
                  cursor={mushafCursor}
                  arabicSize={arabicSize}
                  ghostText={ghostText}
                  onToggleGhostText={() => setGhostText((g) => !g)}
                  lastHintIndex={lastHintIndex}
                  recitingVerseNumber={recitingVerseNumber}
                  onListenAyah={handleListenAyah}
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
                  arabicSize={arabicSize}
                  ghostText={ghostText}
                  onToggleGhostText={() => setGhostText((g) => !g)}
                  lastHintIndex={lastHintIndex}
                  recitingVerseNumber={recitingVerseNumber}
                  onListenAyah={handleListenAyah}
                  targetSlotRef={targetSlotRef}
                  inFlightKeys={inFlightKeys}
                />
              )}
            </div>

            <div className="flex flex-col shrink-0 lg:w-[420px] xl:w-[460px] lg:border-l lg:border-daun lg:bg-white">
              {/* Pendamping lembut khusus mode Anak (tidak pernah menutupi teks Arab) */}
              {audienceMode === 'anak' && (
                <div className="px-3.5 pb-1 lg:px-5 lg:pt-4 lg:pb-0 flex items-center gap-2 shrink-0">
                  <AvatarBot
                    colorId={profile.botColor}
                    hatId={profile.botHat}
                    size="xs"
                    animate={false}
                    mood={wrongChoiceId ? 'sad' : combo >= 3 ? 'celebrate' : 'happy'}
                  />
                  <span className="text-sm font-medium text-tinta bg-white lg:bg-halaman border border-daun px-2.5 py-0.5 lg:py-1 rounded-chip truncate">
                    {botNote}
                  </span>
                </div>
              )}

              <WordBank
                choices={choices}
                mode={mode}
                audienceMode={audienceMode}
                hintsLeft={hintsLeft}
                wrongChoiceId={wrongChoiceId}
                highlightedHintId={null}
                disabled={isWin || isGameOver || isFinishingStage}
                dockedDesktop
                gridRef={wordBankGridRef}
                onSelectChoice={handleSelectChoice}
                onUseHint={handleUseHint}
              />
            </div>
          </div>
        ) : null}

        {/* Popup Bagian Selesai */}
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

        {/* Popup Kesempatan Habis */}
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
                className={`fixed rounded-card border-2 px-3 py-1.5 flex items-center justify-center text-center ${
                  flight.isHint
                    ? 'bg-emas/15 border-emas text-tinta'
                    : 'bg-daun border-sampul text-tinta'
                }`}
              >
                <span
                  className={
                    flight.isArabic
                      ? 'font-quran text-[26px] leading-[1.9] select-none'
                      : 'font-bold text-base leading-snug select-none break-words'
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

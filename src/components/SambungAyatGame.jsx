import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Coins,
  Loader2,
  Play,
  RotateCcw,
  Settings,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { getSegmentsInJuz, getSurah } from '../data/quranIndex.js';
import QuizDataService from '../services/QuizDataService.js';
import { generateSambungQuestions } from '../services/QuizEngine.js';
import audioManager from '../services/AudioManager.js';

function formatDuration(ms) {
  const sec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function SambungAyatGame({
  profile,
  onBack,
  onEditProfile,
  onToggleSfx,
  onOpenSettings,
  onRecordAnswer,
  onCompleteSession,
  onRecordMurajaahAyahs,
}) {
  const audienceMode = profile?.audienceMode === 'dewasa' ? 'dewasa' : 'anak';
  const arabicSize = profile?.arabicSize || (audienceMode === 'anak' ? 32 : 28);

  const [juz, setJuz] = useState(30);
  const [cakupanTipe, setCakupanTipe] = useState('juz'); // 'juz' | 'surah' | 'rentang' | 'salah'
  const [surahId, setSurahId] = useState(78);
  const [dariAyat, setDariAyat] = useState(1);
  const [sampaiAyat, setSampaiAyat] = useState(10);
  const [arah, setArah] = useState('sesudah');
  const [tingkat, setTingkat] = useState('sedang');
  const [panjang, setPanjang] = useState(10);

  const [loading, setLoading] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);

  const segmentsInJuz = useMemo(() => getSegmentsInJuz(juz), [juz]);
  const wrongAyahsCount = useMemo(
    () => Object.keys(profile.wrongAyahs || {}).length,
    [profile.wrongAyahs]
  );

  useEffect(() => {
    if (segmentsInJuz.length > 0) {
      const first = segmentsInJuz[0];
      setSurahId(first.surah.id);
      setDariAyat(first.fromVerse);
      setSampaiAyat(Math.min(first.toVerse, first.fromVerse + 9));
    }
    if (juz !== 30 && tingkat === 'mirip') {
      setTingkat('sulit');
    }
  }, [juz, segmentsInJuz, tingkat]);

  useEffect(() => {
    return () => audioManager.stopMurottal();
  }, []);

  const startSession = async () => {
    setErrorMsg('');
    setLoading(true);
    setLoadPct(0);
    try {
      let loaded;
      if (cakupanTipe === 'surah' || cakupanTipe === 'rentang') {
        const seg = segmentsInJuz.find((s) => s.surah.id === Number(surahId));
        loaded = await QuizDataService.loadSurahOrSegment({
          surahId: Number(surahId),
          fromVerse: seg ? seg.fromVerse : 1,
          toVerse: seg ? seg.toVerse : undefined,
        });
      } else {
        loaded = await QuizDataService.loadJuz(juz, setLoadPct);
      }

      const cakupan = {
        tipe: cakupanTipe,
        surah: Number(surahId),
        dari: Number(dariAyat),
        sampai: Number(sampaiAyat),
      };

      const questions = generateSambungQuestions({
        verses: loaded.verses,
        miripMap: loaded.miripMap,
        cakupan,
        arah,
        tingkat: juz === 30 ? tingkat : tingkat === 'mirip' ? 'sulit' : tingkat,
        panjang,
        wrongAyahs: profile.wrongAyahs || {},
      });

      if (!questions.length) {
        setErrorMsg('Tidak ada soal yang tersedia untuk cakupan tersebut.');
        return;
      }

      setResult(null);
      setSession({
        questions,
        idx: 0,
        skor: 0,
        benar: 0,
        salah: 0,
        streak: 0,
        maxStreak: 0,
        chosenIdx: null,
        startedAt: Date.now(),
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memuat ayat. Periksa koneksi internet.');
    } finally {
      setLoading(false);
    }
  };

  const currentItem = session?.questions?.[session.idx] || null;
  const answered = session && session.chosenIdx !== null;

  useEffect(() => {
    if (currentItem && !answered && profile.sfxEnabled) {
      audioManager.playAyahAudio(currentItem.soal.s, currentItem.soal.a, {
        globalAyahId: currentItem.soal.g,
      });
    }
  }, [currentItem, answered, profile.sfxEnabled]);

  const selectOption = useCallback(
    (optIdx) => {
      if (!session || session.chosenIdx !== null) return;
      const item = session.questions[session.idx];
      const chosen = item.pilihan[optIdx];
      if (!chosen) return;

      const isCorrect = Boolean(chosen.benar);
      onRecordAnswer?.(item.soal.k, isCorrect);

      if (!isCorrect && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(40);
      }

      if (profile.sfxEnabled) {
        audioManager.playAyahAudio(item.jawaban.s, item.jawaban.a, {
          globalAyahId: item.jawaban.g,
        });
      }

      setSession((prev) => {
        if (!prev) return prev;
        const nextStreak = isCorrect ? prev.streak + 1 : 0;
        const bonus = isCorrect ? 10 + Math.min(nextStreak - 1, 5) * 2 : 0;
        return {
          ...prev,
          chosenIdx: optIdx,
          benar: prev.benar + (isCorrect ? 1 : 0),
          salah: prev.salah + (isCorrect ? 0 : 1),
          streak: nextStreak,
          maxStreak: Math.max(prev.maxStreak, nextStreak),
          skor: prev.skor + bonus,
        };
      });
    },
    [session, profile.sfxEnabled, onRecordAnswer]
  );

  const nextQuestion = useCallback(() => {
    if (!session || session.chosenIdx === null) return;
    audioManager.stopMurottal();
    if (session.idx + 1 < session.questions.length) {
      setSession((prev) => ({
        ...prev,
        idx: prev.idx + 1,
        chosenIdx: null,
      }));
    } else {
      const durationMs = Date.now() - session.startedAt;
      const earnedCoins = session.benar * 5 + (session.benar === session.questions.length ? 15 : 0);
      if (session.benar > 0) audioManager.playWin();
      onCompleteSession?.({ earnedCoins });
      onRecordMurajaahAyahs?.(session.questions.length);
      setResult({
        skor: session.skor,
        benar: session.benar,
        salah: session.salah,
        total: session.questions.length,
        maxStreak: session.maxStreak,
        durationMs,
        earnedCoins,
      });
      setSession(null);
    }
  }, [session, onCompleteSession, onRecordMurajaahAyahs]);

  const sessionRef = useRef({ session, selectOption, nextQuestion });
  sessionRef.current = { session, selectOption, nextQuestion };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      const st = sessionRef.current;
      if (!st.session) return;
      if (e.key >= '1' && e.key <= '4' && st.session.chosenIdx === null) {
        st.selectOption(Number(e.key) - 1);
      } else if ((e.key === 'Enter' || e.key === ' ') && st.session.chosenIdx !== null) {
        e.preventDefault();
        st.nextQuestion();
      } else if (e.key === 'r' || e.key === 'R') {
        const cur = st.session.questions[st.session.idx];
        if (cur) {
          audioManager.playAyahAudio(cur.soal.s, cur.soal.a, { globalAyahId: cur.soal.g });
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (result) {
    return (
      <AppShell>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-page border-2 border-sampul p-6 text-center space-y-4">
            <div className="inline-flex items-center gap-2 bg-daun text-sampul-gelap text-sm font-semibold px-3.5 py-1.5 rounded-chip">
              <Trophy className="w-4 h-4 text-emas" />
              <span>Sambung ayat selesai</span>
            </div>

            <div>
              <h2 className="text-2xl font-bold text-tinta">
                {result.benar} dari {result.total} benar
              </h2>
              <p className="text-sm text-tinta/75 mt-1">
                Durasi {formatDuration(result.durationMs)}, beruntun maksimal {result.maxStreak} kali
              </p>
            </div>

            <div className={audienceMode === 'anak' ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1'}>
              <div className="bg-halaman border border-daun rounded-card p-3.5">
                <span className="block text-sm font-semibold text-tinta/75">
                  Skor akhir
                </span>
                <span className="text-2xl font-bold text-tinta">{result.skor}</span>
              </div>
              {audienceMode === 'anak' && (
                <div className="bg-halaman border border-emas rounded-card p-3.5">
                  <span className="block text-sm font-semibold text-tinta/75">
                    Tambahan koin
                  </span>
                  <span className="inline-flex items-center justify-center gap-1.5 text-2xl font-bold text-tinta">
                    <Coins className="w-5 h-5 text-emas" />
                    <span>+{result.earnedCoins}</span>
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setResult(null);
                  startSession();
                }}
                className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-2 transition"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Main lagi</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setResult(null);
                }}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-card bg-halaman hover:bg-daun/50 text-tinta font-semibold text-sm border border-daun transition"
              >
                Ubah pengaturan soal
              </button>
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onBack();
                }}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-card bg-white hover:bg-halaman text-tinta font-semibold text-sm border border-daun transition"
              >
                Kembali ke beranda
              </button>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (session && currentItem) {
    const pct = Math.round(((session.idx + (answered ? 1 : 0)) / session.questions.length) * 100);
    const promptSurah = getSurah(currentItem.soal.s)?.nameSimple || `Surat ${currentItem.soal.s}`;
    const ansSurah = getSurah(currentItem.jawaban.s)?.nameSimple || `Surat ${currentItem.jawaban.s}`;
    const isLast = session.idx + 1 >= session.questions.length;
    const isCorrectChosen = answered && currentItem.pilihan[session.chosenIdx]?.benar;

    return (
      <AppShell wide>
        <div className="flex-1 flex flex-col max-w-5xl w-full mx-auto bg-white md:my-4 md:rounded-page md:border md:border-daun overflow-hidden">
          <header className="px-4 pt-3 pb-3 bg-white border-b border-daun space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  audioManager.stopMurottal();
                  audioManager.playClick();
                  setSession(null);
                }}
                className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-halaman hover:bg-daun/40 border border-daun text-sm font-semibold text-tinta transition"
              >
                <X className="w-4 h-4" />
                <span>Akhiri</span>
              </button>

              <span className="text-sm font-semibold text-sampul-gelap bg-daun px-3.5 py-1.5 rounded-chip">
                Soal {session.idx + 1} dari {session.questions.length}
              </span>

              <div className="flex items-center gap-2">
                {onOpenSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      audioManager.playClick();
                      onOpenSettings();
                    }}
                    aria-label="Pengaturan"
                    className="w-12 h-12 rounded-card bg-halaman hover:bg-daun/40 border border-daun flex items-center justify-center text-tinta transition"
                  >
                    <Settings className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>

            <div className="w-full h-2.5 bg-halaman rounded-chip overflow-hidden border border-daun/70">
              <div
                className="h-full bg-sampul transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-tinta bg-daun/60 px-3 py-1 rounded-chip">
                  {promptSurah}, Ayat {currentItem.soal.a}
                </span>
                <span className="text-sm font-semibold text-sampul-gelap">
                  {currentItem.arah === 'sebelum' ? 'Pilih ayat sebelumnya' : 'Pilih ayat sesudahnya'}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  audioManager.playAyahAudio(currentItem.soal.s, currentItem.soal.a, {
                    globalAyahId: currentItem.soal.g,
                  })
                }
                className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-halaman hover:bg-daun/50 text-tinta text-sm font-semibold border border-daun shrink-0 transition"
              >
                <Volume2 className="w-4 h-4 text-sampul" />
                <span>Dengarkan soal</span>
              </button>
            </div>

            <div
              dir="rtl"
              lang="ar"
              className="mushaf-paper border-2 border-emas rounded-card p-5 text-center"
            >
              <p
                style={{ fontSize: `${arabicSize}px` }}
                className="font-quran leading-[2.2] text-tinta"
              >
                {currentItem.soal.t}
              </p>
            </div>

            <div className="space-y-2.5">
              {currentItem.pilihan.map((op, i) => {
                const isThisChosen = session.chosenIdx === i;
                const isWrongOption = answered && isThisChosen && !op.benar;
                let style = 'bg-white border-daun hover:bg-halaman text-tinta';
                if (answered) {
                  if (op.benar) {
                    style = 'bg-daun/60 border-sampul text-sampul-gelap';
                  } else if (isThisChosen) {
                    style = 'bg-koreksi/10 border-koreksi text-koreksi animate-shake';
                  } else {
                    style = 'bg-halaman border-daun text-tinta/45';
                  }
                }
                return (
                  <button
                    key={`${op.k}-${i}`}
                    type="button"
                    disabled={answered}
                    onClick={() => selectOption(i)}
                    className={`w-full min-h-[60px] rounded-card border-2 p-3.5 flex items-center justify-between gap-3 text-right transition ${style}`}
                  >
                    <span className="w-8 h-8 rounded-card bg-daun text-sampul-gelap font-bold text-sm flex items-center justify-center shrink-0">
                      {isWrongOption ? (
                        <X className="w-5 h-5 text-koreksi" strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-[24px] leading-[1.95] flex-1"
                    >
                      {op.t}
                    </span>
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className={`rounded-card border-2 p-4 flex items-center justify-between gap-3 flex-wrap animate-pop-in ${
                  isCorrectChosen
                    ? 'bg-daun/50 border-sampul text-sampul-gelap'
                    : 'bg-koreksi/10 border-koreksi text-tinta'
                }`}
              >
                <div className="space-y-0.5">
                  <strong className="block text-base font-bold">
                    {isCorrectChosen
                      ? audienceMode === 'anak'
                        ? 'Bagus! Jawaban tepat!'
                        : 'Jawaban tepat.'
                      : 'Kurang tepat.'}
                  </strong>
                  <span className="block text-sm text-tinta/80">
                    {ansSurah}, Ayat {currentItem.jawaban.a}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      audioManager.playAyahAudio(currentItem.jawaban.s, currentItem.jawaban.a, {
                        globalAyahId: currentItem.jawaban.g,
                      })
                    }
                    className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-white border border-daun text-sm font-semibold text-tinta"
                  >
                    <Volume2 className="w-4 h-4 text-sampul" />
                    <span>Dengarkan</span>
                  </button>
                  <button
                    type="button"
                    onClick={nextQuestion}
                    className="inline-flex items-center gap-1.5 min-h-[48px] px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white text-sm font-semibold transition"
                  >
                    <span>{isLast ? 'Lihat hasil' : 'Lanjut'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="flex-1 flex flex-col pb-10">
        <PlayerHeader
          profile={profile}
          subtitle="Mode Sambung Ayat"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        />

        <main className="px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 flex-1 flex flex-col max-w-5xl w-full mx-auto space-y-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Beranda</span>
            </button>
            <h1 className="text-lg font-bold text-tinta">Latihan Sambung Ayat</h1>
          </div>

          <div className="bg-white rounded-page border border-daun p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <label className="block space-y-1">
                <span className="block text-sm font-semibold text-tinta">
                  Pilih Juz
                </span>
                <select
                  value={juz}
                  onChange={(e) => setJuz(Number(e.target.value))}
                  className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                >
                  {Array.from({ length: 30 }, (_, idx) => 30 - idx).map((n) => (
                    <option key={n} value={n}>
                      Juz {n} {n === 30 ? '(Offline instan)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block text-sm font-semibold text-tinta">
                  Cakupan
                </span>
                <select
                  value={cakupanTipe}
                  onChange={(e) => setCakupanTipe(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                >
                  <option value="juz">Seluruh Juz {juz}</option>
                  <option value="surah">Satu surat tertentu</option>
                  <option value="rentang">Rentang ayat tertentu</option>
                  {wrongAyahsCount > 0 && (
                    <option value="salah">
                      Ulang ayat yang salah ({wrongAyahsCount} ayat)
                    </option>
                  )}
                </select>
              </label>

              {(cakupanTipe === 'surah' || cakupanTipe === 'rentang') && (
                <label className="block sm:col-span-2 space-y-1">
                  <span className="block text-sm font-semibold text-tinta">
                    Pilih surat
                  </span>
                  <select
                    value={surahId}
                    onChange={(e) => setSurahId(Number(e.target.value))}
                    className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                  >
                    {segmentsInJuz.map((seg) => (
                      <option key={seg.surah.id} value={seg.surah.id}>
                        {seg.surah.id}. {seg.surah.nameSimple} (
                        {seg.isPartial
                          ? `Ayat ${seg.fromVerse}–${seg.toVerse}`
                          : `${seg.surah.versesCount} ayat`}
                        )
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {cakupanTipe === 'rentang' && (
                <>
                  <label className="block space-y-1">
                    <span className="block text-sm font-semibold text-tinta">
                      Dari ayat
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={dariAyat}
                      onChange={(e) => setDariAyat(Number(e.target.value))}
                      className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="block text-sm font-semibold text-tinta">
                      Sampai ayat
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={sampaiAyat}
                      onChange={(e) => setSampaiAyat(Number(e.target.value))}
                      className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                    />
                  </label>
                </>
              )}

              <label className="block space-y-1">
                <span className="block text-sm font-semibold text-tinta">
                  Arah soal
                </span>
                <select
                  value={arah}
                  onChange={(e) => setArah(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                >
                  <option value="sesudah">Ayat sesudahnya</option>
                  <option value="sebelum">Ayat sebelumnya</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="block text-sm font-semibold text-tinta">
                  Tingkat kesulitan
                </span>
                <select
                  value={tingkat}
                  onChange={(e) => setTingkat(e.target.value)}
                  className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                >
                  <option value="mudah">Mudah (acak)</option>
                  <option value="sedang">Sedang (campuran)</option>
                  <option value="sulit">Sulit (satu surat, panjang mirip)</option>
                  {juz === 30 && <option value="mirip">Mirip (lafal serupa)</option>}
                </select>
              </label>

              <label className="block sm:col-span-2 space-y-1">
                <span className="block text-sm font-semibold text-tinta">
                  Jumlah soal
                </span>
                <select
                  value={panjang}
                  onChange={(e) => setPanjang(Number(e.target.value))}
                  className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                >
                  <option value={5}>5 soal</option>
                  <option value={10}>10 soal</option>
                  <option value={15}>15 soal</option>
                  <option value={20}>20 soal</option>
                </select>
              </label>
            </div>

            {errorMsg && (
              <p className="text-sm font-semibold text-koreksi bg-koreksi/10 border border-koreksi rounded-card px-3.5 py-2.5">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={startSession}
              className="w-full min-h-[52px] py-3 px-5 rounded-card bg-sampul hover:bg-sampul-gelap disabled:opacity-75 text-white font-semibold text-base flex items-center justify-center gap-2 transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Memuat Juz {juz}... {loadPct}%</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>Mulai latihan</span>
                </>
              )}
            </button>
          </div>
        </main>
      </div>
    </AppShell>
  );
}

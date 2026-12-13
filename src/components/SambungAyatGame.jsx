import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Coins,
  Flame,
  Loader2,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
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
  onRecordAnswer,
  onCompleteSession,
}) {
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
      setErrorMsg(err?.message || 'Gagal memuat ayat. Periksa koneksi internetmu.');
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
  }, [session, onCompleteSession]);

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
      <SkyBackground showHills>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white/95 rounded-3xl border-2 border-emerald-300 border-b-[8px] shadow-xl p-6 text-center animate-pop-in">
            <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 text-xs font-black px-3 py-1 rounded-full border border-amber-300 mb-3">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>SAMBUNG AYAT SELESAI!</span>
            </div>

            <h2 className="text-2xl font-black text-slate-800">
              {result.benar}/{result.total} Benar
            </h2>
            <p className="text-xs font-bold text-slate-500 mt-1">
              Durasi {formatDuration(result.durationMs)} • Beruntun maks {result.maxStreak}x
            </p>

            <div className="grid grid-cols-2 gap-3 my-5">
              <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3">
                <span className="block text-[11px] font-extrabold text-sky-700 uppercase">
                  Total Skor
                </span>
                <span className="text-2xl font-black text-slate-800">{result.skor}</span>
              </div>
              <div className="bg-amber-50 border-2 border-amber-200 rounded-2xl p-3">
                <span className="block text-[11px] font-extrabold text-amber-700 uppercase">
                  Bonus Koin
                </span>
                <span className="inline-flex items-center justify-center gap-1 text-2xl font-black text-amber-700">
                  <Coins className="w-5 h-5 text-amber-500" />+{result.earnedCoins}
                </span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setResult(null);
                  startSession();
                }}
                className="btn-3d w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-base border-2 border-emerald-600 border-b-[5px] flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                <span>Main Lagi</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setResult(null);
                }}
                className="btn-3d w-full py-2.5 px-4 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-800 font-extrabold text-sm border-2 border-sky-300 border-b-4"
              >
                Ubah Pengaturan Soal
              </button>
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  onBack();
                }}
                className="btn-3d w-full py-2.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-sm border-2 border-slate-300 border-b-4"
              >
                Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      </SkyBackground>
    );
  }

  if (session && currentItem) {
    const pct = Math.round(((session.idx + (answered ? 1 : 0)) / session.questions.length) * 100);
    const promptSurah = getSurah(currentItem.soal.s)?.nameSimple || `Surat ${currentItem.soal.s}`;
    const ansSurah = getSurah(currentItem.jawaban.s)?.nameSimple || `Surat ${currentItem.jawaban.s}`;
    const isLast = session.idx + 1 >= session.questions.length;
    const isCorrectChosen = answered && currentItem.pilihan[session.chosenIdx]?.benar;

    return (
      <div className="min-h-[100dvh] w-full bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-50 flex justify-center md:py-3 md:px-4">
        <div className="w-full max-w-3xl min-h-[100dvh] md:min-h-0 flex flex-col bg-white/90 md:rounded-3xl md:border-2 md:border-sky-200 shadow-xl overflow-hidden">
          {/* Header */}
          <header className="px-4 pt-3 pb-2.5 bg-white border-b-2 border-sky-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  audioManager.stopMurottal();
                  audioManager.playClick();
                  setSession(null);
                }}
                className="btn-3d inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 border-2 border-slate-300 border-b-4 text-xs font-extrabold text-slate-700"
              >
                <X className="w-4 h-4" />
                <span>Akhiri</span>
              </button>

              <span className="text-xs font-black text-sky-800 bg-sky-100 px-3 py-1 rounded-full">
                Soal {session.idx + 1} / {session.questions.length}
              </span>

              <div className="flex items-center gap-1.5">
                {session.streak >= 2 && (
                  <span className="inline-flex items-center gap-1 text-xs font-black text-white bg-orange-500 px-2 py-0.5 rounded-full">
                    <Flame className="w-3 h-3" />
                    {session.streak}x
                  </span>
                )}
                <span className="text-xs font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                  Skor {session.skor}
                </span>
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </header>

          {/* Body */}
          <main className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-600">
                {promptSurah} : Ayat {currentItem.soal.a} •{' '}
                <strong className="text-emerald-700">
                  {currentItem.arah === 'sebelum' ? 'Pilih ayat SEBELUMNYA' : 'Pilih ayat SESUDAHNYA'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  audioManager.playAyahAudio(currentItem.soal.s, currentItem.soal.a, {
                    globalAyahId: currentItem.soal.g,
                  })
                }
                className="btn-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-800 text-xs font-extrabold border-2 border-sky-300 border-b-4 shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Putar</span>
              </button>
            </div>

            <div
              dir="rtl"
              lang="ar"
              className="bg-amber-50/60 border-2 border-amber-200 rounded-3xl p-5 text-center shadow-inner"
            >
              <p className="font-arabic text-2xl sm:text-3xl leading-[2.1] text-slate-900">
                {currentItem.soal.t}
              </p>
            </div>

            <div className="space-y-2.5">
              {currentItem.pilihan.map((op, i) => {
                const isThisChosen = session.chosenIdx === i;
                let style = 'bg-white border-sky-200 hover:border-sky-400 text-slate-800';
                if (answered) {
                  if (op.benar) {
                    style = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                  } else if (isThisChosen) {
                    style = 'bg-rose-50 border-rose-500 text-rose-900';
                  } else {
                    style = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                  }
                }
                return (
                  <button
                    key={`${op.k}-${i}`}
                    type="button"
                    disabled={answered}
                    onClick={() => selectOption(i)}
                    className={`btn-3d w-full rounded-2xl border-2 border-b-4 p-3.5 flex items-center justify-between gap-3 text-right transition ${style}`}
                  >
                    <span className="w-7 h-7 rounded-xl bg-sky-100 text-sky-800 font-black text-xs flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-xl sm:text-2xl leading-[1.9] flex-1"
                    >
                      {op.t}
                    </span>
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className={`rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 flex-wrap animate-pop-in ${
                  isCorrectChosen
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <div>
                  <strong className="text-sm font-black">
                    {isCorrectChosen ? 'Benar!' : 'Kurang tepat.'}
                  </strong>{' '}
                  <span className="text-xs font-bold">
                    {ansSurah} ayat {currentItem.jawaban.a}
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
                    className="btn-3d inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-300 border-b-2 text-xs font-extrabold text-slate-700"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Dengar</span>
                  </button>
                  <button
                    type="button"
                    onClick={nextQuestion}
                    className="btn-3d inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white border border-emerald-600 border-b-2 text-xs font-black"
                  >
                    <span>{isLast ? 'Lihat Hasil' : 'Lanjut'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    );
  }

  return (
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col pb-8">
        <PlayerHeader
          profile={profile}
          subtitle="Mode Sambung Ayat"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        />

        <main className="px-4 pt-3 flex-1 flex flex-col max-w-xl w-full mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onBack();
              }}
              className="btn-3d inline-flex items-center gap-1 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>
            <h1 className="text-base font-black text-slate-800">Latihan Sambung Ayat</h1>
          </div>

          <div className="bg-white/95 rounded-3xl border-2 border-sky-200 border-b-[6px] shadow-lg p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-xs font-extrabold text-slate-600 mb-1">
                  Pilih Juz
                </span>
                <select
                  value={juz}
                  onChange={(e) => setJuz(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                >
                  {Array.from({ length: 30 }, (_, idx) => 30 - idx).map((n) => (
                    <option key={n} value={n}>
                      Juz {n} {n === 30 ? '(Offline Instan)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-extrabold text-slate-600 mb-1">
                  Cakupan
                </span>
                <select
                  value={cakupanTipe}
                  onChange={(e) => setCakupanTipe(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                >
                  <option value="juz">Seluruh Juz {juz}</option>
                  <option value="surah">Satu Surat Tertentu</option>
                  <option value="rentang">Rentang Ayat Tertentu</option>
                  {wrongAyahsCount > 0 && (
                    <option value="salah">
                      Ulang Ayat yang Salah ({wrongAyahsCount} ayat)
                    </option>
                  )}
                </select>
              </label>

              {(cakupanTipe === 'surah' || cakupanTipe === 'rentang') && (
                <label className="block sm:col-span-2">
                  <span className="block text-xs font-extrabold text-slate-600 mb-1">
                    Pilih Surat
                  </span>
                  <select
                    value={surahId}
                    onChange={(e) => setSurahId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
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
                  <label className="block">
                    <span className="block text-xs font-extrabold text-slate-600 mb-1">
                      Dari Ayat
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={dariAyat}
                      onChange={(e) => setDariAyat(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                    />
                  </label>
                  <label className="block">
                    <span className="block text-xs font-extrabold text-slate-600 mb-1">
                      Sampai Ayat
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={sampaiAyat}
                      onChange={(e) => setSampaiAyat(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                    />
                  </label>
                </>
              )}

              <label className="block">
                <span className="block text-xs font-extrabold text-slate-600 mb-1">
                  Arah Soal
                </span>
                <select
                  value={arah}
                  onChange={(e) => setArah(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                >
                  <option value="sesudah">Ayat Sesudahnya</option>
                  <option value="sebelum">Ayat Sebelumnya</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-xs font-extrabold text-slate-600 mb-1">
                  Tingkat Kesulitan
                </span>
                <select
                  value={tingkat}
                  onChange={(e) => setTingkat(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                >
                  <option value="mudah">Mudah (acak)</option>
                  <option value="sedang">Sedang (campuran)</option>
                  <option value="sulit">Sulit (1 surat &amp; panjang mirip)</option>
                  {juz === 30 && <option value="mirip">Mirip (lafal serupa)</option>}
                </select>
              </label>

              <label className="block sm:col-span-2">
                <span className="block text-xs font-extrabold text-slate-600 mb-1">
                  Jumlah Soal
                </span>
                <select
                  value={panjang}
                  onChange={(e) => setPanjang(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm text-slate-800"
                >
                  <option value={5}>5 soal</option>
                  <option value={10}>10 soal</option>
                  <option value={15}>15 soal</option>
                  <option value={20}>20 soal</option>
                </select>
              </label>
            </div>

            {errorMsg && (
              <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                {errorMsg}
              </p>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={startSession}
              className="btn-3d w-full py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-75 text-white font-black text-base border-2 border-emerald-600 border-b-[5px] shadow-md flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Memuat Juz {juz}... {loadPct}%</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>Mulai Latihan</span>
                </>
              )}
            </button>
          </div>
        </main>
      </div>
    </SkyBackground>
  );
}

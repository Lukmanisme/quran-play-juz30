import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Coins,
  Loader2,
  Star,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { getSurah } from '../data/quranIndex.js';
import QuizDataService from '../services/QuizDataService.js';
import { generateMurajaahQuestions } from '../services/QuizEngine.js';
import audioManager from '../services/AudioManager.js';

const CATEGORIES = [
  {
    id: 'tebak_surat',
    title: 'Tebak Surat & Lengkapi Ayat',
    icon: '🕌',
    desc: 'Tebak nama surat dari potongan ayat atau lengkapi kata yang hilang.',
  },
  {
    id: 'sambung',
    title: 'Sambung Ayat Cepat',
    icon: '📖',
    desc: 'Pilih ayat lanjutan yang tepat secara cepat.',
  },
  {
    id: 'terjemah',
    title: 'Tebak Terjemah Ayat',
    icon: '✨',
    desc: 'Cocokkan ayat dengan terjemahan Kemenag RI.',
  },
];

function getStarKey(juz, catId, level) {
  return `murajaah_juz${juz}_${catId}_${level}`;
}

export default function MurajaahGame({
  profile,
  onBack,
  onEditProfile,
  onToggleSfx,
  onCompleteMurajaah,
}) {
  const [juz, setJuz] = useState(30);
  const [activeCat, setActiveCat] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');

  const [session, setSession] = useState(null);
  const [result, setResult] = useState(null);

  const levels = useMemo(() => {
    if (juz === 30) {
      return [
        { lv: 1, name: 'Level 1 · Mudah', desc: 'Surat pendek populer (Ad-Duha s.d. An-Nas)' },
        { lv: 2, name: 'Level 2 · Sedang', desc: "Surat menengah (Al-A'la s.d. Al-Lail)" },
        { lv: 3, name: 'Level 3 · Sukar', desc: "Seluruh Juz 30 termasuk An-Naba' s.d. At-Tariq" },
      ];
    }
    return [
      { lv: 1, name: 'Level 1 · Mudah', desc: `Bagian akhir Juz ${juz}` },
      { lv: 2, name: 'Level 2 · Sedang', desc: `Bagian tengah Juz ${juz}` },
      { lv: 3, name: 'Level 3 · Sukar', desc: `Seluruh ayat di Juz ${juz}` },
    ];
  }, [juz]);

  useEffect(() => {
    return () => audioManager.stopMurottal();
  }, []);

  const startLevel = async (level) => {
    if (!activeCat) return;
    setErrorMsg('');
    setLoading(true);
    setLoadPct(0);
    try {
      const loaded = await QuizDataService.loadJuz(juz, setLoadPct);
      const questions = generateMurajaahQuestions({
        verses: loaded.verses,
        juzNumber: juz,
        category: activeCat.id,
        level,
        count: 10,
      });
      if (!questions.length) {
        setErrorMsg('Soal belum tersedia untuk juz ini.');
        return;
      }
      setResult(null);
      setSession({
        level,
        questions,
        idx: 0,
        benar: 0,
        skor: 0,
        chosenIdx: null,
      });
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memuat data Juz. Periksa koneksi internet.');
    } finally {
      setLoading(false);
    }
  };

  const currentQ = session?.questions?.[session.idx] || null;
  const answered = session && session.chosenIdx !== null;

  useEffect(() => {
    if (currentQ && !answered && profile.sfxEnabled) {
      audioManager.playAyahAudio(currentQ.s, currentQ.a, { globalAyahId: currentQ.g });
    }
  }, [currentQ, answered, profile.sfxEnabled]);

  const selectOption = useCallback(
    (optIdx) => {
      if (!session || session.chosenIdx !== null) return;
      const q = session.questions[session.idx];
      const chosen = q.opsi[optIdx];
      if (!chosen) return;

      const ok = Boolean(chosen.benar);
      if (profile.sfxEnabled) {
        if (ok) audioManager.playCorrect();
        else audioManager.playWrong();
      }
      setSession((prev) => ({
        ...prev,
        chosenIdx: optIdx,
        benar: prev.benar + (ok ? 1 : 0),
        skor: prev.skor + (ok ? 10 : 0),
      }));
    },
    [session, profile.sfxEnabled]
  );

  const nextQuestion = useCallback(() => {
    if (!session || session.chosenIdx === null) return;
    audioManager.stopMurottal();
    if (session.idx + 1 < session.questions.length) {
      setSession((prev) => ({ ...prev, idx: prev.idx + 1, chosenIdx: null }));
    } else {
      const pctOk = (session.benar / session.questions.length) * 100;
      const stars = pctOk >= 80 ? 3 : pctOk >= 50 ? 2 : session.benar > 0 ? 1 : 0;
      const earnedCoins = stars * 10 + session.benar * 2;
      if (stars > 0) audioManager.playWin();
      onCompleteMurajaah?.({
        starKey: getStarKey(juz, activeCat.id, session.level),
        stars,
        earnedCoins,
      });
      setResult({
        level: session.level,
        stars,
        skor: session.skor,
        benar: session.benar,
        total: session.questions.length,
        earnedCoins,
      });
      setSession(null);
    }
  }, [session, juz, activeCat, onCompleteMurajaah]);

  const sessionRef = useRef({ session, selectOption, nextQuestion });
  sessionRef.current = { session, selectOption, nextQuestion };

  useEffect(() => {
    const onKey = (e) => {
      const st = sessionRef.current;
      if (!st.session) return;
      if (e.key >= '1' && e.key <= '4' && st.session.chosenIdx === null) {
        st.selectOption(Number(e.key) - 1);
      } else if ((e.key === 'Enter' || e.key === ' ') && st.session.chosenIdx !== null) {
        e.preventDefault();
        st.nextQuestion();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (result && activeCat) {
    return (
      <SkyBackground showHills>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white/95 rounded-3xl border-2 border-amber-300 border-b-[8px] shadow-xl p-6 text-center animate-pop-in">
            <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-800 text-xs font-black px-3 py-1 rounded-full border border-amber-300 mb-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>MURAJAAH SELESAI!</span>
            </div>

            <div className="flex items-center justify-center gap-2 my-3">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-10 h-10 ${
                    idx <= result.stars
                      ? 'text-amber-400 fill-amber-400 drop-shadow scale-110'
                      : 'text-slate-200 fill-slate-200'
                  }`}
                />
              ))}
            </div>

            <h2 className="text-xl font-black text-slate-800">
              {activeCat.title} • Level {result.level}
            </h2>
            <p className="text-xs font-bold text-slate-500 mt-1">
              Juz {juz} • {result.benar}/{result.total} Benar
            </p>

            <div className="grid grid-cols-2 gap-3 my-5">
              <div className="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3">
                <span className="block text-[11px] font-extrabold text-sky-700 uppercase">
                  Skor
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
                }}
                className="btn-3d w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-base border-2 border-emerald-600 border-b-[5px]"
              >
                Pilih Level Lain
              </button>
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setResult(null);
                  setActiveCat(null);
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

  if (session && currentQ) {
    const pct = Math.round(((session.idx + (answered ? 1 : 0)) / session.questions.length) * 100);
    const isArabOpt = currentQ.tipe === 'arab';
    const isLast = session.idx + 1 >= session.questions.length;
    const isCorrectChosen = answered && currentQ.opsi[session.chosenIdx]?.benar;

    return (
      <div className="min-h-[100dvh] w-full bg-gradient-to-b from-sky-200 via-sky-100 to-emerald-50 flex justify-center md:py-3 md:px-4">
        <div className="w-full max-w-3xl min-h-[100dvh] md:min-h-0 flex flex-col bg-white/90 md:rounded-3xl md:border-2 md:border-sky-200 shadow-xl overflow-hidden">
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
                <span>Keluar</span>
              </button>

              <span className="text-xs font-black text-amber-800 bg-amber-100 px-3 py-1 rounded-full truncate">
                {activeCat.title} • Lv {session.level} ({session.idx + 1}/{session.questions.length})
              </span>

              <span className="text-xs font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full shrink-0">
                Skor {session.skor}
              </span>
            </div>

            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-600">{currentQ.sub}</span>
              <button
                type="button"
                onClick={() =>
                  audioManager.playAyahAudio(currentQ.s, currentQ.a, {
                    globalAyahId: currentQ.g,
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
                {currentQ.prompt}
              </p>
            </div>

            <div className="space-y-2.5">
              {currentQ.opsi.map((op, i) => {
                const isThisChosen = session.chosenIdx === i;
                let style = 'bg-white border-sky-200 hover:border-sky-400 text-slate-800';
                if (answered) {
                  if (op.benar) style = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                  else if (isThisChosen) style = 'bg-rose-50 border-rose-500 text-rose-900';
                  else style = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                }
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={answered}
                    onClick={() => selectOption(i)}
                    className={`btn-3d w-full rounded-2xl border-2 border-b-4 p-3.5 flex items-center justify-between gap-3 transition ${style}`}
                  >
                    <span className="w-7 h-7 rounded-xl bg-sky-100 text-sky-800 font-black text-xs flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span
                      dir={isArabOpt ? 'rtl' : 'ltr'}
                      lang={isArabOpt ? 'ar' : 'id'}
                      className={
                        isArabOpt
                          ? 'font-arabic text-xl sm:text-2xl leading-[1.9] flex-1 text-right'
                          : 'font-bold text-sm sm:text-base flex-1 text-left'
                      }
                    >
                      {op.teks}
                    </span>
                  </button>
                );
              })}
            </div>

            {answered && (
              <div
                className={`rounded-2xl border-2 p-3.5 flex items-center justify-between gap-3 animate-pop-in ${
                  isCorrectChosen
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <strong className="text-sm font-black">
                  {isCorrectChosen ? 'Mumtaz! Benar!' : 'Kurang tepat.'}
                </strong>
                <button
                  type="button"
                  onClick={nextQuestion}
                  className="btn-3d inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white border border-emerald-600 border-b-2 text-xs font-black"
                >
                  <span>{isLast ? 'Lihat Hasil' : 'Lanjut'}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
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
          subtitle="Mode Murajaah"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        />

        <main className="px-4 pt-3 flex-1 flex flex-col max-w-2xl w-full mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                if (activeCat) setActiveCat(null);
                else onBack();
              }}
              className="btn-3d inline-flex items-center gap-1 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{activeCat ? 'Kategori Murajaah' : 'Beranda'}</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold text-slate-600">Juz:</span>
              <select
                value={juz}
                onChange={(e) => setJuz(Number(e.target.value))}
                disabled={loading}
                className="px-3 py-1.5 rounded-xl bg-white border-2 border-sky-300 font-extrabold text-xs text-sky-900 shadow-sm"
              >
                {Array.from({ length: 30 }, (_, idx) => 30 - idx).map((n) => (
                  <option key={n} value={n}>
                    Juz {n} {n === 30 ? '(Instan)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!activeCat ? (
            <div className="space-y-3">
              <div className="bg-white/95 rounded-2xl border-2 border-sky-200 p-3.5 shadow-sm">
                <h1 className="text-base font-black text-slate-800">
                  Murajaah Al-Qur&apos;an (Juz {juz})
                </h1>
                <p className="text-xs font-bold text-slate-500 mt-0.5">
                  Pilih salah satu dari 3 kategori latihan, lalu taklukkan 3 level kesulitan untuk mengumpulkan bintang.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {CATEGORIES.map((c) => {
                  const tot = [1, 2, 3].reduce(
                    (sum, lv) => sum + (profile.murajaahStars?.[getStarKey(juz, c.id, lv)] || 0),
                    0
                  );
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        audioManager.playClick();
                        setErrorMsg('');
                        setActiveCat(c);
                      }}
                      className="btn-3d text-left bg-white/95 hover:bg-white rounded-3xl p-4 border-2 border-amber-200 border-b-[5px] shadow-md flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-2xl">{c.icon}</span>
                          <span className="text-xs font-black bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                            {tot}/9 ★
                          </span>
                        </div>
                        <h2 className="font-black text-base text-slate-800 leading-snug">
                          {c.title}
                        </h2>
                        <p className="text-xs font-bold text-slate-500 mt-1">{c.desc}</p>
                      </div>
                      <span className="w-full py-2 rounded-xl bg-emerald-500 text-white text-center text-xs font-black">
                        Pilih Kategori
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="bg-white/95 rounded-2xl border-2 border-amber-200 p-3.5 shadow-sm">
                <h2 className="text-base font-black text-slate-800">
                  {activeCat.icon} {activeCat.title} • Juz {juz}
                </h2>
                <p className="text-xs font-bold text-slate-500 mt-0.5">
                  10 soal per level. Raih minimal 80% benar untuk mendapatkan 3 bintang!
                </p>
              </div>

              {errorMsg && (
                <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              {loading && (
                <div className="bg-white/95 rounded-2xl border-2 border-sky-200 p-4 flex items-center justify-center gap-2 text-sm font-black text-sky-800">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-500" />
                  <span>Memuat Juz {juz}... {loadPct}%</span>
                </div>
              )}

              <div className="space-y-2.5">
                {levels.map((l) => {
                  const st = profile.murajaahStars?.[getStarKey(juz, activeCat.id, l.lv)] || 0;
                  return (
                    <button
                      key={l.lv}
                      type="button"
                      disabled={loading}
                      onClick={() => startLevel(l.lv)}
                      className="btn-3d w-full text-left bg-white/95 hover:bg-white rounded-2xl p-3.5 border-2 border-sky-200 border-b-[5px] shadow-sm flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <strong className="block text-sm font-black text-slate-800">
                          {l.name}
                        </strong>
                        <span className="block text-xs font-bold text-slate-500">{l.desc}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((idx) => (
                            <Star
                              key={idx}
                              className={`w-4 h-4 ${
                                idx <= st
                                  ? 'text-amber-400 fill-amber-400'
                                  : 'text-slate-300 fill-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-black">
                          Main
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>
    </SkyBackground>
  );
}

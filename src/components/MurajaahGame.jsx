import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Coins,
  Languages,
  Link2,
  Loader2,
  Settings,
  Star,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import QuizDataService from '../services/QuizDataService.js';
import { generateMurajaahQuestions } from '../services/QuizEngine.js';
import audioManager from '../services/AudioManager.js';

const CATEGORIES = [
  {
    id: 'tebak_surat',
    title: 'Tebak Surat & Lengkapi Ayat',
    Icon: BookOpen,
    desc: 'Tebak nama surat dari potongan ayat atau lengkapi kata yang hilang.',
  },
  {
    id: 'sambung',
    title: 'Sambung Ayat Cepat',
    Icon: Link2,
    desc: 'Pilih ayat lanjutan yang tepat secara cepat.',
  },
  {
    id: 'terjemah',
    title: 'Tebak Terjemah Ayat',
    Icon: Languages,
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
  onOpenSettings,
  onCompleteMurajaah,
  onRecordMurajaahAyahs,
}) {
  const audienceMode = profile?.audienceMode === 'dewasa' ? 'dewasa' : 'anak';
  const arabicSize = profile?.arabicSize || (audienceMode === 'anak' ? 32 : 28);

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
        { lv: 1, name: 'Level 1: Mudah', desc: 'Surat pendek populer (Ad-Duha hingga An-Nas)' },
        { lv: 2, name: 'Level 2: Sedang', desc: "Surat menengah (Al-A'la hingga Al-Lail)" },
        { lv: 3, name: 'Level 3: Sukar', desc: "Seluruh Juz 30 termasuk An-Naba' hingga At-Tariq" },
      ];
    }
    return [
      { lv: 1, name: 'Level 1: Mudah', desc: `Bagian akhir Juz ${juz}` },
      { lv: 2, name: 'Level 2: Sedang', desc: `Bagian tengah Juz ${juz}` },
      { lv: 3, name: 'Level 3: Sukar', desc: `Seluruh ayat di Juz ${juz}` },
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
    if (currentQ && !answered && profile.sfxEnabled && !currentQ.hideAudioBeforeAnswer) {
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
      if (q.hideAudioBeforeAnswer) {
        if (!ok && typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(40);
        }
        if (profile.sfxEnabled) {
          audioManager.playAyahAudio(q.s, q.a, { globalAyahId: q.g });
        }
      } else if (ok && profile.sfxEnabled) {
        audioManager.playCorrect();
      } else if (!ok && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(40);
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
      onRecordMurajaahAyahs?.(session.questions.length);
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
  }, [session, juz, activeCat, onCompleteMurajaah, onRecordMurajaahAyahs]);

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
      <AppShell>
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-page border-2 border-sampul p-6 text-center space-y-4">
            <div className="inline-flex items-center gap-2 bg-daun text-sampul-gelap text-sm font-semibold px-3.5 py-1.5 rounded-chip">
              <Trophy className="w-4 h-4 text-emas" />
              <span>Murajaah selesai</span>
            </div>

            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3].map((idx) => (
                <Star
                  key={idx}
                  className={`w-10 h-10 ${
                    idx <= result.stars
                      ? 'text-emas fill-emas'
                      : 'text-daun fill-daun/35'
                  }`}
                />
              ))}
            </div>

            <div>
              <h2 className="text-xl font-bold text-tinta">
                {activeCat.title}, Level {result.level}
              </h2>
              <p className="text-sm text-tinta/75 mt-1">
                Juz {juz}, {result.benar} dari {result.total} benar
              </p>
            </div>

            <div className={audienceMode === 'anak' ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-1'}>
              <div className="bg-halaman border border-daun rounded-card p-3.5">
                <span className="block text-sm font-semibold text-tinta/75">
                  Skor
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
                }}
                className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base transition"
              >
                Pilih level lain
              </button>
              <button
                type="button"
                onClick={() => {
                  audioManager.playClick();
                  setResult(null);
                  setActiveCat(null);
                  onBack();
                }}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-card bg-halaman hover:bg-daun/50 text-tinta font-semibold text-sm border border-daun transition"
              >
                Kembali ke beranda
              </button>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  if (session && currentQ) {
    const pct = Math.round(((session.idx + (answered ? 1 : 0)) / session.questions.length) * 100);
    const isArabOpt = currentQ.tipe === 'arab';
    const isLast = session.idx + 1 >= session.questions.length;
    const isCorrectChosen = answered && currentQ.opsi[session.chosenIdx]?.benar;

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
                <span>Keluar</span>
              </button>

              <span className="text-sm font-semibold text-sampul-gelap bg-daun px-3.5 py-1.5 rounded-chip truncate">
                {activeCat.title}, Level {session.level} ({session.idx + 1}/{session.questions.length})
              </span>

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    onOpenSettings();
                  }}
                  aria-label="Pengaturan"
                  className="w-12 h-12 rounded-card bg-halaman hover:bg-daun/40 border border-daun flex items-center justify-center text-tinta shrink-0 transition"
                >
                  <Settings className="w-5 h-5" />
                </button>
              )}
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
              <span className="text-sm font-semibold text-tinta bg-daun/55 px-3 py-1 rounded-chip">
                {currentQ.sub}
              </span>
              {!currentQ.hideAudioBeforeAnswer || answered ? (
                <button
                  type="button"
                  onClick={() =>
                    audioManager.playAyahAudio(currentQ.s, currentQ.a, {
                      globalAyahId: currentQ.g,
                    })
                  }
                  className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-halaman hover:bg-daun/50 text-tinta text-sm font-semibold border border-daun shrink-0 transition"
                >
                  <Volume2 className="w-4 h-4 text-sampul" />
                  <span>Dengarkan ayat</span>
                </button>
              ) : (
                <span className="text-sm font-medium text-tinta/70 bg-halaman border border-daun px-3 py-1.5 rounded-chip">
                  Audio diputar setelah menjawab
                </span>
              )}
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
                {currentQ.prompt}
              </p>
            </div>

            <div className="space-y-2.5">
              {currentQ.opsi.map((op, i) => {
                const isThisChosen = session.chosenIdx === i;
                const isWrongOption = answered && isThisChosen && !op.benar;
                let style = 'bg-white border-daun hover:bg-halaman text-tinta';
                if (answered) {
                  if (op.benar) style = 'bg-daun/60 border-sampul text-sampul-gelap';
                  else if (isThisChosen) style = 'bg-koreksi/10 border-koreksi text-koreksi animate-shake';
                  else style = 'bg-halaman border-daun text-tinta/45';
                }
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={answered}
                    onClick={() => selectOption(i)}
                    className={`w-full min-h-[60px] rounded-card border-2 p-3.5 flex items-center justify-between gap-3 transition ${style}`}
                  >
                    <span className="w-8 h-8 rounded-card bg-daun text-sampul-gelap font-bold text-sm flex items-center justify-center shrink-0">
                      {isWrongOption ? (
                        <X className="w-5 h-5 text-koreksi" strokeWidth={2.5} aria-hidden="true" />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span
                      dir={isArabOpt ? 'rtl' : 'ltr'}
                      lang={isArabOpt ? 'ar' : 'id'}
                      className={
                        isArabOpt
                          ? 'font-quran text-[24px] leading-[1.95] flex-1 text-right'
                          : 'font-semibold text-base flex-1 text-left'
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
                className={`rounded-card border-2 p-4 space-y-3 animate-pop-in ${
                  isCorrectChosen
                    ? 'bg-daun/50 border-sampul text-sampul-gelap'
                    : 'bg-koreksi/10 border-koreksi text-tinta'
                }`}
              >
                {currentQ.fullText && (
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-quran text-xl sm:text-2xl leading-[2.1] text-tinta bg-white/80 rounded-card px-3.5 py-2 border border-daun text-center"
                  >
                    {currentQ.fullText}
                  </p>
                )}
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <strong className="text-base font-bold">
                    {isCorrectChosen
                      ? audienceMode === 'anak'
                        ? 'Bagus! Jawaban tepat!'
                        : 'Jawaban tepat.'
                      : 'Kurang tepat.'}
                  </strong>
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
          subtitle="Mode Murajaah"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        />

        <main className="px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 flex-1 flex flex-col max-w-6xl w-full mx-auto space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                if (activeCat) setActiveCat(null);
                else onBack();
              }}
              className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{activeCat ? 'Kategori Murajaah' : 'Beranda'}</span>
            </button>

            <label className="inline-flex items-center gap-2">
              <span className="text-sm font-semibold text-tinta">Juz:</span>
              <select
                value={juz}
                onChange={(e) => setJuz(Number(e.target.value))}
                disabled={loading}
                className="min-h-[48px] px-3 rounded-card bg-white border border-daun font-semibold text-sm text-tinta"
              >
                {Array.from({ length: 30 }, (_, idx) => 30 - idx).map((n) => (
                  <option key={n} value={n}>
                    Juz {n} {n === 30 ? '(Instan)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!activeCat ? (
            <div className="space-y-4">
              <div className="bg-white rounded-page border border-daun p-4 space-y-1">
                <h1 className="text-lg font-bold text-tinta">
                  Murajaah Al-Qur&apos;an (Juz {juz})
                </h1>
                <p className="text-sm text-tinta/75">
                  Pilih salah satu dari tiga kategori latihan dan selesaikan tiga tingkat kesulitan.
                </p>
              </div>

              <div className="bg-white rounded-page border border-daun divide-y divide-daun lg:divide-y-0 lg:grid lg:grid-cols-3 lg:gap-px lg:bg-daun overflow-hidden">
                {CATEGORIES.map((c) => {
                  const Icon = c.Icon;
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
                      className="w-full min-h-[84px] text-left p-4 sm:p-5 bg-white hover:bg-halaman flex items-center justify-between gap-3.5 transition"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-11 h-11 rounded-card bg-daun text-sampul-gelap flex items-center justify-center shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h2 className="font-bold text-base text-tinta">
                              {c.title}
                            </h2>
                            <span className="text-sm font-semibold bg-emas/15 text-tinta border border-emas px-2.5 py-0.5 rounded-chip">
                              {tot}/9 bintang
                            </span>
                          </div>
                          <p className="text-sm text-tinta/75">{c.desc}</p>
                        </div>
                      </div>
                      <ChevronRight className="w-5 h-5 text-sampul shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-page border border-daun p-4 space-y-1">
                <h2 className="text-lg font-bold text-tinta">
                  {activeCat.title}, Juz {juz}
                </h2>
                <p className="text-sm text-tinta/75">
                  Sepuluh soal per level. Raih minimal 80% benar untuk mendapatkan tiga bintang.
                </p>
              </div>

              {errorMsg && (
                <p className="text-sm font-semibold text-koreksi bg-koreksi/10 border border-koreksi rounded-card px-4 py-3">
                  {errorMsg}
                </p>
              )}

              {loading && (
                <div className="bg-white rounded-card border border-daun p-4 flex items-center justify-center gap-2 text-base font-semibold text-tinta">
                  <Loader2 className="w-5 h-5 animate-spin text-sampul" />
                  <span>Memuat Juz {juz}... {loadPct}%</span>
                </div>
              )}

              <div className="bg-white rounded-page border border-daun divide-y divide-daun lg:divide-y-0 lg:grid lg:grid-cols-3 lg:gap-px lg:bg-daun overflow-hidden">
                {levels.map((l) => {
                  const st = profile.murajaahStars?.[getStarKey(juz, activeCat.id, l.lv)] || 0;
                  return (
                    <button
                      key={l.lv}
                      type="button"
                      disabled={loading}
                      onClick={() => startLevel(l.lv)}
                      className="w-full min-h-[76px] text-left p-4 hover:bg-halaman flex items-center justify-between gap-3 transition"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <strong className="block text-base font-bold text-tinta">
                          {l.name}
                        </strong>
                        <span className="block text-sm text-tinta/75">{l.desc}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex items-center gap-1" aria-label={`${st} bintang`}>
                          {[1, 2, 3].map((idx) => (
                            <Star
                              key={idx}
                              className={`w-4 h-4 ${
                                idx <= st
                                  ? 'text-emas fill-emas'
                                  : 'text-daun fill-daun/35'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="px-3.5 py-2 rounded-card bg-sampul text-white text-sm font-semibold">
                          Mulai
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
    </AppShell>
  );
}

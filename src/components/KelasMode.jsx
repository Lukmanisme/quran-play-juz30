import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  Loader2,
  Volume2,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import { getSegmentsInJuz, getSurah } from '../data/quranIndex.js';
import QuizDataService from '../services/QuizDataService.js';
import { generateSambungQuestions } from '../services/QuizEngine.js';
import audioManager from '../services/AudioManager.js';

export default function KelasMode({
  profile,
  onBack,
  onEditProfile,
  onToggleSfx,
}) {
  const [juz, setJuz] = useState(30);
  const [surahFilter, setSurahFilter] = useState('semua');
  const [arah, setArah] = useState('sesudah');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [item, setItem] = useState(null);
  const [revealed, setRevealed] = useState(false);

  const segmentsInJuz = useMemo(() => getSegmentsInJuz(juz), [juz]);

  useEffect(() => {
    setSurahFilter('semua');
  }, [juz]);

  useEffect(() => {
    return () => audioManager.stopMurottal();
  }, []);

  const loadQuestion = useCallback(async () => {
    audioManager.stopMurottal();
    setLoading(true);
    setErrorMsg('');
    setRevealed(false);
    try {
      let loaded;
      if (surahFilter !== 'semua') {
        const seg = segmentsInJuz.find((s) => s.surah.id === Number(surahFilter));
        loaded = await QuizDataService.loadSurahOrSegment({
          surahId: Number(surahFilter),
          fromVerse: seg ? seg.fromVerse : 1,
          toVerse: seg ? seg.toVerse : undefined,
        });
      } else {
        loaded = await QuizDataService.loadJuz(juz);
      }

      const list = generateSambungQuestions({
        verses: loaded.verses,
        miripMap: loaded.miripMap,
        cakupan:
          surahFilter === 'semua'
            ? { tipe: 'juz' }
            : { tipe: 'surah', surah: Number(surahFilter) },
        arah,
        tingkat: 'sedang',
        panjang: 1,
      });

      setItem(list[0] || null);
      if (!list[0]) setErrorMsg('Tidak ada soal tersedia untuk pilihan ini.');
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memuat ayat.');
      setItem(null);
    } finally {
      setLoading(false);
    }
  }, [juz, surahFilter, arah, segmentsInJuz]);

  useEffect(() => {
    loadQuestion();
  }, [loadQuestion]);

  const promptSurah = item ? getSurah(item.soal.s)?.nameSimple || `Surat ${item.soal.s}` : '';
  const ansSurah = item ? getSurah(item.jawaban.s)?.nameSimple || `Surat ${item.jawaban.s}` : '';

  return (
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col pb-8">
        <PlayerHeader
          profile={profile}
          subtitle="Mode Kelas (Proyektor)"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        />

        <main className="px-4 pt-3 flex-1 flex flex-col max-w-3xl w-full mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                audioManager.stopMurottal();
                audioManager.playClick();
                onBack();
              }}
              className="btn-3d inline-flex items-center gap-1 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="Pilih Juz"
                value={juz}
                onChange={(e) => setJuz(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded-xl bg-white border-2 border-sky-300 text-xs font-extrabold text-slate-800"
              >
                {Array.from({ length: 30 }, (_, idx) => 30 - idx).map((n) => (
                  <option key={n} value={n}>
                    Juz {n}
                  </option>
                ))}
              </select>

              <select
                aria-label="Pilih Surat"
                value={surahFilter}
                onChange={(e) => setSurahFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white border-2 border-sky-300 text-xs font-extrabold text-slate-800 max-w-[180px]"
              >
                <option value="semua">Seluruh Juz {juz}</option>
                {segmentsInJuz.map((seg) => (
                  <option key={seg.surah.id} value={seg.surah.id}>
                    {seg.surah.id}. {seg.surah.nameSimple}
                  </option>
                ))}
              </select>

              <select
                aria-label="Arah Soal"
                value={arah}
                onChange={(e) => setArah(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-white border-2 border-sky-300 text-xs font-extrabold text-slate-800"
              >
                <option value="sesudah">Ayat Sesudahnya</option>
                <option value="sebelum">Ayat Sebelumnya</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="bg-white/95 rounded-3xl border-2 border-sky-200 p-10 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
              <span className="text-sm font-black text-slate-700">Menyiapkan ayat...</span>
            </div>
          ) : errorMsg ? (
            <div className="bg-white/95 rounded-3xl border-2 border-rose-200 p-6 text-center">
              <p className="text-sm font-bold text-rose-600 mb-3">{errorMsg}</p>
              <button
                type="button"
                onClick={loadQuestion}
                className="btn-3d px-4 py-2 rounded-xl bg-emerald-500 text-white text-xs font-black"
              >
                Coba Lagi
              </button>
            </div>
          ) : item ? (
            <div className="bg-white/95 rounded-3xl border-2 border-sky-200 border-b-[6px] shadow-xl p-5 space-y-4">
              {/* Soal */}
              <div className="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black bg-sky-100 text-sky-800 px-3 py-1 rounded-full">
                    {promptSurah} : Ayat {item.soal.a} •{' '}
                    {arah === 'sebelum' ? 'Ayat Sebelumnya?' : 'Ayat Sesudahnya?'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      audioManager.playAyahAudio(item.soal.s, item.soal.a, {
                        globalAyahId: item.soal.g,
                      })
                    }
                    className="btn-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Putar Soal</span>
                  </button>
                </div>

                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-2xl sm:text-4xl leading-[2.15] text-center text-slate-900"
                >
                  {item.soal.t}
                </p>
              </div>

              {/* Jawaban */}
              {revealed && (
                <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 sm:p-6 space-y-3 animate-pop-in">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black bg-emerald-500 text-white px-3 py-1 rounded-full">
                      Jawaban: {ansSurah} Ayat {item.jawaban.a}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        audioManager.playAyahAudio(item.jawaban.s, item.jawaban.a, {
                          globalAyahId: item.jawaban.g,
                        })
                      }
                      className="btn-3d inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border-2 border-emerald-300 border-b-4 text-xs font-extrabold text-emerald-800"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Putar Jawaban</span>
                    </button>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-4xl leading-[2.15] text-center text-emerald-950"
                  >
                    {item.jawaban.t}
                  </p>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-center gap-3 pt-1 flex-wrap">
                {!revealed && (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealed(true);
                      if (profile.sfxEnabled) {
                        audioManager.playAyahAudio(item.jawaban.s, item.jawaban.a, {
                          globalAyahId: item.jawaban.g,
                        });
                      }
                    }}
                    className="btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm border-2 border-emerald-600 border-b-[5px]"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Buka Jawaban</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    loadQuestion();
                  }}
                  className={`btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-2xl font-black text-sm border-2 border-b-[5px] ${
                    revealed
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-600'
                      : 'bg-sky-100 hover:bg-sky-200 text-sky-900 border-sky-300'
                  }`}
                >
                  <span>Soal Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </SkyBackground>
  );
}

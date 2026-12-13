import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Eye,
  Loader2,
  Volume2,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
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
  onOpenSettings,
}) {
  const arabicSize = profile?.arabicSize || (profile?.audienceMode === 'dewasa' ? 30 : 34);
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
    <AppShell wide>
      <div className="flex-1 flex flex-col pb-10">
        <PlayerHeader
          profile={profile}
          subtitle="Mode Kelas (Proyektor)"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
          onOpenSettings={onOpenSettings}
        />

        <main className="px-4 sm:px-6 lg:px-8 pt-4 lg:pt-6 flex-1 flex flex-col max-w-5xl w-full mx-auto space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                audioManager.stopMurottal();
                audioManager.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Beranda</span>
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                aria-label="Pilih Juz"
                value={juz}
                onChange={(e) => setJuz(Number(e.target.value))}
                className="min-h-[48px] px-3 rounded-card bg-white border border-daun text-sm font-semibold text-tinta"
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
                className="min-h-[48px] px-3 rounded-card bg-white border border-daun text-sm font-semibold text-tinta max-w-[200px]"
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
                className="min-h-[48px] px-3 rounded-card bg-white border border-daun text-sm font-semibold text-tinta"
              >
                <option value="sesudah">Ayat Sesudahnya</option>
                <option value="sebelum">Ayat Sebelumnya</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-page border border-daun p-10 flex flex-col items-center justify-center gap-3">
              <Loader2 className="w-9 h-9 animate-spin text-sampul" />
              <span className="text-base font-bold text-tinta">Menyiapkan ayat...</span>
            </div>
          ) : errorMsg ? (
            <div className="bg-white rounded-page border border-koreksi p-6 text-center space-y-3">
              <p className="text-base font-semibold text-koreksi">{errorMsg}</p>
              <button
                type="button"
                onClick={loadQuestion}
                className="min-h-[48px] px-5 rounded-card bg-sampul text-white text-sm font-semibold"
              >
                Coba lagi
              </button>
            </div>
          ) : item ? (
            <div className="bg-white rounded-page border border-daun p-5 space-y-4">
              {/* Soal */}
              <div className="mushaf-paper border-2 border-emas rounded-card p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold bg-daun text-sampul-gelap px-3 py-1 rounded-chip">
                      {promptSurah}, Ayat {item.soal.a}
                    </span>
                    <span className="text-sm font-medium bg-white border border-daun text-tinta px-3 py-1 rounded-chip">
                      {arah === 'sebelum' ? 'Ayat sebelumnya' : 'Ayat sesudahnya'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      audioManager.playAyahAudio(item.soal.s, item.soal.a, {
                        globalAyahId: item.soal.g,
                      })
                    }
                    className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-white hover:bg-daun/40 border border-daun text-sm font-semibold text-tinta transition"
                  >
                    <Volume2 className="w-4 h-4 text-sampul" />
                    <span>Dengarkan soal</span>
                  </button>
                </div>

                <p
                  dir="rtl"
                  lang="ar"
                  style={{ fontSize: `${Math.max(arabicSize, 30)}px` }}
                  className="font-quran leading-[2.2] text-center text-tinta"
                >
                  {item.soal.t}
                </p>
              </div>

              {/* Jawaban */}
              {revealed && (
                <div className="bg-daun/45 border-2 border-sampul rounded-card p-5 sm:p-6 space-y-3 animate-pop-in">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-semibold bg-sampul text-white px-3 py-1 rounded-chip">
                      Jawaban: {ansSurah}, Ayat {item.jawaban.a}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        audioManager.playAyahAudio(item.jawaban.s, item.jawaban.a, {
                          globalAyahId: item.jawaban.g,
                        })
                      }
                      className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-white hover:bg-daun/50 border border-sampul/40 text-sm font-semibold text-sampul-gelap transition"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Dengarkan jawaban</span>
                    </button>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    style={{ fontSize: `${Math.max(arabicSize, 30)}px` }}
                    className="font-quran leading-[2.2] text-center text-sampul-gelap"
                  >
                    {item.jawaban.t}
                  </p>
                </div>
              )}

              {/* Aksi */}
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
                    className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base transition"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Buka jawaban</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    loadQuestion();
                  }}
                  className={`inline-flex items-center gap-2 min-h-[48px] px-5 rounded-card font-semibold text-base border transition ${
                    revealed
                      ? 'bg-sampul hover:bg-sampul-gelap text-white border-sampul'
                      : 'bg-halaman hover:bg-daun/50 text-tinta border-daun'
                  }`}
                >
                  <span>Soal berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </AppShell>
  );
}

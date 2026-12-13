import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Loader2,
  Play,
  RotateCcw,
  Swords,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import PlayerHeader from './PlayerHeader.jsx';
import QuizDataService from '../services/QuizDataService.js';
import { generateSambungQuestions } from '../services/QuizEngine.js';
import audioManager from '../services/AudioManager.js';

function formatDurationMs(ms) {
  const val = Number(ms) || 0;
  if (val <= 0) return '-';
  if (val < 60000) return `${(val / 1000).toFixed(1)} dtk`;
  const totalSec = Math.round(val / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}d`;
}

async function duelApi(path, method = 'GET', payload = null) {
  const res = await fetch(`./api/duel/${path}`, {
    method,
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    throw new Error('Server Duel tidak tersedia di lingkungan ini.');
  }
  if (!res.ok || data?.error) {
    throw new Error(data?.error || `HTTP ${res.status}`);
  }
  return data;
}

export default function DuelGame({
  profile,
  onBack,
  onEditProfile,
  onToggleSfx,
  onOpenSettings,
}) {
  const arabicSize = profile?.arabicSize || (profile?.audienceMode === 'dewasa' ? 28 : 32);

  const [hostName, setHostName] = useState(profile.name || 'Host');
  const [joinName, setJoinName] = useState(profile.name || 'Pemain');
  const [joinCode, setJoinCode] = useState('');
  const [juz, setJuz] = useState(30);
  const [tingkat, setTingkat] = useState('sedang');
  const [panjang, setPanjang] = useState(10);

  const [busy, setBusy] = useState(false);
  const [rematchBusy, setRematchBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [room, setRoom] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [idx, setIdx] = useState(0);
  const [skor, setSkor] = useState(0);
  const [benar, setBenar] = useState(0);
  const [chosenIdx, setChosenIdx] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  const localRoundRef = useRef(1);
  const startedAtRef = useRef(null);

  useEffect(() => {
    if (juz !== 30 && tingkat === 'mirip') setTingkat('sulit');
  }, [juz, tingkat]);

  const applyRoomUpdate = useCallback((fresh) => {
    if (!fresh?.kode) return;
    const nextRound = Number(fresh.round || 1);
    if (nextRound !== localRoundRef.current) {
      localRoundRef.current = nextRound;
      startedAtRef.current = null;
      setIdx(0);
      setSkor(0);
      setBenar(0);
      setChosenIdx(null);
      setElapsedMs(0);
    }
    setRoom(fresh);
  }, []);

  useEffect(() => {
    if (!room?.kode) return undefined;
    const timer = setInterval(async () => {
      try {
        const fresh = await duelApi(`state?kode=${encodeURIComponent(room.kode)}`);
        applyRoomUpdate(fresh);
      } catch {
        // Abaikan error polling sementara
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [room?.kode, applyRoomUpdate]);

  useEffect(() => {
    const isPlaying =
      room &&
      room.status === 'active' &&
      idx < (room.soal?.length || 0);
    if (isPlaying) {
      if (!startedAtRef.current) {
        startedAtRef.current = Date.now();
      }
      const tick = setInterval(() => {
        if (startedAtRef.current) {
          setElapsedMs(Date.now() - startedAtRef.current);
        }
      }, 500);
      return () => clearInterval(tick);
    }
    return undefined;
  }, [room, idx]);

  const buildQuestionsForJuz = async (targetJuz, targetTingkat, targetPanjang) => {
    const loaded = await QuizDataService.loadJuz(targetJuz);
    return generateSambungQuestions({
      verses: loaded.verses,
      miripMap: loaded.miripMap,
      cakupan: { tipe: 'juz' },
      arah: 'sesudah',
      tingkat:
        Number(targetJuz) === 30
          ? targetTingkat
          : targetTingkat === 'mirip'
          ? 'sulit'
          : targetTingkat,
      panjang: targetPanjang,
    });
  };

  const handleCreateRoom = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const cleanName = hostName.trim() || 'Host';
      const soal = await buildQuestionsForJuz(juz, tingkat, panjang);
      if (!soal.length) {
        throw new Error('Gagal menyiapkan soal duel.');
      }
      const created = await duelApi('create', 'POST', {
        nama: cleanName,
        tingkat,
        panjang: soal.length,
        cakupan: { tipe: 'juz', juz },
        arah: 'sesudah',
        soal,
      });
      localRoundRef.current = Number(created.round || 1);
      startedAtRef.current = null;
      setPlayerName(cleanName);
      setRoom(created);
      setIdx(0);
      setSkor(0);
      setBenar(0);
      setChosenIdx(null);
      setElapsedMs(0);
    } catch (err) {
      setErrorMsg(
        err?.message ||
          'Server Duel tidak terjangkau. Pastikan mengakses lewat quranplay.lukmanisme.my.id.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setErrorMsg('Masukkan kode room lima huruf.');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const cleanName = joinName.trim() || 'Pemain';
      const joined = await duelApi('join', 'POST', { kode: code, nama: cleanName });
      localRoundRef.current = Number(joined.round || 1);
      startedAtRef.current = null;
      setPlayerName(cleanName);
      setRoom(joined);
      setIdx(0);
      setSkor(0);
      setBenar(0);
      setChosenIdx(null);
      setElapsedMs(0);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal bergabung ke room.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartDuel = async () => {
    if (!room) return;
    setErrorMsg('');
    try {
      const updated = await duelApi('start', 'POST', {
        kode: room.kode,
        nama: playerName,
      });
      startedAtRef.current = Date.now();
      setElapsedMs(0);
      applyRoomUpdate(updated);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal memulai duel.');
    }
  };

  const handleRematch = async () => {
    if (!room) return;
    setErrorMsg('');
    setRematchBusy(true);
    try {
      const roomJuz = Number(room.cakupan?.juz || 30);
      const soal = await buildQuestionsForJuz(
        roomJuz,
        room.tingkat || 'sedang',
        room.panjang || 10
      );
      if (!soal.length) {
        throw new Error('Gagal menyiapkan soal baru.');
      }
      const rematched = await duelApi('rematch', 'POST', {
        kode: room.kode,
        nama: playerName,
        soal,
      });
      applyRoomUpdate(rematched);
    } catch (err) {
      setErrorMsg(err?.message || 'Gagal mengulang duel.');
    } finally {
      setRematchBusy(false);
    }
  };

  const selectOption = useCallback(
    async (optIdx) => {
      if (!room || chosenIdx !== null) return;
      const item = room.soal[idx];
      if (!item) return;
      const chosen = item.pilihan[optIdx];
      if (!chosen) return;

      const isOk = Boolean(chosen.benar);
      if (isOk && profile.sfxEnabled) {
        audioManager.playCorrect();
      } else if (!isOk && typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(40);
      }

      const nextSkor = skor + (isOk ? 10 : 0);
      const nextBenar = benar + (isOk ? 1 : 0);
      const nextIdx = idx + 1;
      const done = nextIdx >= room.soal.length;
      const durasiMs = startedAtRef.current
        ? Math.max(0, Date.now() - startedAtRef.current)
        : 0;

      setChosenIdx(optIdx);
      setSkor(nextSkor);
      setBenar(nextBenar);
      if (done) setElapsedMs(durasiMs);

      duelApi('answer', 'POST', {
        kode: room.kode,
        nama: playerName,
        skor: nextSkor,
        benar: nextBenar,
        progres: nextIdx,
        selesai: done,
        durasi_ms: durasiMs,
      })
        .then((up) => {
          applyRoomUpdate(up);
        })
        .catch(() => {});

      setTimeout(() => {
        setIdx(nextIdx);
        setChosenIdx(null);
      }, 650);
    },
    [room, chosenIdx, idx, skor, benar, playerName, profile.sfxEnabled, applyRoomUpdate]
  );

  const duelRef = useRef({ room, idx, chosenIdx, selectOption });
  duelRef.current = { room, idx, chosenIdx, selectOption };

  useEffect(() => {
    const onKey = (e) => {
      const d = duelRef.current;
      if (!d.room || d.room.status !== 'active' || d.idx >= d.room.soal.length) return;
      if (e.key >= '1' && e.key <= '4' && d.chosenIdx === null) {
        d.selectOption(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const leaveRoom = () => {
    audioManager.stopMurottal();
    startedAtRef.current = null;
    localRoundRef.current = 1;
    setRoom(null);
    setChosenIdx(null);
    setElapsedMs(0);
  };

  const renderScoreboard = (peserta = [], totalSoal = 0) => (
    <div className="overflow-x-auto rounded-card border border-daun bg-halaman">
      <table className="w-full text-sm text-left">
        <thead className="bg-daun/70 text-tinta font-bold">
          <tr>
            <th className="px-3 py-2.5">#</th>
            <th className="px-3 py-2.5">Pemain</th>
            <th className="px-3 py-2.5">Skor</th>
            <th className="px-3 py-2.5">Durasi</th>
            <th className="px-3 py-2.5">Progres</th>
            <th className="px-3 py-2.5">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-daun bg-white">
          {peserta.map((pt, rankIdx) => (
            <tr key={pt.nama} className="font-medium text-tinta">
              <td className="px-3 py-2.5 font-bold text-sampul-gelap">{rankIdx + 1}</td>
              <td className="px-3 py-2.5 font-bold text-tinta">{pt.nama}</td>
              <td className="px-3 py-2.5">{pt.skor}</td>
              <td className="px-3 py-2.5 whitespace-nowrap text-tinta/75">
                {formatDurationMs(pt.durasi_ms)}
              </td>
              <td className="px-3 py-2.5">
                {totalSoal ? `${pt.progres}/${totalSoal}` : pt.progres}
              </td>
              <td className="px-3 py-2.5">
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-chip text-sm font-semibold ${
                    pt.selesai
                      ? 'bg-daun text-sampul-gelap'
                      : 'bg-emas/15 text-tinta border border-emas'
                  }`}
                >
                  {pt.selesai ? 'Selesai' : 'Main'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <AppShell wide>
      <div className="flex-1 flex flex-col pb-10">
        <PlayerHeader
          profile={profile}
          subtitle="Mode Duel Room"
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
                if (room) leaveRoom();
                else onBack();
              }}
              className="inline-flex items-center gap-1.5 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-sm font-semibold text-tinta transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{room ? 'Keluar room' : 'Beranda'}</span>
            </button>
            <h1 className="text-lg font-bold text-tinta flex items-center gap-2">
              <Swords className="w-5 h-5 text-bantuan" />
              <span>Duel Lokal Multi-Perangkat</span>
            </h1>
          </div>

          {errorMsg && (
            <p className="text-sm font-semibold text-koreksi bg-koreksi/10 border border-koreksi rounded-card px-4 py-3">
              {errorMsg}
            </p>
          )}

          {!room ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Buat Room */}
              <div className="bg-white rounded-page border border-daun p-5 space-y-3.5">
                <h2 className="text-lg font-bold text-tinta">Buat Room Duel</h2>
                <p className="text-sm text-tinta/75">
                  Semua peserta mengerjakan paket soal yang sama secara bersamaan.
                </p>

                <label className="block space-y-1">
                  <span className="block text-sm font-semibold text-tinta">
                    Nama Anda
                  </span>
                  <input
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-base text-tinta"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="block text-sm font-semibold text-tinta">
                      Juz
                    </span>
                    <select
                      value={juz}
                      onChange={(e) => setJuz(Number(e.target.value))}
                      className="w-full min-h-[48px] px-2.5 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                    >
                      {Array.from({ length: 30 }, (_, i) => 30 - i).map((n) => (
                        <option key={n} value={n}>
                          Juz {n}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="block text-sm font-semibold text-tinta">
                      Jumlah soal
                    </span>
                    <select
                      value={panjang}
                      onChange={(e) => setPanjang(Number(e.target.value))}
                      className="w-full min-h-[48px] px-2.5 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                    >
                      <option value={5}>5 soal</option>
                      <option value={10}>10 soal</option>
                      <option value={15}>15 soal</option>
                    </select>
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="block text-sm font-semibold text-tinta">
                    Tingkat kesulitan
                  </span>
                  <select
                    value={tingkat}
                    onChange={(e) => setTingkat(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-sm text-tinta"
                  >
                    <option value="mudah">Mudah</option>
                    <option value="sedang">Sedang</option>
                    <option value="sulit">Sulit</option>
                    {juz === 30 && <option value="mirip">Mirip (lafal serupa)</option>}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateRoom}
                  className="w-full min-h-[48px] py-3 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-2 transition"
                >
                  {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span>Buat room baru</span>
                </button>
              </div>

              {/* Gabung Room */}
              <div className="bg-white rounded-page border border-daun p-5 space-y-3.5">
                <h2 className="text-lg font-bold text-tinta">Gabung Room Duel</h2>
                <p className="text-sm text-tinta/75">
                  Masukkan kode lima huruf dari pembuat room.
                </p>

                <label className="block space-y-1">
                  <span className="block text-sm font-semibold text-tinta">
                    Nama Anda
                  </span>
                  <input
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-semibold text-base text-tinta"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="block text-sm font-semibold text-tinta">
                    Kode room
                  </span>
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: A7K2M"
                    maxLength={8}
                    className="w-full min-h-[48px] px-3 rounded-card bg-halaman border border-daun font-bold text-lg text-tinta"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleJoinRoom}
                  className="w-full min-h-[48px] py-3 rounded-card bg-bantuan hover:opacity-95 text-white font-semibold text-base flex items-center justify-center gap-2 transition"
                >
                  <Users className="w-5 h-5" />
                  <span>Gabung room</span>
                </button>
              </div>
            </div>
          ) : room.status === 'waiting' ? (
            <div className="bg-white rounded-page border border-daun p-5 text-center space-y-4">
              <div className="space-y-2">
                <span className="block text-sm font-semibold text-tinta/75">
                  Kode room duel, Ronde {room.round || 1}
                </span>
                <div className="text-3xl font-bold text-sampul-gelap bg-daun/60 border border-sampul rounded-card py-2.5 px-6 inline-block">
                  {room.kode}
                </div>
                <p className="text-sm text-tinta/75">
                  Juz {room.cakupan?.juz || 30}, tingkat {room.tingkat}, {room.panjang} soal
                </p>
              </div>

              {renderScoreboard(room.peserta, room.panjang)}

              <div className="flex items-center justify-center gap-2 flex-wrap">
                {room.host_nama === playerName ? (
                  <button
                    type="button"
                    onClick={handleStartDuel}
                    className="min-h-[48px] px-6 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base transition"
                  >
                    Mulai duel sekarang
                  </button>
                ) : (
                  <span className="text-sm font-semibold bg-emas/15 text-tinta border border-emas px-4 py-2 rounded-card">
                    Menunggu host ({room.host_nama}) memulai...
                  </span>
                )}
              </div>
            </div>
          ) : room.status === 'finished' || idx >= room.soal.length ? (
            <div className="bg-white rounded-page border-2 border-sampul p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-lg font-bold text-tinta">
                    Klasemen Duel ({room.kode}), Ronde {room.round || 1}
                  </h2>
                  <p className="text-sm text-tinta/75">
                    {room.status === 'finished'
                      ? 'Semua peserta telah selesai.'
                      : 'Anda sudah selesai. Menunggu peserta lain...'}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold bg-daun text-sampul-gelap px-3.5 py-1.5 rounded-chip">
                  <Clock className="w-4 h-4" />
                  <span>Durasi Anda: {formatDurationMs(elapsedMs)}</span>
                </span>
              </div>

              {renderScoreboard(room.peserta, room.panjang)}

              <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                {room.host_nama === playerName ? (
                  <button
                    type="button"
                    disabled={rematchBusy}
                    onClick={() => {
                      audioManager.playClick();
                      handleRematch();
                    }}
                    className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-card bg-sampul hover:bg-sampul-gelap disabled:opacity-75 text-white font-semibold text-base transition"
                  >
                    {rematchBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    <span>Main lagi (soal baru)</span>
                  </button>
                ) : (
                  <span className="text-sm font-semibold bg-emas/15 text-tinta border border-emas px-3.5 py-2 rounded-card">
                    Menunggu host ({room.host_nama}) memulai ulang...
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    leaveRoom();
                  }}
                  className="min-h-[48px] px-4 rounded-card bg-halaman hover:bg-daun/50 text-sm font-semibold text-tinta border border-daun transition"
                >
                  Keluar room
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const item = room.soal[idx];
              const answered = chosenIdx !== null;
              return (
                <div className="bg-white rounded-page border border-daun p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-sm font-semibold bg-daun text-sampul-gelap px-3 py-1 rounded-chip">
                      Duel {room.kode}, Soal {idx + 1} dari {room.soal.length}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold bg-halaman border border-daun text-tinta px-3 py-1 rounded-chip">
                      <Clock className="w-4 h-4 text-sampul" />
                      <span>{formatDurationMs(elapsedMs)}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        audioManager.playAyahAudio(item.soal.s, item.soal.a, {
                          globalAyahId: item.soal.g,
                        })
                      }
                      className="inline-flex items-center gap-1.5 min-h-[48px] px-3.5 rounded-card bg-halaman hover:bg-daun/50 text-tinta text-sm font-semibold border border-daun transition"
                    >
                      <Volume2 className="w-4 h-4 text-sampul" />
                      <span>Dengarkan</span>
                    </button>
                    <span className="text-sm font-semibold bg-daun/60 text-tinta px-3 py-1 rounded-chip">
                      Skor: {skor}
                    </span>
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
                      {item.soal.t}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {item.pilihan.map((op, i) => {
                      const isThis = chosenIdx === i;
                      const isWrongOption = answered && isThis && !op.benar;
                      let style = 'bg-white border-daun hover:bg-halaman text-tinta';
                      if (answered) {
                        if (op.benar) style = 'bg-daun/60 border-sampul text-sampul-gelap';
                        else if (isThis) style = 'bg-koreksi/10 border-koreksi text-koreksi animate-shake';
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
                            dir="rtl"
                            lang="ar"
                            className="font-quran text-[24px] leading-[1.95] flex-1 text-right"
                          >
                            {op.t}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {renderScoreboard(room.peserta, room.panjang)}
                </div>
              );
            })()
          )}
        </main>
      </div>
    </AppShell>
  );
}

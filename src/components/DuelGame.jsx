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
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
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
}) {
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
        // Abaikan polling error sementara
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
          'Server Duel tidak terjangkau. Pastikan mengakses lewat WeCHIP (quranplay.lukmanisme.my.id).'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async () => {
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setErrorMsg('Masukkan kode room 5 huruf.');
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
      if (profile.sfxEnabled) {
        if (isOk) audioManager.playCorrect();
        else audioManager.playWrong();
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
    <div className="overflow-x-auto rounded-2xl border border-sky-200 bg-sky-50/50">
      <table className="w-full text-xs text-left">
        <thead className="bg-sky-100 text-sky-900 font-black">
          <tr>
            <th className="px-2.5 py-2">#</th>
            <th className="px-2.5 py-2">Pemain</th>
            <th className="px-2.5 py-2">Skor</th>
            <th className="px-2.5 py-2">Durasi</th>
            <th className="px-2.5 py-2">Progres</th>
            <th className="px-2.5 py-2">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-sky-100">
          {peserta.map((pt, rankIdx) => (
            <tr key={pt.nama} className="font-bold text-slate-700">
              <td className="px-2.5 py-2 font-black text-sky-700">{rankIdx + 1}</td>
              <td className="px-2.5 py-2 font-black text-slate-800">{pt.nama}</td>
              <td className="px-2.5 py-2">{pt.skor}</td>
              <td className="px-2.5 py-2 whitespace-nowrap text-slate-600">
                {formatDurationMs(pt.durasi_ms)}
              </td>
              <td className="px-2.5 py-2">
                {totalSoal ? `${pt.progres}/${totalSoal}` : pt.progres}
              </td>
              <td className="px-2.5 py-2">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    pt.selesai
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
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
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col pb-8">
        <PlayerHeader
          profile={profile}
          subtitle="Mode Duel Room"
          onEditProfile={onEditProfile}
          onToggleSfx={onToggleSfx}
        />

        <main className="px-4 pt-3 flex-1 flex flex-col max-w-3xl w-full mx-auto space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                if (room) leaveRoom();
                else onBack();
              }}
              className="btn-3d inline-flex items-center gap-1 bg-white hover:bg-sky-50 px-3 py-1.5 rounded-xl border-2 border-sky-300 border-b-4 text-xs font-extrabold text-sky-800 shadow-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{room ? 'Keluar Room' : 'Beranda'}</span>
            </button>
            <h1 className="text-base font-black text-slate-800 flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-rose-500" />
              <span>Duel Lokal Multi-Perangkat</span>
            </h1>
          </div>

          {errorMsg && (
            <p className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-2xl px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          {!room ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Buat Room */}
              <div className="bg-white/95 rounded-3xl border-2 border-sky-200 border-b-[6px] shadow-lg p-4 space-y-3">
                <h2 className="text-base font-black text-slate-800">Buat Room Duel</h2>
                <p className="text-xs font-bold text-slate-500">
                  Semua peserta mengerjakan paket soal yang sama secara bersamaan.
                </p>

                <label className="block">
                  <span className="block text-xs font-extrabold text-slate-600 mb-1">
                    Nama Anda
                  </span>
                  <input
                    value={hostName}
                    onChange={(e) => setHostName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="block text-xs font-extrabold text-slate-600 mb-1">
                      Juz
                    </span>
                    <select
                      value={juz}
                      onChange={(e) => setJuz(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-xs"
                    >
                      {Array.from({ length: 30 }, (_, i) => 30 - i).map((n) => (
                        <option key={n} value={n}>
                          Juz {n}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="block text-xs font-extrabold text-slate-600 mb-1">
                      Jumlah Soal
                    </span>
                    <select
                      value={panjang}
                      onChange={(e) => setPanjang(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-xs"
                    >
                      <option value={5}>5 soal</option>
                      <option value={10}>10 soal</option>
                      <option value={15}>15 soal</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="block text-xs font-extrabold text-slate-600 mb-1">
                    Tingkat Kesulitan
                  </span>
                  <select
                    value={tingkat}
                    onChange={(e) => setTingkat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-xs"
                  >
                    <option value="mudah">Mudah</option>
                    <option value="sedang">Sedang</option>
                    <option value="sulit">Sulit</option>
                    {juz === 30 && <option value="mirip">Mirip (Lafal Serupa)</option>}
                  </select>
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCreateRoom}
                  className="btn-3d w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm border-2 border-emerald-600 border-b-4 flex items-center justify-center gap-2"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  <span>Buat Room Baru</span>
                </button>
              </div>

              {/* Gabung Room */}
              <div className="bg-white/95 rounded-3xl border-2 border-rose-200 border-b-[6px] shadow-lg p-4 space-y-3">
                <h2 className="text-base font-black text-slate-800">Gabung Room Duel</h2>
                <p className="text-xs font-bold text-slate-500">
                  Masukkan kode 5 huruf dari pembuat room.
                </p>

                <label className="block">
                  <span className="block text-xs font-extrabold text-slate-600 mb-1">
                    Nama Anda
                  </span>
                  <input
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-bold text-sm"
                  />
                </label>

                <label className="block">
                  <span className="block text-xs font-extrabold text-slate-600 mb-1">
                    Kode Room
                  </span>
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: A7K2M"
                    maxLength={8}
                    className="w-full px-3 py-2 rounded-xl bg-sky-50 border-2 border-sky-200 font-black text-base tracking-widest uppercase"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleJoinRoom}
                  className="btn-3d w-full py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm border-2 border-rose-600 border-b-4 flex items-center justify-center gap-2"
                >
                  <Users className="w-4 h-4" />
                  <span>Gabung Room</span>
                </button>
              </div>
            </div>
          ) : room.status === 'waiting' ? (
            <div className="bg-white/95 rounded-3xl border-2 border-sky-200 border-b-[6px] shadow-lg p-5 text-center space-y-4">
              <div>
                <span className="text-xs font-extrabold uppercase text-slate-500">
                  Kode Room Duel • Ronde {room.round || 1}
                </span>
                <div className="text-3xl font-black tracking-[0.25em] text-emerald-700 bg-emerald-50 border-2 border-emerald-300 rounded-2xl py-2.5 px-6 inline-block mt-1">
                  {room.kode}
                </div>
                <p className="text-xs font-bold text-slate-500 mt-2">
                  Juz {room.cakupan?.juz || 30} • Tingkat: {room.tingkat} • {room.panjang} soal
                </p>
              </div>

              {renderScoreboard(room.peserta, room.panjang)}

              <div className="flex items-center justify-center gap-2 flex-wrap">
                {room.host_nama === playerName ? (
                  <button
                    type="button"
                    onClick={handleStartDuel}
                    className="btn-3d px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm border-2 border-emerald-600 border-b-4"
                  >
                    Mulai Duel Sekarang
                  </button>
                ) : (
                  <span className="text-xs font-black bg-amber-100 text-amber-800 px-3 py-2 rounded-xl">
                    Menunggu host ({room.host_nama}) memulai...
                  </span>
                )}
              </div>
            </div>
          ) : room.status === 'finished' || idx >= room.soal.length ? (
            <div className="bg-white/95 rounded-3xl border-2 border-emerald-300 border-b-[6px] shadow-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h2 className="text-lg font-black text-slate-800">
                    Klasemen Duel ({room.kode}) • Ronde {room.round || 1}
                  </h2>
                  <p className="text-xs font-bold text-slate-500">
                    {room.status === 'finished'
                      ? 'Semua peserta telah selesai.'
                      : 'Kamu sudah selesai. Menunggu peserta lain...'}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-black bg-sky-100 text-sky-800 px-3 py-1 rounded-full">
                  <Clock className="w-3.5 h-3.5" />
                  Waktumu: {formatDurationMs(elapsedMs)}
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
                    className="btn-3d inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-75 text-white font-black text-sm border-2 border-emerald-600 border-b-4"
                  >
                    {rematchBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RotateCcw className="w-4 h-4" />
                    )}
                    <span>Main Lagi? (Soal Baru)</span>
                  </button>
                ) : (
                  <span className="text-xs font-black bg-amber-100 text-amber-800 px-3 py-2 rounded-xl">
                    Menunggu host ({room.host_nama}) menekan Main Lagi...
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    leaveRoom();
                  }}
                  className="btn-3d px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 border-2 border-slate-300 border-b-4"
                >
                  Keluar Room
                </button>
              </div>
            </div>
          ) : (
            (() => {
              const item = room.soal[idx];
              const answered = chosenIdx !== null;
              return (
                <div className="bg-white/95 rounded-3xl border-2 border-sky-200 border-b-[6px] shadow-lg p-4 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-black bg-rose-100 text-rose-800 px-3 py-1 rounded-full">
                      Duel {room.kode} • Soal {idx + 1}/{room.soal.length}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-black bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full">
                      <Clock className="w-3.5 h-3.5" />
                      {formatDurationMs(elapsedMs)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        audioManager.playAyahAudio(item.soal.s, item.soal.a, {
                          globalAyahId: item.soal.g,
                        })
                      }
                      className="btn-3d inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-100 text-sky-800 text-xs font-extrabold border border-sky-300"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Putar</span>
                    </button>
                    <span className="text-xs font-black bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
                      Skor: {skor}
                    </span>
                  </div>

                  <div
                    dir="rtl"
                    lang="ar"
                    className="bg-amber-50/70 border-2 border-amber-200 rounded-2xl p-4 text-center"
                  >
                    <p className="font-arabic text-2xl sm:text-3xl leading-[2.1] text-slate-900">
                      {item.soal.t}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {item.pilihan.map((op, i) => {
                      const isThis = chosenIdx === i;
                      let style = 'bg-white border-sky-200 hover:border-sky-400 text-slate-800';
                      if (answered) {
                        if (op.benar) style = 'bg-emerald-50 border-emerald-500 text-emerald-950';
                        else if (isThis) style = 'bg-rose-50 border-rose-500 text-rose-900';
                        else style = 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
                      }
                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={answered}
                          onClick={() => selectOption(i)}
                          className={`btn-3d w-full rounded-2xl border-2 border-b-4 p-3 flex items-center justify-between gap-3 ${style}`}
                        >
                          <span className="w-7 h-7 rounded-xl bg-sky-100 text-sky-800 font-black text-xs flex items-center justify-center shrink-0">
                            {i + 1}
                          </span>
                          <span
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-xl leading-[1.9] flex-1 text-right"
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
    </SkyBackground>
  );
}

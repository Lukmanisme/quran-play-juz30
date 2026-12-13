import React, { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Check,
  UserPlus,
  Users,
  Trash2,
  Pencil,
  BookOpen,
} from 'lucide-react';
import AppShell from './AppShell.jsx';
import AvatarBot, { BOT_COLORS, BOT_HATS } from './AvatarBot.jsx';
import StorageService from '../services/StorageService.js';
import audioManager from '../services/AudioManager.js';

export default function LoginProfile({
  profile,
  onSaveAndStart,
  onCreateProfile,
  onSwitchProfile,
  onDeleteProfile,
  onToggleSfx,
}) {
  const [savedProfiles, setSavedProfiles] = useState(() => StorageService.listProfiles());
  const hasExisting = savedProfiles.length > 0 && Boolean(profile.name);
  const [formMode, setFormMode] = useState(() => (hasExisting ? 'edit' : 'new'));

  const [step, setStep] = useState(1); // 1: Nama, 2: Anak/Dewasa, 3: Avatar / Ukuran Arab
  const [name, setName] = useState(() => (hasExisting ? profile.name || '' : ''));
  const [audienceMode, setAudienceMode] = useState(() =>
    hasExisting && profile.audienceMode === 'dewasa' ? 'dewasa' : 'anak'
  );
  const [arabicSize, setArabicSize] = useState(
    () => profile.arabicSize || (profile.audienceMode === 'dewasa' ? 28 : 32)
  );
  const [botColor, setBotColor] = useState(profile.botColor || 'blue_light');
  const [botHat, setBotHat] = useState(
    BOT_HATS.some((h) => h.id === profile.botHat) ? profile.botHat : 'peci_putih'
  );
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const stageCounts = useMemo(() => {
    const map = new Map();
    for (const p of savedProfiles) {
      const done = Object.values(p.stageProgress || {}).filter(
        (entry) => (entry?.stars || 0) > 0
      ).length;
      map.set(p.id, done);
    }
    return map;
  }, [savedProfiles]);

  const switchFormMode = (nextMode) => {
    audioManager.playClick();
    setError('');
    setStep(1);
    setFormMode(nextMode);
    if (nextMode === 'new') {
      setName('');
      setAudienceMode('anak');
      setArabicSize(32);
      setBotColor('blue_light');
      setBotHat('peci_putih');
    } else {
      const curMode = profile.audienceMode === 'dewasa' ? 'dewasa' : 'anak';
      setName(profile.name || '');
      setAudienceMode(curMode);
      setArabicSize(profile.arabicSize || (curMode === 'anak' ? 32 : 28));
      setBotColor(profile.botColor || 'blue_light');
      setBotHat(BOT_HATS.some((h) => h.id === profile.botHat) ? profile.botHat : 'peci_putih');
    }
  };

  const handleSelectMode = (mode) => {
    audioManager.playClick();
    setAudienceMode(mode);
    setArabicSize(mode === 'anak' ? 32 : 28);
  };

  const handleNextStep = () => {
    if (step === 1) {
      const trimmed = name.trim();
      if (!trimmed) {
        setError('Mohon tulis nama panggilan terlebih dahulu.');
        return;
      }
      setError('');
      audioManager.playClick();
      setStep(2);
      return;
    }
    if (step === 2) {
      audioManager.playClick();
      setStep(3);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setStep(1);
      setError('Mohon tulis nama panggilan terlebih dahulu.');
      return;
    }
    audioManager.playCorrect();
    if (formMode === 'new' || !profile.name) {
      onCreateProfile({
        name: trimmed,
        botColor,
        botHat,
        audienceMode,
        arabicSize,
        sfxEnabled: profile.sfxEnabled,
        sortOrder: profile.sortOrder,
      });
    } else {
      onSaveAndStart({
        ...profile,
        name: trimmed,
        botColor,
        botHat,
        audienceMode,
        arabicSize,
      });
    }
  };

  const handleConfirmDelete = (id) => {
    setConfirmDeleteId(null);
    onDeleteProfile(id);
    const updated = StorageService.listProfiles();
    setSavedProfiles(updated);
    if (updated.length === 0) {
      setFormMode('new');
      setStep(1);
      setName('');
    }
  };

  return (
    <AppShell>
      <div className="flex-1 flex flex-col px-4 pt-4 pb-10 max-w-lg w-full mx-auto space-y-5">
        {/* Bar Atas */}
        <header className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 bg-white border border-daun px-3.5 py-2 rounded-chip">
            <BookOpen className="w-4 h-4 text-sampul" />
            <span className="font-bold text-sm text-tinta">Qur&apos;an Play</span>
          </div>

          <button
            type="button"
            onClick={() => {
              onToggleSfx();
              audioManager.playClick();
            }}
            aria-label={profile.sfxEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            className="inline-flex items-center gap-2 min-h-[48px] bg-white hover:bg-daun/40 px-3.5 rounded-card border border-daun text-tinta font-semibold text-sm transition"
          >
            {profile.sfxEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-sampul" />
                <span>Suara aktif</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-tinta/55" />
                <span>Suara mati</span>
              </>
            )}
          </button>
        </header>

        {/* Judul */}
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-tinta">
            Qur&apos;an Play Nusantara
          </h1>
          <p className="text-sm text-tinta/75">
            Latihan menyusun ayat dan murajaah Juz 1 hingga Juz 30
          </p>
        </div>

        {/* Pemilih Pemain Tersimpan (perangkat bersama) */}
        {savedProfiles.length > 0 && (
          <section className="bg-white rounded-page border border-daun p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-sampul" />
                <span className="text-sm font-bold text-tinta">
                  Pilih pemain tersimpan ({savedProfiles.length})
                </span>
              </div>
              <span className="text-sm text-tinta/65">
                Progres terpisah per nama
              </span>
            </div>

            <div className="divide-y divide-daun border border-daun rounded-card overflow-hidden max-h-56 overflow-y-auto">
              {savedProfiles.map((p) => {
                const isActive = p.id === profile.id;
                const doneCount = stageCounts.get(p.id) || 0;
                const isConfirmingDelete = confirmDeleteId === p.id;
                const isKidsProfile = p.audienceMode !== 'dewasa';
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 p-3 transition ${
                      isActive ? 'bg-daun/50' : 'bg-white hover:bg-halaman'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        audioManager.playClick();
                        onSwitchProfile(p.id);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[48px]"
                    >
                      <AvatarBot
                        colorId={p.botColor}
                        hatId={p.botHat}
                        size="xs"
                        animate={false}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-base text-tinta truncate">
                            {p.name}
                          </span>
                          <span className="text-sm font-medium bg-halaman border border-daun text-tinta/80 px-2 py-0.5 rounded-chip">
                            {isKidsProfile ? 'Anak' : 'Dewasa'}
                          </span>
                          {isActive && (
                            <span className="text-sm font-semibold bg-sampul text-white px-2.5 py-0.5 rounded-chip">
                              Aktif
                            </span>
                          )}
                        </div>
                        <span className="block text-sm text-tinta/70">
                          {isKidsProfile
                            ? `${doneCount} bagian selesai, ${p.coins || 0} koin`
                            : `${doneCount} bagian selesai`}
                        </span>
                      </div>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(p.id)}
                          className="min-h-[48px] px-3 rounded-card bg-koreksi text-white text-sm font-semibold"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[48px] px-3 rounded-card bg-halaman border border-daun text-tinta text-sm font-semibold"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          audioManager.playClick();
                          setConfirmDeleteId(p.id);
                        }}
                        title={`Hapus profil ${p.name}`}
                        aria-label={`Hapus profil ${p.name}`}
                        className="w-12 h-12 rounded-card text-tinta/55 hover:text-koreksi hover:bg-koreksi/10 flex items-center justify-center transition shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Kartu Profil / 3-Step Onboarding */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-page border border-daun p-5 space-y-4"
        >
          {hasExisting && (
            <div className="grid grid-cols-2 gap-2 bg-halaman p-1.5 rounded-card border border-daun">
              <button
                type="button"
                onClick={() => switchFormMode('edit')}
                className={`min-h-[48px] px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
                  formMode === 'edit'
                    ? 'bg-sampul text-white'
                    : 'text-tinta hover:bg-daun/40'
                }`}
              >
                <Pencil className="w-4 h-4" />
                <span>Edit profil</span>
              </button>
              <button
                type="button"
                onClick={() => switchFormMode('new')}
                className={`min-h-[48px] px-3 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition ${
                  formMode === 'new'
                    ? 'bg-sampul text-white'
                    : 'text-tinta hover:bg-daun/40'
                }`}
              >
                <UserPlus className="w-4 h-4" />
                <span>Pemain baru</span>
              </button>
            </div>
          )}

          {/* Indikator 3 Langkah */}
          <div className="flex items-center justify-between gap-2 border-b border-daun pb-3">
            <span className="text-sm font-semibold text-sampul-gelap">
              Langkah {step} dari 3
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    if (s > 1 && !name.trim()) {
                      setError('Mohon tulis nama panggilan terlebih dahulu.');
                      return;
                    }
                    setError('');
                    audioManager.playClick();
                    setStep(s);
                  }}
                  aria-label={`Langkah ${s}`}
                  className={`h-3 rounded-chip transition-all ${
                    step === s
                      ? 'w-8 bg-sampul'
                      : s < step
                      ? 'w-4 bg-sampul/50'
                      : 'w-4 bg-daun'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Langkah 1: Nama */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="player-name"
                  className="block text-base font-bold text-tinta mb-2"
                >
                  {formMode === 'new' ? 'Siapa nama Anda?' : 'Nama panggilan'}
                </label>
                <input
                  id="player-name"
                  type="text"
                  maxLength={20}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Contoh: Aisyah, Zaid..."
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-card bg-halaman border border-daun focus:border-bantuan focus:bg-white focus:outline-none font-semibold text-tinta placeholder:text-tinta/45 text-base transition"
                />
                {error && (
                  <p className="text-sm font-semibold text-koreksi mt-1.5 animate-shake">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleNextStep}
                className="w-full min-h-[48px] py-3 px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-2 transition"
              >
                <span>Lanjut</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Langkah 2: Anak-anak vs Dewasa */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-base font-bold text-tinta">
                  Siapa yang akan bermain?
                </h2>
                <p className="text-sm text-tinta/75">
                  Pilihan ini dapat diubah kapan saja lewat Pengaturan.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => handleSelectMode('anak')}
                  className={`w-full min-h-[84px] text-left p-4 rounded-card border-2 transition ${
                    audienceMode === 'anak'
                      ? 'bg-daun/55 border-sampul'
                      : 'bg-halaman border-daun hover:bg-daun/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-base text-tinta">Anak-anak</span>
                    {audienceMode === 'anak' && (
                      <span className="text-sm font-semibold bg-sampul text-white px-2.5 py-0.5 rounded-chip">
                        Dipilih
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-tinta/80 mt-1">
                    Empat pilihan kata besar, teman avatar, bintang, dan koin semangat.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectMode('dewasa')}
                  className={`w-full min-h-[84px] text-left p-4 rounded-card border-2 transition ${
                    audienceMode === 'dewasa'
                      ? 'bg-daun/55 border-sampul'
                      : 'bg-halaman border-daun hover:bg-daun/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-base text-tinta">Dewasa</span>
                    {audienceMode === 'dewasa' && (
                      <span className="text-sm font-semibold bg-sampul text-white px-2.5 py-0.5 rounded-chip">
                        Dipilih
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-tinta/80 mt-1">
                    Enam pilihan kata, fokus penuh tanpa koin atau konfeti, ukuran Arab fleksibel.
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    setStep(1);
                  }}
                  className="min-h-[48px] px-4 rounded-card bg-halaman hover:bg-daun/40 border border-daun text-tinta font-semibold text-sm flex items-center justify-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="min-h-[48px] px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-1.5"
                >
                  <span>Lanjut</span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}

          {/* Langkah 3: Kustomisasi Avatar (Anak) atau Ukuran Arab (Dewasa) */}
          {step === 3 && (
            <div className="space-y-4">
              {audienceMode === 'anak' ? (
                <>
                  <div className="flex justify-center py-1">
                    <AvatarBot
                      colorId={botColor}
                      hatId={botHat}
                      size="lg"
                      mood="happy"
                      animate={false}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-tinta">Warna avatar</span>
                      <span className="text-sm text-sampul-gelap font-semibold">
                        {BOT_COLORS.find((c) => c.id === botColor)?.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                      {BOT_COLORS.map((color) => {
                        const selected = botColor === color.id;
                        return (
                          <button
                            key={color.id}
                            type="button"
                            title={color.label}
                            aria-label={`Warna ${color.label}`}
                            onClick={() => {
                              audioManager.playClick();
                              setBotColor(color.id);
                            }}
                            style={{ backgroundColor: color.body }}
                            className={`min-w-[44px] min-h-[44px] aspect-square rounded-chip flex items-center justify-center border-2 transition ${
                              selected
                                ? 'border-tinta scale-105'
                                : 'border-white opacity-90 hover:opacity-100'
                            }`}
                          >
                            {selected && <Check className="w-5 h-5 text-white" strokeWidth={3} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <span className="block text-sm font-bold text-tinta mb-2">
                      Penutup kepala
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {BOT_HATS.map((hat) => {
                        const selected = botHat === hat.id;
                        return (
                          <button
                            key={hat.id}
                            type="button"
                            onClick={() => {
                              audioManager.playClick();
                              setBotHat(hat.id);
                            }}
                            className={`min-h-[48px] px-3 py-2 rounded-card border text-sm font-semibold transition text-center ${
                              selected
                                ? 'bg-daun border-sampul text-sampul-gelap'
                                : 'bg-halaman border-daun text-tinta hover:bg-daun/35'
                            }`}
                          >
                            {hat.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="onboarding-arabic-size" className="text-base font-bold text-tinta">
                        Ukuran teks Arab
                      </label>
                      <span className="text-sm font-semibold text-sampul-gelap">
                        {arabicSize} px
                      </span>
                    </div>
                    <input
                      id="onboarding-arabic-size"
                      type="range"
                      min={22}
                      max={40}
                      step={2}
                      value={arabicSize}
                      onChange={(e) => setArabicSize(Number(e.target.value))}
                      className="w-full accent-sampul cursor-pointer"
                    />
                  </div>

                  <div className="mushaf-paper rounded-card border-2 border-emas p-4 text-center">
                    <p
                      dir="rtl"
                      lang="ar"
                      style={{ fontSize: `${arabicSize}px`, lineHeight: 2.2 }}
                      className="font-quran text-tinta"
                    >
                      بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    setStep(2);
                  }}
                  className="min-h-[48px] px-4 rounded-card bg-halaman hover:bg-daun/40 border border-daun text-tinta font-semibold text-sm flex items-center justify-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Kembali</span>
                </button>
                <button
                  type="submit"
                  className="min-h-[48px] px-4 rounded-card bg-sampul hover:bg-sampul-gelap text-white font-semibold text-base flex items-center justify-center gap-1.5"
                >
                  <span>
                    {formMode === 'new' && savedProfiles.length > 0
                      ? 'Buat & mulai'
                      : formMode === 'edit'
                      ? 'Simpan & lanjut'
                      : 'Mulai belajar'}
                  </span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </AppShell>
  );
}

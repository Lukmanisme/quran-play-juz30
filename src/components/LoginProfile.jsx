import React, { useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Coins,
  ChevronRight,
  Sparkles,
  Check,
  UserPlus,
  Users,
  Trash2,
  Pencil,
} from 'lucide-react';
import SkyBackground from './SkyBackground.jsx';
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

  const [name, setName] = useState(() => (hasExisting ? profile.name || '' : ''));
  const [botColor, setBotColor] = useState(profile.botColor || 'blue_light');
  const [botHat, setBotHat] = useState(profile.botHat || 'peci_putih');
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
    setFormMode(nextMode);
    if (nextMode === 'new') {
      setName('');
      setBotColor('blue_light');
      setBotHat('peci_putih');
    } else {
      setName(profile.name || '');
      setBotColor(profile.botColor || 'blue_light');
      setBotHat(profile.botHat || 'peci_putih');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      audioManager.playWrong();
      setError('Yuk, tulis nama panggilanmu dulu!');
      return;
    }
    audioManager.playCorrect();
    if (formMode === 'new' || !profile.name) {
      onCreateProfile({
        name: trimmed,
        botColor,
        botHat,
        sfxEnabled: profile.sfxEnabled,
        sortOrder: profile.sortOrder,
      });
    } else {
      onSaveAndStart({
        ...profile,
        name: trimmed,
        botColor,
        botHat,
      });
    }
  };

  const handleConfirmDelete = (id) => {
    audioManager.playWrong();
    setConfirmDeleteId(null);
    onDeleteProfile(id);
    const updated = StorageService.listProfiles();
    setSavedProfiles(updated);
    if (updated.length === 0) {
      setFormMode('new');
      setName('');
    }
  };

  return (
    <SkyBackground showHills>
      <div className="flex-1 flex flex-col px-4 pt-4 pb-8">
        {/* Header Bar */}
        <header className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-1.5 bg-white/90 backdrop-blur px-3 py-1.5 rounded-full border-2 border-amber-300 shadow-sm">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-extrabold text-sm text-amber-700">{profile.coins || 0}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              onToggleSfx();
              audioManager.playClick();
            }}
            aria-label={profile.sfxEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            className="btn-3d flex items-center gap-1.5 bg-white/95 hover:bg-white px-3 py-1.5 rounded-full border-2 border-sky-300 border-b-4 text-sky-700 font-bold text-xs shadow-sm"
          >
            {profile.sfxEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-emerald-500" />
                <span>SFX On</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-slate-400" />
                <span>SFX Off</span>
              </>
            )}
          </button>
        </header>

        {/* App Title & Mascot */}
        <div className="text-center mb-2">
          <div className="inline-flex items-center gap-1.5 bg-emerald-500 text-white text-xs font-extrabold px-3 py-1 rounded-full shadow-sm mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>GAME HAFALAN AL-QUR'AN</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-800 tracking-tight drop-shadow-sm">
            Qur'an <span className="text-emerald-600">Play</span>
          </h1>
          <p className="text-xs sm:text-sm text-sky-900/75 font-semibold mt-0.5">
            Susun ayat &amp; terjemahan Juz 1–30 sambil bermain!
          </p>
        </div>

        {/* Saved Players Switcher (for shared devices) */}
        {savedProfiles.length > 0 && (
          <section className="w-full max-w-md mx-auto bg-white/95 backdrop-blur-sm rounded-3xl border-2 border-sky-200 border-b-[5px] shadow-md p-3.5 mb-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-sky-600" />
                <span className="text-xs font-black uppercase tracking-wider text-slate-600">
                  Pilih Pemain ({savedProfiles.length})
                </span>
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                Progres terpisah per nama
              </span>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
              {savedProfiles.map((p) => {
                const isActive = p.id === profile.id;
                const doneCount = stageCounts.get(p.id) || 0;
                const isConfirmingDelete = confirmDeleteId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl p-2 border-2 transition ${
                      isActive
                        ? 'bg-emerald-50/90 border-emerald-400'
                        : 'bg-sky-50/60 border-sky-200 hover:bg-sky-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        audioManager.playClick();
                        onSwitchProfile(p.id);
                      }}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <AvatarBot
                        colorId={p.botColor}
                        hatId={p.botHat}
                        size="xs"
                        animate={false}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-sm text-slate-800 truncate">
                            {p.name}
                          </span>
                          {isActive && (
                            <span className="text-[10px] font-black bg-emerald-500 text-white px-1.5 py-0.5 rounded-full">
                              Aktif
                            </span>
                          )}
                        </div>
                        <span className="block text-[11px] font-bold text-slate-500">
                          {doneCount} stage • {p.coins || 0} koin
                        </span>
                      </div>
                    </button>

                    {isConfirmingDelete ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleConfirmDelete(p.id)}
                          className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-black"
                        >
                          Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold"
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
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 transition shrink-0"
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

        {/* Bot Preview Stage */}
        <div className="flex justify-center my-1">
          <div className="relative flex flex-col items-center">
            <AvatarBot colorId={botColor} hatId={botHat} size="xl" mood="happy" />
            <div className="w-24 h-3 bg-sky-900/15 rounded-full -mt-1 blur-[1px]" />
          </div>
        </div>

        {/* Customization Card */}
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md mx-auto bg-white/95 backdrop-blur-sm rounded-3xl border-2 border-sky-200 border-b-[6px] shadow-lg p-4 space-y-4 mt-1"
        >
          {hasExisting && (
            <div className="grid grid-cols-2 gap-2 bg-sky-50 p-1 rounded-2xl border border-sky-200">
              <button
                type="button"
                onClick={() => switchFormMode('edit')}
                className={`py-1.5 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition ${
                  formMode === 'edit'
                    ? 'bg-white text-emerald-700 shadow-sm border border-emerald-200'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Profil</span>
              </button>
              <button
                type="button"
                onClick={() => switchFormMode('new')}
                className={`py-1.5 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1 transition ${
                  formMode === 'new'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Pemain Baru</span>
              </button>
            </div>
          )}

          {/* Nama Panggilan */}
          <div>
            <label htmlFor="player-name" className="block text-sm font-extrabold text-slate-700 mb-1.5">
              {formMode === 'new' ? 'Buat Profil Pemain Baru' : 'Ubah Nama / Avatar'}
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
              className="w-full px-4 py-2.5 rounded-2xl bg-sky-50/70 border-2 border-sky-200 focus:border-emerald-400 focus:bg-white focus:outline-none font-bold text-slate-800 placeholder:text-slate-400 text-base transition"
            />
            {error && (
              <p className="text-xs font-bold text-rose-500 mt-1 animate-shake">{error}</p>
            )}
          </div>

          {/* Pilih Warna Bot */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                Warna Bot
              </span>
              <span className="text-xs font-bold text-sky-700">
                {BOT_COLORS.find((c) => c.id === botColor)?.label}
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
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
                    className={`btn-3d aspect-square rounded-full flex items-center justify-center border-2 transition ${
                      selected
                        ? 'border-slate-800 scale-110 ring-2 ring-amber-300 shadow-md'
                        : 'border-white shadow-sm opacity-85 hover:opacity-100'
                    }`}
                  >
                    {selected && <Check className="w-4 h-4 text-white drop-shadow" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pilih Topi / Aksesoris */}
          <div>
            <span className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
              Aksesoris Topi
            </span>
            <div className="grid grid-cols-3 gap-2">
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
                    className={`btn-3d px-2 py-2 rounded-2xl border-2 border-b-4 text-xs font-extrabold transition flex flex-col items-center justify-center text-center leading-tight ${
                      selected
                        ? 'bg-amber-50 border-amber-400 text-amber-800 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-sky-50'
                    }`}
                  >
                    <span>{hat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary Start Button */}
          <button
            type="submit"
            className="btn-3d w-full py-3.5 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-black text-lg border-2 border-emerald-600 border-b-[6px] shadow-md flex items-center justify-center gap-2"
          >
            <span>
              {formMode === 'new' && savedProfiles.length > 0
                ? 'Buat & Mulai Bermain'
                : formMode === 'edit'
                ? 'Simpan & Lanjut'
                : 'Mulai Bermain'}
            </span>
            <ChevronRight className="w-6 h-6" strokeWidth={3} />
          </button>
        </form>
      </div>
    </SkyBackground>
  );
}

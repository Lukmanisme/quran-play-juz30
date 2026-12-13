import React, { useState } from 'react';
import { Volume2, VolumeX, X, Trash2 } from 'lucide-react';
import audioManager from '../services/AudioManager.js';

export default function SettingsModal({
  profile,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) {
  const [confirmName, setConfirmName] = useState('');
  const [showResetBox, setShowResetBox] = useState(false);

  const audienceMode = profile.audienceMode || 'anak';
  const arabicSize = Number(profile.arabicSize || (audienceMode === 'anak' ? 32 : 28));
  const murottalVolume = profile.murottalVolume ?? 1;
  const reduceMotion = Boolean(profile.reduceMotion);
  const expectedName = (profile.name || '').trim();
  const canConfirmReset =
    expectedName.length > 0 && confirmName.trim().toLowerCase() === expectedName.toLowerCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-halaman rounded-page border-2 border-sampul p-5 space-y-5 shadow-lg">
        <div className="flex items-center justify-between gap-3 border-b border-daun pb-3">
          <h2 id="settings-title" className="text-lg font-bold text-sampul-gelap">
            Pengaturan
          </h2>
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onClose();
            }}
            aria-label="Tutup pengaturan"
            className="w-12 h-12 rounded-card bg-daun text-sampul-gelap flex items-center justify-center border border-sampul/20"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Anak vs Dewasa */}
        <div className="space-y-2">
          <span className="block text-sm font-bold text-tinta">Mode tampilan dan belajar</span>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { id: 'anak', label: 'Anak-anak', desc: '4 pilihan kata, Arab 32px, koin' },
              { id: 'dewasa', label: 'Dewasa', desc: '6 pilihan kata, Arab 28px, tenang' },
            ].map((item) => {
              const active = audienceMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    audioManager.playClick();
                    onUpdateSettings({
                      audienceMode: item.id,
                      arabicSize: item.id === 'anak' ? 32 : 28,
                    });
                  }}
                  className={`min-h-[64px] p-3 rounded-card border-2 text-left transition ${
                    active
                      ? 'bg-daun border-sampul text-sampul-gelap'
                      : 'bg-white border-daun text-tinta hover:border-sampul/50'
                  }`}
                >
                  <span className="block text-base font-bold">{item.label}</span>
                  <span className="block text-sm text-tinta/75 mt-0.5">{item.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ukuran huruf Arab + pratinjau langsung */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="arabic-size-slider" className="text-sm font-bold text-tinta">
              Ukuran huruf Arab
            </label>
            <span className="text-sm font-bold text-sampul-gelap">{arabicSize}px</span>
          </div>
          <input
            id="arabic-size-slider"
            type="range"
            min={22}
            max={40}
            step={1}
            value={arabicSize}
            onChange={(e) => onUpdateSettings({ arabicSize: Number(e.target.value) })}
            className="w-full accent-sampul h-12 cursor-pointer"
          />
          <div className="rounded-card bg-white border-2 border-daun p-4 text-center">
            <p
              dir="rtl"
              lang="ar"
              style={{ fontSize: `${arabicSize}px`, lineHeight: 2.2 }}
              className="font-quran text-tinta"
            >
              قُلْ هُوَ ٱللَّهُ أَحَدٌ
            </p>
          </div>
        </div>

        {/* Efek suara (SFX) */}
        <div className="flex items-center justify-between gap-3 py-1">
          <div>
            <span className="block text-base font-medium text-tinta">Efek suara</span>
            <span className="block text-sm text-tinta/70">Suara klik, jawaban benar, dan bantuan</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ sfxEnabled: !profile.sfxEnabled });
              audioManager.playClick();
            }}
            aria-label={profile.sfxEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
            className={`min-w-[96px] min-h-[48px] px-4 rounded-chip border-2 font-bold text-sm inline-flex items-center justify-center gap-2 ${
              profile.sfxEnabled
                ? 'bg-sampul border-sampul-gelap text-white'
                : 'bg-white border-daun text-tinta'
            }`}
          >
            {profile.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{profile.sfxEnabled ? 'Aktif' : 'Mati'}</span>
          </button>
        </div>

        {/* Volume murottal */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="murottal-vol-slider" className="text-sm font-bold text-tinta">
              Volume murottal
            </label>
            <span className="text-sm font-bold text-sampul-gelap">
              {Math.round(murottalVolume * 100)}%
            </span>
          </div>
          <input
            id="murottal-vol-slider"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={murottalVolume}
            onChange={(e) => onUpdateSettings({ murottalVolume: Number(e.target.value) })}
            className="w-full accent-sampul h-12 cursor-pointer"
          />
        </div>

        {/* Kurangi gerakan */}
        <div className="flex items-center justify-between gap-3 py-1">
          <div>
            <span className="block text-base font-medium text-tinta">Kurangi gerakan</span>
            <span className="block text-sm text-tinta/70">Matikan animasi geser dan selebrasi</span>
          </div>
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onUpdateSettings({ reduceMotion: !reduceMotion });
            }}
            aria-pressed={reduceMotion}
            className={`min-w-[96px] min-h-[48px] px-4 rounded-chip border-2 font-bold text-sm ${
              reduceMotion
                ? 'bg-sampul border-sampul-gelap text-white'
                : 'bg-white border-daun text-tinta'
            }`}
          >
            {reduceMotion ? 'Aktif' : 'Mati'}
          </button>
        </div>

        {/* Hapus semua progres (dengan konfirmasi ketik nama) */}
        <div className="border-t border-daun pt-4 space-y-3">
          {!showResetBox ? (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                setShowResetBox(true);
              }}
              className="w-full min-h-[48px] px-4 rounded-card border-2 border-koreksi text-koreksi font-bold text-sm inline-flex items-center justify-center gap-2 bg-white hover:bg-koreksi/5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus semua progres</span>
            </button>
          ) : (
            <div className="rounded-card border-2 border-koreksi bg-white p-4 space-y-3">
              <p className="text-sm font-bold text-koreksi">
                Semua bintang, koin, dan catatan murajaah milik {expectedName || 'akun ini'} akan dihapus.
              </p>
              <label className="block">
                <span className="block text-sm text-tinta mb-1.5">
                  Ketik nama <strong>{expectedName}</strong> untuk konfirmasi:
                </span>
                <input
                  type="text"
                  value={confirmName}
                  onChange={(e) => setConfirmName(e.target.value)}
                  placeholder={expectedName}
                  className="w-full min-h-[48px] px-3 rounded-card border-2 border-daun bg-halaman text-base font-medium text-tinta"
                />
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowResetBox(false);
                    setConfirmName('');
                  }}
                  className="min-h-[48px] rounded-card border-2 border-daun bg-halaman text-tinta font-bold text-sm"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!canConfirmReset}
                  onClick={() => {
                    audioManager.playWrong();
                    setShowResetBox(false);
                    setConfirmName('');
                    onResetProgress();
                    onClose();
                  }}
                  className="min-h-[48px] rounded-card bg-koreksi disabled:opacity-40 text-white font-bold text-sm"
                >
                  Hapus progres
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

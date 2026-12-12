import React from 'react';
import { Coins, Pencil, Volume2, VolumeX } from 'lucide-react';
import AvatarBot from './AvatarBot.jsx';
import audioManager from '../services/AudioManager.js';

export default function PlayerHeader({
  profile,
  subtitle,
  onEditProfile,
  onToggleSfx,
  children,
}) {
  return (
    <header className="sticky top-0 z-20 px-4 pt-3 pb-3 bg-sky-200/90 backdrop-blur-md border-b border-sky-300/60 md:rounded-b-3xl">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <button
          type="button"
          onClick={() => {
            audioManager.playClick();
            onEditProfile();
          }}
          className="btn-3d flex items-center gap-2 bg-white/95 pl-1.5 pr-3 py-1 rounded-2xl border-2 border-sky-300 border-b-4 shadow-sm min-w-0"
          title="Ubah Profil & Avatar"
        >
          <AvatarBot
            colorId={profile.botColor}
            hatId={profile.botHat}
            size="xs"
            animate={false}
          />
          <div className="text-left min-w-0">
            <div className="flex items-center gap-1">
              <span className="font-extrabold text-sm text-slate-800 truncate max-w-[115px]">
                {profile.name || 'Sahabat'}
              </span>
              <Pencil className="w-3 h-3 text-sky-500 shrink-0" />
            </div>
            <span className="block text-[10px] font-bold text-amber-600">
              {subtitle}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex items-center gap-1 bg-white/95 px-2.5 py-1.5 rounded-2xl border-2 border-amber-300 border-b-4 shadow-sm">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-black text-sm text-amber-700">{profile.coins || 0}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              onToggleSfx();
              audioManager.playClick();
            }}
            aria-label={profile.sfxEnabled ? 'Matikan suara' : 'Nyalakan suara'}
            className="btn-3d p-2 rounded-2xl bg-white/95 border-2 border-sky-300 border-b-4 text-slate-700 shadow-sm"
          >
            {profile.sfxEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-500" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </div>
      </div>

      {children}
    </header>
  );
}

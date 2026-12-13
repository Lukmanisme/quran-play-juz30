import React from 'react';
import { Coins, Settings, Users, Volume2, VolumeX } from 'lucide-react';
import AvatarBot from './AvatarBot.jsx';
import audioManager from '../services/AudioManager.js';

export default function PlayerHeader({
  profile,
  subtitle,
  onEditProfile,
  onToggleSfx,
  onOpenSettings,
  children,
}) {
  const isKids = (profile.audienceMode || 'anak') === 'anak';

  return (
    <header className="sticky top-0 z-20 px-4 pt-3 pb-3 bg-halaman border-b-2 border-daun">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <button
          type="button"
          onClick={() => {
            audioManager.playClick();
            onEditProfile();
          }}
          aria-label="Ganti pemain"
          className="min-h-[48px] flex items-center gap-2.5 bg-white pl-2 pr-3 py-1.5 rounded-card border-2 border-daun hover:border-sampul/50 min-w-0 transition"
        >
          <AvatarBot
            colorId={profile.botColor}
            hatId={profile.botHat}
            size="xs"
          />
          <div className="text-left min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-base text-tinta truncate max-w-[130px]">
                {profile.name || 'Sahabat'}
              </span>
              <Users className="w-4 h-4 text-sampul shrink-0" />
            </div>
            <span className="block text-sm font-medium text-sampul-gelap truncate">
              {subtitle || 'Ganti pemain'}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {isKids && (
            <div
              aria-label={`${profile.coins || 0} koin`}
              className="min-h-[48px] inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-chip border-2 border-daun"
            >
              <Coins className="w-4 h-4 text-emas" />
              <span className="font-bold text-sm text-tinta">{profile.coins || 0}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onToggleSfx();
              audioManager.playClick();
            }}
            aria-label={profile.sfxEnabled ? 'Matikan efek suara' : 'Nyalakan efek suara'}
            className="w-12 h-12 rounded-card bg-white border-2 border-daun hover:border-sampul/50 text-sampul-gelap flex items-center justify-center transition"
          >
            {profile.sfxEnabled ? (
              <Volume2 className="w-5 h-5 text-sampul" />
            ) : (
              <VolumeX className="w-5 h-5 text-tinta/50" />
            )}
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={() => {
                audioManager.playClick();
                onOpenSettings();
              }}
              aria-label="Buka pengaturan"
              className="w-12 h-12 rounded-card bg-white border-2 border-daun hover:border-sampul/50 text-sampul-gelap flex items-center justify-center transition"
            >
              <Settings className="w-5 h-5 text-sampul" />
            </button>
          )}
        </div>
      </div>

      {children}
    </header>
  );
}

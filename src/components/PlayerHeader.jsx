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
    <header className="sticky top-0 z-20 w-full bg-halaman border-b-2 border-daun">
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 pt-2.5 pb-2.5">
        <div className={`flex items-center justify-between gap-2 ${children ? 'mb-2.5' : ''}`}>
          <button
            type="button"
            onClick={() => {
              audioManager.playClick();
              onEditProfile();
            }}
            aria-label="Ganti pemain"
            className="min-h-[48px] flex items-center gap-2 bg-white pl-1.5 pr-3 py-1 rounded-card border-2 border-daun hover:border-sampul/50 min-w-0 transition"
          >
            <AvatarBot
              colorId={profile.botColor}
              hatId={profile.botHat}
              size="xs"
              animate={false}
            />
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm sm:text-base text-tinta truncate">
                  {profile.name || 'Sahabat'}
                </span>
                <Users className="w-4 h-4 text-sampul shrink-0" />
              </div>
              <span className="block text-sm font-medium text-sampul-gelap whitespace-nowrap">
                {subtitle || 'Ganti pemain'}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isKids && (
              <div
                aria-label={`${profile.coins || 0} koin`}
                className="min-h-[48px] inline-flex items-center gap-1.5 bg-white px-3 py-1 rounded-chip border-2 border-daun"
              >
                <Coins className="w-4 h-4 text-emas shrink-0" />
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
      </div>
    </header>
  );
}

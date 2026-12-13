import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JUZS } from './data/juzMeta.js';
import { getSegmentsInJuz } from './data/quranIndex.js';
import { getSegmentKey } from './data/progressHelper.js';
import { ENABLED_JUZ } from './config.js';
import StorageService from './services/StorageService.js';
import VerseCache from './services/VerseCache.js';
import audioManager from './services/AudioManager.js';
import { earnPs4Coins, fetchPs4Wallet, isZaidanProfile } from './services/WalletService.js';
import LoginProfile from './components/LoginProfile.jsx';
import HomeHub from './components/HomeHub.jsx';
import JuzList from './components/JuzList.jsx';
import SurahList from './components/SurahList.jsx';
import Gameplay from './components/Gameplay.jsx';
import SambungAyatGame from './components/SambungAyatGame.jsx';
import MurajaahGame from './components/MurajaahGame.jsx';
import KelasMode from './components/KelasMode.jsx';
import DuelGame from './components/DuelGame.jsx';
import SettingsModal from './components/SettingsModal.jsx';

const HASH_SCREEN_MAP = {
  '#/sambung-ayat': 'sambungAyat',
  '#/murajaah': 'murajaah',
  '#/kelas': 'kelas',
  '#/duel': 'duel',
  '#/susun-ayat': 'juzList',
};

function getInitialHomeScreen() {
  if (typeof window !== 'undefined') {
    const mapped = HASH_SCREEN_MAP[window.location.hash];
    if (mapped) return mapped;
  }
  return 'hub';
}

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const PWA_INSTALLED_KEY = 'quran_play_pwa_installed';

function checkStandaloneDisplayMode() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.matchMedia?.('(display-mode: minimal-ui)')?.matches ||
    window.navigator?.standalone === true ||
    (typeof document !== 'undefined' && document.referrer?.startsWith('android-app://'))
  );
}

export default function App() {
  const [profile, setProfile] = useState(() => StorageService.loadProfile());
  const [screen, setScreen] = useState(() =>
    StorageService.loadProfile().name ? getInitialHomeScreen() : 'login'
  );
  const [selectedJuz, setSelectedJuz] = useState(30);
  const [activeSegment, setActiveSegment] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(() => {
    if (checkStandaloneDisplayMode()) return true;
    try {
      return localStorage.getItem(PWA_INSTALLED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [ps4Wallet, setPs4Wallet] = useState(null);
  const profileNameRef = useRef(profile.name);
  profileNameRef.current = profile.name;

  useEffect(() => {
    let active = true;
    if (!isZaidanProfile(profile)) {
      setPs4Wallet(null);
      return undefined;
    }
    fetchPs4Wallet().then((w) => {
      if (active && w) setPs4Wallet(w);
    });
    return () => {
      active = false;
    };
  }, [profile.name]);

  const syncCoinsToPs4 = useCallback((amount, source, detail) => {
    const playerName = profileNameRef.current;
    if (!playerName || playerName.trim().toLowerCase() !== 'zaidan' || !amount) return;
    earnPs4Coins({ playerName, amount, source, detail }).then((res) => {
      if (res && typeof res.balance_points === 'number') {
        setPs4Wallet(res);
      }
    });
  }, []);

  useEffect(() => {
    StorageService.migrateOldSurahCacheToIndexedDB(VerseCache).catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (checkStandaloneDisplayMode()) {
      setIsStandalone(true);
      try {
        localStorage.setItem(PWA_INSTALLED_KEY, 'true');
      } catch {
        // Abaikan
      }
    } else if (typeof navigator?.getInstalledRelatedApps === 'function') {
      navigator
        .getInstalledRelatedApps()
        .then((apps) => {
          if (Array.isArray(apps) && apps.length > 0) {
            setIsStandalone(true);
            try {
              localStorage.setItem(PWA_INSTALLED_KEY, 'true');
            } catch {
              // Abaikan
            }
          }
        })
        .catch(() => {});
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      // Browser hanya menembakkan beforeinstallprompt jika app belum terpasang
      try {
        localStorage.removeItem(PWA_INSTALLED_KEY);
      } catch {
        // Abaikan
      }
      if (!checkStandaloneDisplayMode()) {
        setIsStandalone(false);
      }
      setInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
      try {
        localStorage.setItem(PWA_INSTALLED_KEY, 'true');
      } catch {
        // Abaikan
      }
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallPwa = useCallback(async () => {
    if (!installPrompt) return false;
    installPrompt.prompt();
    try {
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        setInstallPrompt(null);
        setIsStandalone(true);
        try {
          localStorage.setItem(PWA_INSTALLED_KEY, 'true');
        } catch {
          // Abaikan
        }
        return true;
      }
    } catch {
      // Abaikan error dialog instalasi
    }
    return false;
  }, [installPrompt]);

  useEffect(() => {
    audioManager.setEnabled(profile.sfxEnabled);
    audioManager.setMurottalVolume(profile.murottalVolume ?? 1);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.reduceMotion = profile.reduceMotion ? 'true' : 'false';
    }
    StorageService.saveProfile(profile);
  }, [profile]);

  const handleUpdateSettings = useCallback((patch) => {
    setProfile((prev) => ({
      ...prev,
      ...patch,
    }));
  }, []);

  const handleRecordMurajaahAyahs = useCallback((ayahCount) => {
    const added = Math.max(0, Number(ayahCount) || 0);
    if (!added) return;
    const today = getTodayIsoDate();
    setProfile((prev) => {
      const prevCount =
        prev.murajaahToday?.date === today ? Number(prev.murajaahToday?.count) || 0 : 0;
      return {
        ...prev,
        murajaahToday: {
          date: today,
          count: prevCount + added,
        },
      };
    });
  }, []);

  const orderedSegments = useMemo(() => {
    const list = getSegmentsInJuz(selectedJuz).map((seg) => ({
      surahId: seg.surah.id,
      fromVerse: seg.fromVerse,
      toVerse: seg.toVerse,
      juz: selectedJuz,
    }));
    return profile.sortOrder === 'desc'
      ? list.sort((a, b) => b.surahId - a.surahId)
      : list.sort((a, b) => a.surahId - b.surahId);
  }, [selectedJuz, profile.sortOrder]);

  const nextSegment = useMemo(() => {
    if (!activeSegment) return null;
    const idx = orderedSegments.findIndex(
      (s) =>
        s.surahId === activeSegment.surahId &&
        s.fromVerse === activeSegment.fromVerse &&
        s.toVerse === activeSegment.toVerse
    );
    if (idx === -1 || idx + 1 >= orderedSegments.length) return null;
    return orderedSegments[idx + 1];
  }, [activeSegment, orderedSegments]);

  const nextJuz = useMemo(() => {
    if (!activeSegment || nextSegment) return null;
    const enabledSet = new Set(ENABLED_JUZ);
    const orderedJuz = [...JUZS]
      .sort((a, b) => (profile.sortOrder === 'desc' ? b.juz - a.juz : a.juz - b.juz))
      .filter((j) => enabledSet.has(j.juz));
    const idx = orderedJuz.findIndex((j) => j.juz === activeSegment.juz);
    if (idx === -1 || idx + 1 >= orderedJuz.length) return null;
    return orderedJuz[idx + 1].juz;
  }, [activeSegment, nextSegment, profile.sortOrder]);

  const handleSaveAndStart = (updatedProfile) => {
    setProfile(updatedProfile);
    setActiveSegment(null);
    setScreen(getInitialHomeScreen());
  };

  const handleCreateProfile = (newProfileInput) => {
    const created = StorageService.createNewProfile(newProfileInput);
    setProfile(created);
    setActiveSegment(null);
    setScreen(getInitialHomeScreen());
  };

  const handleSwitchProfile = (profileId) => {
    const switched = StorageService.switchProfile(profileId);
    if (switched) {
      setProfile(switched);
      setActiveSegment(null);
      setScreen(getInitialHomeScreen());
    }
  };

  const handleDeleteProfile = (profileId) => {
    const nextActive = StorageService.deleteProfile(profileId);
    setProfile(nextActive);
    setActiveSegment(null);
  };

  const handleToggleSfx = () => {
    setProfile((prev) => ({
      ...prev,
      sfxEnabled: !prev.sfxEnabled,
    }));
  };

  const handleToggleSortOrder = () => {
    setProfile((prev) => ({
      ...prev,
      sortOrder: prev.sortOrder === 'desc' ? 'asc' : 'desc',
    }));
  };

  const handleResetProgress = () => {
    const reset = StorageService.resetProgress(profile);
    setProfile(reset);
  };

  const handleRegisterSegmentStages = useCallback((segment, stageIds) => {
    if (!segment || !Array.isArray(stageIds) || stageIds.length === 0) return;
    const segKey = getSegmentKey(segment.surahId, segment.fromVerse, segment.toVerse);
    setProfile((prev) => {
      const existingStages = prev.segmentStages?.[segKey];
      const sameList =
        Array.isArray(existingStages) &&
        existingStages.length === stageIds.length &&
        existingStages.every((id, idx) => id === stageIds[idx]);
      const legacy = prev.legacySurahProgress?.[segment.surahId];
      if (sameList && !legacy) return prev;

      const nextStageProgress = { ...(prev.stageProgress || {}) };
      if (legacy && (legacy.stars || 0) > 0) {
        for (const stageId of stageIds) {
          const cur = nextStageProgress[stageId];
          const modes = new Set([
            ...(cur?.completedModes || []),
            ...(legacy.completedModes || []),
          ]);
          nextStageProgress[stageId] = {
            stars: Math.max(cur?.stars || 0, legacy.stars || 0),
            bestScore: Math.max(cur?.bestScore || 0, legacy.bestScore || 0),
            completedModes: Array.from(modes),
          };
        }
      }

      const nextLegacy = { ...(prev.legacySurahProgress || {}) };
      if (legacy) {
        delete nextLegacy[segment.surahId];
      }

      return {
        ...prev,
        stageProgress: nextStageProgress,
        legacySurahProgress: nextLegacy,
        segmentStages: {
          ...(prev.segmentStages || {}),
          [segKey]: stageIds,
        },
      };
    });
  }, []);

  const handleCompleteStage = useCallback(
    ({ stageId, surahId, stars, score, earnedCoins, mode }) => {
      syncCoinsToPs4(
        earnedCoins,
        'quranplay_susun',
        `Susun Ayat Surat ${surahId || ''} (${stageId})`
      );
      setProfile((prev) => {
        const existing = prev.stageProgress?.[stageId] || {
          stars: 0,
          bestScore: 0,
          completedModes: [],
        };
        const modes = new Set(existing.completedModes || []);
        modes.add(mode);

        return {
          ...prev,
          coins: (prev.coins || 0) + earnedCoins,
          stageProgress: {
            ...prev.stageProgress,
            [stageId]: {
              stars: Math.max(existing.stars || 0, stars),
              bestScore: Math.max(existing.bestScore || 0, score),
              completedModes: Array.from(modes),
            },
          },
        };
      });
    },
    [syncCoinsToPs4]
  );

  const handleRecordSambungAnswer = useCallback((verseKey, isCorrect) => {
    if (!verseKey) return;
    setProfile((prev) => {
      const nextWrong = { ...(prev.wrongAyahs || {}) };
      if (isCorrect) {
        if (nextWrong[verseKey]) {
          if (nextWrong[verseKey] <= 1) delete nextWrong[verseKey];
          else nextWrong[verseKey] -= 1;
        }
      } else {
        nextWrong[verseKey] = (nextWrong[verseKey] || 0) + 1;
      }
      return {
        ...prev,
        wrongAyahs: nextWrong,
      };
    });
  }, []);

  const handleCompleteSambungSession = useCallback(
    ({ earnedCoins }) => {
      if (!earnedCoins) return;
      syncCoinsToPs4(earnedCoins, 'quranplay_sambung', "Sambung Ayat (Qur'an Play)");
      setProfile((prev) => ({
        ...prev,
        coins: (prev.coins || 0) + earnedCoins,
      }));
    },
    [syncCoinsToPs4]
  );

  const handleCompleteMurajaah = useCallback(
    ({ starKey, stars, earnedCoins }) => {
      syncCoinsToPs4(earnedCoins, 'quranplay_murajaah', `Murajaah (${starKey})`);
      setProfile((prev) => {
        const prevStars = prev.murajaahStars?.[starKey] || 0;
        return {
          ...prev,
          coins: (prev.coins || 0) + (earnedCoins || 0),
          murajaahStars: {
            ...(prev.murajaahStars || {}),
            [starKey]: Math.max(prevStars, stars || 0),
          },
        };
      });
    },
    [syncCoinsToPs4]
  );

  const handleNextJuz = () => {
    if (!nextJuz) return;
    const segs = getSegmentsInJuz(nextJuz).map((seg) => ({
      surahId: seg.surah.id,
      fromVerse: seg.fromVerse,
      toVerse: seg.toVerse,
      juz: nextJuz,
    }));
    const sorted =
      profile.sortOrder === 'desc'
        ? segs.sort((a, b) => b.surahId - a.surahId)
        : segs.sort((a, b) => a.surahId - b.surahId);
    setSelectedJuz(nextJuz);
    if (sorted.length > 0) {
      setActiveSegment(sorted[0]);
      setScreen('play');
    } else {
      setActiveSegment(null);
      setScreen('surahList');
    }
  };

  const openSettings = () => setShowSettings(true);

  let content = null;

  if (screen === 'login') {
    content = (
      <LoginProfile
        key={profile.id || 'login'}
        profile={profile}
        onSaveAndStart={handleSaveAndStart}
        onCreateProfile={handleCreateProfile}
        onSwitchProfile={handleSwitchProfile}
        onDeleteProfile={handleDeleteProfile}
        onToggleSfx={handleToggleSfx}
      />
    );
  } else if (screen === 'play' && activeSegment) {
    content = (
      <Gameplay
        key={`${activeSegment.juz}:${activeSegment.surahId}:${activeSegment.fromVerse}-${activeSegment.toVerse}`}
        profile={profile}
        segment={activeSegment}
        hasNextSegment={Boolean(nextSegment)}
        nextJuz={nextJuz}
        onOpenSettings={openSettings}
        onExit={() => {
          setScreen('surahList');
          setActiveSegment(null);
        }}
        onRegisterSegmentStages={handleRegisterSegmentStages}
        onCompleteStage={handleCompleteStage}
        onRecordMurajaahAyahs={handleRecordMurajaahAyahs}
        onNextSegment={() => {
          if (nextSegment) setActiveSegment(nextSegment);
        }}
        onNextJuz={handleNextJuz}
      />
    );
  } else if (screen === 'surahList') {
    content = (
      <SurahList
        juz={selectedJuz}
        profile={profile}
        onSelectSegment={(segment) => {
          setActiveSegment(segment);
          setScreen('play');
        }}
        onBackToJuzList={() => setScreen('juzList')}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onToggleSortOrder={handleToggleSortOrder}
        onOpenSettings={openSettings}
      />
    );
  } else if (screen === 'juzList') {
    content = (
      <JuzList
        profile={profile}
        onSelectJuz={(juzNum) => {
          setSelectedJuz(juzNum);
          setScreen('surahList');
        }}
        onContinueSegment={(segment) => {
          setSelectedJuz(segment.juz);
          setActiveSegment(segment);
          setScreen('play');
        }}
        onBackToHub={() => setScreen('hub')}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onToggleSortOrder={handleToggleSortOrder}
        onOpenSettings={openSettings}
      />
    );
  } else if (screen === 'sambungAyat') {
    content = (
      <SambungAyatGame
        profile={profile}
        onBack={() => setScreen('hub')}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onOpenSettings={openSettings}
        onRecordAnswer={handleRecordSambungAnswer}
        onCompleteSession={handleCompleteSambungSession}
        onRecordMurajaahAyahs={handleRecordMurajaahAyahs}
      />
    );
  } else if (screen === 'murajaah') {
    content = (
      <MurajaahGame
        profile={profile}
        onBack={() => setScreen('hub')}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onOpenSettings={openSettings}
        onCompleteMurajaah={handleCompleteMurajaah}
        onRecordMurajaahAyahs={handleRecordMurajaahAyahs}
      />
    );
  } else if (screen === 'kelas') {
    content = (
      <KelasMode
        profile={profile}
        onBack={() => setScreen('hub')}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onOpenSettings={openSettings}
      />
    );
  } else if (screen === 'duel') {
    content = (
      <DuelGame
        profile={profile}
        onBack={() => setScreen('hub')}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onOpenSettings={openSettings}
      />
    );
  } else {
    content = (
      <HomeHub
        profile={profile}
        onSelectMode={(target) => {
          if (window.location.hash) {
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
          }
          setScreen(target);
        }}
        onSelectJuz={(juzNum) => {
          setSelectedJuz(juzNum);
          setScreen('surahList');
        }}
        onContinueSegment={(segment) => {
          setSelectedJuz(segment.juz);
          setActiveSegment(segment);
          setScreen('play');
        }}
        onEditProfile={() => setScreen('login')}
        onToggleSfx={handleToggleSfx}
        onOpenSettings={openSettings}
        canInstallPwa={Boolean(installPrompt)}
        isStandalone={isStandalone}
        onInstallPwa={handleInstallPwa}
        ps4Wallet={isZaidanProfile(profile) ? ps4Wallet : null}
      />
    );
  }

  return (
    <>
      {content}
      {showSettings && (
        <SettingsModal
          profile={profile}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setShowSettings(false)}
        />
      )}
    </>
  );
}

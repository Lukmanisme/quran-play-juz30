import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { JUZS } from './data/juzMeta.js';
import { getSegmentsInJuz } from './data/quranIndex.js';
import { getSegmentKey } from './data/progressHelper.js';
import { ENABLED_JUZ } from './config.js';
import StorageService from './services/StorageService.js';
import VerseCache from './services/VerseCache.js';
import audioManager from './services/AudioManager.js';
import LoginProfile from './components/LoginProfile.jsx';
import JuzList from './components/JuzList.jsx';
import SurahList from './components/SurahList.jsx';
import Gameplay from './components/Gameplay.jsx';

export default function App() {
  const [profile, setProfile] = useState(() => StorageService.loadProfile());
  const [screen, setScreen] = useState(() =>
    StorageService.loadProfile().name ? 'juzList' : 'login'
  );
  const [selectedJuz, setSelectedJuz] = useState(30);
  const [activeSegment, setActiveSegment] = useState(null);

  useEffect(() => {
    StorageService.migrateOldSurahCacheToIndexedDB(VerseCache).catch(() => {});
  }, []);

  useEffect(() => {
    audioManager.setEnabled(profile.sfxEnabled);
    StorageService.saveProfile(profile);
  }, [profile]);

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
    setScreen('juzList');
  };

  const handleCreateProfile = (newProfileInput) => {
    const created = StorageService.createNewProfile(newProfileInput);
    setProfile(created);
    setActiveSegment(null);
    setScreen('juzList');
  };

  const handleSwitchProfile = (profileId) => {
    const switched = StorageService.switchProfile(profileId);
    if (switched) {
      setProfile(switched);
      setActiveSegment(null);
      setScreen('juzList');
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
    ({ stageId, stars, score, earnedCoins, mode }) => {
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
    []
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

  if (screen === 'login') {
    return (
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
  }

  if (screen === 'play' && activeSegment) {
    return (
      <Gameplay
        key={`${activeSegment.juz}:${activeSegment.surahId}:${activeSegment.fromVerse}-${activeSegment.toVerse}`}
        profile={profile}
        segment={activeSegment}
        hasNextSegment={Boolean(nextSegment)}
        nextJuz={nextJuz}
        onToggleSfx={handleToggleSfx}
        onExit={() => {
          setScreen('surahList');
          setActiveSegment(null);
        }}
        onRegisterSegmentStages={handleRegisterSegmentStages}
        onCompleteStage={handleCompleteStage}
        onNextSegment={() => {
          if (nextSegment) setActiveSegment(nextSegment);
        }}
        onNextJuz={handleNextJuz}
      />
    );
  }

  if (screen === 'surahList') {
    return (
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
        onResetProgress={handleResetProgress}
      />
    );
  }

  return (
    <JuzList
      profile={profile}
      onSelectJuz={(juzNum) => {
        setSelectedJuz(juzNum);
        setScreen('surahList');
      }}
      onEditProfile={() => setScreen('login')}
      onToggleSfx={handleToggleSfx}
      onToggleSortOrder={handleToggleSortOrder}
      onResetProgress={handleResetProgress}
    />
  );
}

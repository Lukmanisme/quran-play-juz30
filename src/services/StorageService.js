import { getSurah } from '../data/quranIndex.js';

const PROFILES_KEY = 'quran_play_profiles_v3';
const ACTIVE_PROFILE_KEY = 'quran_play_active_profile_v3';
const SEGMENT_STAGES_KEY = 'quran_play_segment_stages_v1';
const LEGACY_V2_PROFILE_KEY = 'quran_play_profile_v2';
// TODO: remove quran_play_juz30_profile_v1 after one successful release version
const OLD_PROFILE_KEY = 'quran_play_juz30_profile_v1';
const OLD_SURAH_CACHE_PREFIX = 'quran_play_juz30_surah_v2_';

export const DEFAULT_PROFILE = {
  id: '',
  name: '',
  audienceMode: 'anak', // 'anak' | 'dewasa'
  arabicSize: 32,
  botColor: 'blue_light',
  botHat: 'peci_putih',
  coins: 0,
  sfxEnabled: true,
  murottalVolume: 1,
  reduceMotion: false,
  sortOrder: 'desc', // 'desc' (30 -> 1, ramah pemula) | 'asc' (1 -> 30)
  stageProgress: {},
  legacySurahProgress: {},
  segmentStages: {},
  murajaahStars: {},
  wrongAyahs: {},
  murajaahToday: { date: '', count: 0 },
};

function createProfileId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p_${crypto.randomUUID()}`;
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadSharedSegmentStages() {
  try {
    const raw = localStorage.getItem(SEGMENT_STAGES_KEY);
    return raw ? JSON.parse(raw) || {} : {};
  } catch {
    return {};
  }
}

function saveSharedSegmentStages(segmentStages) {
  try {
    if (segmentStages && typeof segmentStages === 'object') {
      localStorage.setItem(SEGMENT_STAGES_KEY, JSON.stringify(segmentStages));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function normalizeProfile(raw, fallbackId = '') {
  const sharedStages = loadSharedSegmentStages();
  const mergedStages = {
    ...sharedStages,
    ...(raw?.segmentStages || {}),
  };
  const audienceMode = raw?.audienceMode === 'dewasa' ? 'dewasa' : 'anak';
  return {
    ...DEFAULT_PROFILE,
    ...raw,
    id: raw?.id || fallbackId || createProfileId(),
    audienceMode,
    arabicSize: Number(raw?.arabicSize) || (audienceMode === 'anak' ? 32 : 28),
    coins: Number(raw?.coins) || 0,
    sfxEnabled: raw?.sfxEnabled ?? true,
    murottalVolume: raw?.murottalVolume !== undefined ? Number(raw.murottalVolume) : 1,
    reduceMotion: Boolean(raw?.reduceMotion),
    sortOrder: raw?.sortOrder || 'desc',
    stageProgress: raw?.stageProgress || {},
    legacySurahProgress: raw?.legacySurahProgress || {},
    segmentStages: mergedStages,
    murajaahStars: raw?.murajaahStars || {},
    wrongAyahs: raw?.wrongAyahs || {},
    murajaahToday: raw?.murajaahToday || { date: '', count: 0 },
  };
}

function deriveStageIdsFromVerses(surahId, verses, maxVersesPerStage = 10) {
  const pageGroups = [];
  for (const v of verses) {
    const last = pageGroups[pageGroups.length - 1];
    if (!last || last.pageNumber !== v.pageNumber) {
      pageGroups.push({ pageNumber: v.pageNumber, verses: [v] });
    } else {
      last.verses.push(v);
    }
  }
  const stageIds = [];
  for (const group of pageGroups) {
    for (let i = 0; i < group.verses.length; i += maxVersesPerStage) {
      const slice = group.verses.slice(i, i + maxVersesPerStage);
      stageIds.push(
        `${surahId}:${slice[0].verseNumber}-${slice[slice.length - 1].verseNumber}`
      );
    }
  }
  return stageIds;
}

function migrateV1Profile(v1) {
  const migrated = normalizeProfile({
    name: v1?.name || '',
    botColor: v1?.botColor || DEFAULT_PROFILE.botColor,
    botHat: v1?.botHat || DEFAULT_PROFILE.botHat,
    coins: Number(v1?.coins) || 0,
    sfxEnabled: v1?.sfxEnabled ?? true,
    sortOrder: v1?.sortOrder || 'desc',
    stageProgress: {},
    legacySurahProgress: {},
    segmentStages: {},
  });

  const oldProgress = v1?.surahProgress || {};
  for (const [sidStr, entry] of Object.entries(oldProgress)) {
    const surahId = Number(sidStr);
    if (!Number.isInteger(surahId) || !entry) continue;

    const stars = Number(entry.stars) || 0;
    const bestScore = Number(entry.bestScore) || 0;
    const completedModes = Array.isArray(entry.completedModes)
      ? [...entry.completedModes]
      : [];
    if (stars <= 0 && bestScore <= 0 && completedModes.length === 0) continue;

    const surah = getSurah(surahId);
    let stageIds = null;

    try {
      const rawCached = localStorage.getItem(`${OLD_SURAH_CACHE_PREFIX}${surahId}`);
      if (rawCached) {
        const parsed = JSON.parse(rawCached);
        if (parsed && !parsed.isPartialFallback && Array.isArray(parsed.verses) && parsed.verses.length > 0) {
          stageIds = deriveStageIdsFromVerses(surahId, parsed.verses, 10);
        }
      }
    } catch {
      // Abaikan jika cache rusak
    }

    if (
      !stageIds &&
      surah &&
      Array.isArray(surah.pages) &&
      surah.pages[0] === surah.pages[1] &&
      surah.versesCount <= 10
    ) {
      stageIds = [`${surahId}:1-${surah.versesCount}`];
    }

    if (stageIds && stageIds.length > 0) {
      for (const stageId of stageIds) {
        migrated.stageProgress[stageId] = {
          stars,
          bestScore,
          completedModes: [...completedModes],
        };
      }
      if (surah) {
        migrated.segmentStages[`${surahId}:1-${surah.versesCount}`] = stageIds;
      }
    } else {
      migrated.legacySurahProgress[surahId] = {
        stars,
        bestScore,
        completedModes,
      };
    }
  }

  return migrated;
}

function hasMeaningfulData(profile) {
  if (!profile) return false;
  return Boolean(
    profile.name ||
      profile.coins > 0 ||
      Object.keys(profile.stageProgress || {}).length > 0 ||
      Object.keys(profile.legacySurahProgress || {}).length > 0
  );
}

function stripSharedForStore(profile) {
  const { segmentStages: _ignored, ...perPlayer } = profile;
  return perPlayer;
}

function readProfilesMap() {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const map = {};
        for (const [id, entry] of Object.entries(parsed)) {
          if (entry && typeof entry === 'object') {
            map[id] = normalizeProfile(entry, id);
          }
        }
        return map;
      }
    }

    // Migrasi otomatis dari v2 atau v1 ke penyimpanan multi-profil v3
    let legacyProfile = null;
    const rawV2 = localStorage.getItem(LEGACY_V2_PROFILE_KEY);
    if (rawV2) {
      legacyProfile = normalizeProfile(JSON.parse(rawV2));
    } else {
      const rawV1 = localStorage.getItem(OLD_PROFILE_KEY);
      if (rawV1) {
        legacyProfile = migrateV1Profile(JSON.parse(rawV1));
      }
    }

    if (legacyProfile && hasMeaningfulData(legacyProfile)) {
      if (Object.keys(legacyProfile.segmentStages || {}).length > 0) {
        saveSharedSegmentStages(legacyProfile.segmentStages);
      }
      const map = { [legacyProfile.id]: legacyProfile };
      writeProfilesMap(map);
      localStorage.setItem(ACTIVE_PROFILE_KEY, legacyProfile.id);
      return map;
    }

    return {};
  } catch {
    return {};
  }
}

function writeProfilesMap(map) {
  try {
    const serializable = {};
    for (const [id, profile] of Object.entries(map || {})) {
      serializable[id] = stripSharedForStore(profile);
    }
    localStorage.setItem(PROFILES_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export const StorageService = {
  listProfiles() {
    const map = readProfilesMap();
    return Object.values(map).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  },

  getActiveProfileId() {
    try {
      return localStorage.getItem(ACTIVE_PROFILE_KEY) || '';
    } catch {
      return '';
    }
  },

  setActiveProfileId(profileId) {
    try {
      if (profileId) {
        localStorage.setItem(ACTIVE_PROFILE_KEY, profileId);
      } else {
        localStorage.removeItem(ACTIVE_PROFILE_KEY);
      }
    } catch {
      // Ignore
    }
  },

  loadProfile() {
    const map = readProfilesMap();
    const activeId = this.getActiveProfileId();
    if (activeId && map[activeId]) {
      return normalizeProfile(map[activeId], activeId);
    }
    const list = Object.values(map);
    if (list.length > 0) {
      const first = normalizeProfile(list[0], list[0].id);
      this.setActiveProfileId(first.id);
      return first;
    }
    return normalizeProfile({ ...DEFAULT_PROFILE }, createProfileId());
  },

  createNewProfile({
    name,
    audienceMode = 'anak',
    arabicSize,
    botColor,
    botHat,
    sfxEnabled = true,
    sortOrder = 'desc',
  }) {
    const map = readProfilesMap();
    const resolvedMode = audienceMode === 'dewasa' ? 'dewasa' : 'anak';
    const profile = normalizeProfile({
      id: createProfileId(),
      name: String(name || '').trim(),
      audienceMode: resolvedMode,
      arabicSize: Number(arabicSize) || (resolvedMode === 'anak' ? 32 : 28),
      botColor: botColor || DEFAULT_PROFILE.botColor,
      botHat: botHat || DEFAULT_PROFILE.botHat,
      coins: 0,
      sfxEnabled,
      sortOrder,
      stageProgress: {},
      legacySurahProgress: {},
      murajaahStars: {},
      wrongAyahs: {},
      murajaahToday: { date: '', count: 0 },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    map[profile.id] = profile;
    writeProfilesMap(map);
    this.setActiveProfileId(profile.id);
    return profile;
  },

  switchProfile(profileId) {
    const map = readProfilesMap();
    if (!map[profileId]) return null;
    this.setActiveProfileId(profileId);
    const selected = normalizeProfile({ ...map[profileId], updatedAt: Date.now() }, profileId);
    map[profileId] = selected;
    writeProfilesMap(map);
    return selected;
  },

  deleteProfile(profileId) {
    const map = readProfilesMap();
    if (!map[profileId]) return this.loadProfile();
    delete map[profileId];
    writeProfilesMap(map);
    const remaining = Object.values(map).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (remaining.length > 0) {
      this.setActiveProfileId(remaining[0].id);
      return normalizeProfile(remaining[0], remaining[0].id);
    }
    this.setActiveProfileId('');
    return normalizeProfile({ ...DEFAULT_PROFILE }, createProfileId());
  },

  saveProfile(profile) {
    if (!profile) return;
    if (profile.segmentStages && Object.keys(profile.segmentStages).length > 0) {
      const mergedShared = {
        ...loadSharedSegmentStages(),
        ...profile.segmentStages,
      };
      saveSharedSegmentStages(mergedShared);
    }
    if (!profile.name && !hasMeaningfulData(profile)) return;

    const map = readProfilesMap();
    const id = profile.id || this.getActiveProfileId() || createProfileId();
    const next = normalizeProfile(
      {
        ...profile,
        id,
        updatedAt: Date.now(),
      },
      id
    );
    map[id] = next;
    writeProfilesMap(map);
    this.setActiveProfileId(id);

    // Tetap sinkronkan key v2 untuk profil aktif agar kompatibel mundur sementara
    try {
      localStorage.setItem(LEGACY_V2_PROFILE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  },

  resetProgress(currentProfile) {
    const next = normalizeProfile(
      {
        ...DEFAULT_PROFILE,
        id: currentProfile?.id || this.getActiveProfileId() || createProfileId(),
        name: currentProfile?.name || '',
        audienceMode: currentProfile?.audienceMode || 'anak',
        arabicSize: currentProfile?.arabicSize || 32,
        botColor: currentProfile?.botColor || DEFAULT_PROFILE.botColor,
        botHat: currentProfile?.botHat || DEFAULT_PROFILE.botHat,
        sfxEnabled: currentProfile?.sfxEnabled ?? true,
        murottalVolume: currentProfile?.murottalVolume ?? 1,
        reduceMotion: Boolean(currentProfile?.reduceMotion),
        sortOrder: currentProfile?.sortOrder || 'desc',
        coins: 0,
        stageProgress: {},
        legacySurahProgress: {},
        segmentStages: currentProfile?.segmentStages || {},
        murajaahStars: {},
        wrongAyahs: {},
        murajaahToday: { date: '', count: 0 },
        createdAt: currentProfile?.createdAt || Date.now(),
      },
      currentProfile?.id
    );
    this.saveProfile(next);
    return next;
  },

  async migrateOldSurahCacheToIndexedDB(verseCache) {
    if (!verseCache) return 0;
    let migratedKeys = 0;
    const keysToDelete = [];

    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith(OLD_SURAH_CACHE_PREFIX)) {
          keysToDelete.push(key);
        }
      }
    } catch {
      return 0;
    }

    for (const key of keysToDelete) {
      const surahId = Number(key.slice(OLD_SURAH_CACHE_PREFIX.length));
      try {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (
            parsed &&
            !parsed.isPartialFallback &&
            Array.isArray(parsed.verses) &&
            parsed.verses.length > 0
          ) {
            const byPage = new Map();
            for (const v of parsed.verses) {
              const pageNum = Number(v.pageNumber);
              if (!pageNum) continue;
              const normalized = v.surahId ? v : { ...v, surahId };
              const list = byPage.get(pageNum) || [];
              list.push(normalized);
              byPage.set(pageNum, list);
            }
            for (const [pageNum, list] of byPage.entries()) {
              await verseCache.mergePageVerses(pageNum, list);
            }
            migratedKeys += 1;
          }
        }
        localStorage.removeItem(key);
      } catch {
        // Skip broken key without crashing migration
      }
    }

    return migratedKeys;
  },
};

export default StorageService;

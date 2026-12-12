import { getSurah } from '../data/quranIndex.js';

const PROFILE_KEY = 'quran_play_profile_v2';
// TODO: remove quran_play_juz30_profile_v1 after one successful release version
const OLD_PROFILE_KEY = 'quran_play_juz30_profile_v1';
const OLD_SURAH_CACHE_PREFIX = 'quran_play_juz30_surah_v2_';

export const DEFAULT_PROFILE = {
  name: '',
  botColor: 'blue_light',
  botHat: 'peci_putih',
  coins: 0,
  sfxEnabled: true,
  sortOrder: 'desc', // 'desc' (30 -> 1, ramah pemula) | 'asc' (1 -> 30)
  stageProgress: {},
  legacySurahProgress: {},
  segmentStages: {},
};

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
  const migrated = {
    ...DEFAULT_PROFILE,
    name: v1?.name || '',
    botColor: v1?.botColor || DEFAULT_PROFILE.botColor,
    botHat: v1?.botHat || DEFAULT_PROFILE.botHat,
    coins: Number(v1?.coins) || 0,
    sfxEnabled: v1?.sfxEnabled ?? true,
    sortOrder: v1?.sortOrder || 'desc',
    stageProgress: {},
    legacySurahProgress: {},
    segmentStages: {},
  };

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

    // Cek apakah data ayat surat ini kebetulan sudah tersimpan di cache localStorage v2 lama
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

export const StorageService = {
  loadProfile() {
    try {
      const rawV2 = localStorage.getItem(PROFILE_KEY);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        return {
          ...DEFAULT_PROFILE,
          ...parsed,
          stageProgress: parsed?.stageProgress || {},
          legacySurahProgress: parsed?.legacySurahProgress || {},
          segmentStages: parsed?.segmentStages || {},
        };
      }

      const rawV1 = localStorage.getItem(OLD_PROFILE_KEY);
      if (rawV1) {
        const parsedV1 = JSON.parse(rawV1);
        const migrated = migrateV1Profile(parsedV1);
        this.saveProfile(migrated);
        return migrated;
      }

      return { ...DEFAULT_PROFILE };
    } catch {
      return { ...DEFAULT_PROFILE };
    }
  },

  saveProfile(profile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors gracefully
    }
  },

  resetProgress(currentProfile) {
    const next = {
      ...DEFAULT_PROFILE,
      name: currentProfile?.name || '',
      botColor: currentProfile?.botColor || DEFAULT_PROFILE.botColor,
      botHat: currentProfile?.botHat || DEFAULT_PROFILE.botHat,
      sfxEnabled: currentProfile?.sfxEnabled ?? true,
      sortOrder: currentProfile?.sortOrder || 'desc',
      coins: 0,
      stageProgress: {},
      legacySurahProgress: {},
      segmentStages: currentProfile?.segmentStages || {},
    };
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

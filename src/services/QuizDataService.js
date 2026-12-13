import { getSegmentsInJuz, getSurah } from '../data/quranIndex.js';
import QuranService from './QuranService.js';

let juz30Cache = null;

async function getJuz30Bundle() {
  if (!juz30Cache) {
    const [bundleMod, miripMod] = await Promise.all([
      import('../data/juz30Bundle.json'),
      import('../data/juz30Mirip.json'),
    ]);
    juz30Cache = {
      juz: 30,
      verses: bundleMod.default.ayat || [],
      miripMap: miripMod.default || {},
    };
  }
  return juz30Cache;
}

function toQuizVerse(v, fallbackSurahId = null) {
  const surahId = v.surahId || fallbackSurahId || Number(String(v.verseKey || '').split(':')[0]);
  return {
    k: v.verseKey || `${surahId}:${v.verseNumber}`,
    s: surahId,
    a: v.verseNumber,
    g: v.id,
    t: v.arabicFull,
    tr: v.translation || '',
  };
}

export const QuizDataService = {
  async loadJuz(juzNumber, onProgress = null) {
    const juzNum = Number(juzNumber);
    if (juzNum === 30) {
      onProgress?.(100);
      return getJuz30Bundle();
    }

    const segments = getSegmentsInJuz(juzNum);
    if (!segments.length) {
      throw new Error(`Juz ${juzNum} tidak ditemukan.`);
    }

    const allVerses = [];
    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      const data = await QuranService.fetchSegment({
        surahId: seg.surah.id,
        fromVerse: seg.fromVerse,
        toVerse: seg.toVerse,
      });
      for (const v of data.verses || []) {
        allVerses.push(toQuizVerse(v, seg.surah.id));
      }
      onProgress?.(Math.round(((i + 1) / segments.length) * 100));
    }

    return {
      juz: juzNum,
      verses: allVerses,
      miripMap: {},
    };
  },

  async loadSurahOrSegment({ surahId, fromVerse = 1, toVerse = null }) {
    const sId = Number(surahId);
    const surah = getSurah(sId);
    const startV = Number(fromVerse || 1);
    const endV = Number(toVerse || surah?.versesCount || 999);

    if (sId >= 78) {
      const bundle = await getJuz30Bundle();
      const filtered = bundle.verses.filter(
        (v) => v.s === sId && v.a >= startV && v.a <= endV
      );
      if (filtered.length > 0) {
        return {
          verses: filtered,
          miripMap: bundle.miripMap,
        };
      }
    }

    const data = await QuranService.fetchSegment({
      surahId: sId,
      fromVerse: startV,
      toVerse: endV,
    });
    return {
      verses: (data.verses || []).map((v) => toQuizVerse(v, sId)),
      miripMap: {},
    };
  },
};

export default QuizDataService;

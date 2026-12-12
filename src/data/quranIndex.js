import { SURAHS } from './surahMeta.js';
import { JUZS } from './juzMeta.js';

const SURAH_BY_ID = new Map(SURAHS.map((s) => [s.id, s]));
const JUZ_BY_NUM = new Map(JUZS.map((j) => [j.juz, j]));

export function getSurah(id) {
  return SURAH_BY_ID.get(Number(id)) || null;
}

export function getJuz(n) {
  return JUZ_BY_NUM.get(Number(n)) || null;
}

export function getSegmentsInJuz(n) {
  const juz = getJuz(n);
  if (!juz) return [];
  return juz.segments
    .map((seg) => {
      const surah = getSurah(seg.surahId);
      if (!surah) return null;
      return {
        surah,
        fromVerse: seg.fromVerse,
        toVerse: seg.toVerse,
        isPartial: seg.fromVerse !== 1 || seg.toVerse !== surah.versesCount,
      };
    })
    .filter(Boolean);
}

export function getJuzOfVerse(surahId, verse) {
  const sId = Number(surahId);
  const vNum = Number(verse);
  for (const juz of JUZS) {
    for (const seg of juz.segments) {
      if (seg.surahId === sId && vNum >= seg.fromVerse && vNum <= seg.toVerse) {
        return juz.juz;
      }
    }
  }
  return null;
}

import { JUZS } from './juzMeta.js';
import { getSegmentsInJuz, getSurah } from './quranIndex.js';

export function getSegmentKey(surahId, fromVerse, toVerse) {
  return `${surahId}:${fromVerse}-${toVerse}`;
}

/**
 * Kembalikan daftar stageId yang diketahui untuk segmen tertentu.
 * Jika belum pernah di-fetch, segmen 1 halaman (<= 10 ayat) bisa dipastikan hanya punya 1 stage.
 */
export function getKnownStageIds(segment, profile) {
  const surahId = segment.surahId ?? segment.surah?.id;
  const fromVerse = Number(segment.fromVerse);
  const toVerse = Number(segment.toVerse);
  const segKey = getSegmentKey(surahId, fromVerse, toVerse);

  const saved = profile?.segmentStages?.[segKey];
  if (Array.isArray(saved) && saved.length > 0) {
    return saved;
  }

  const surah = segment.surah || getSurah(surahId);
  if (
    surah &&
    Array.isArray(surah.pages) &&
    surah.pages[0] === surah.pages[1] &&
    toVerse - fromVerse + 1 <= 10
  ) {
    return [segKey];
  }

  return null;
}

export function getSegmentProgress(segment, profile) {
  const surahId = segment.surahId ?? segment.surah?.id;
  const fromVerse = Number(segment.fromVerse);
  const toVerse = Number(segment.toVerse);
  const stageProgress = profile?.stageProgress || {};
  const legacyStars =
    profile?.legacySurahProgress?.[surahId]?.stars ||
    profile?.surahProgress?.[surahId]?.stars ||
    0;

  const knownStageIds = getKnownStageIds(segment, profile);
  if (knownStageIds) {
    let doneStages = 0;
    let totalStars = 0;
    for (const stageId of knownStageIds) {
      const stars = stageProgress[stageId]?.stars || legacyStars || 0;
      if (stars > 0) doneStages += 1;
      totalStars += stars;
    }
    const totalStages = knownStageIds.length;
    return {
      hasKnownStages: true,
      doneStages,
      totalStages,
      stars: totalStars,
      maxStars: totalStages * 3,
      displayStars:
        totalStages === 1
          ? totalStars
          : Math.round(totalStars / totalStages),
      isComplete: totalStages > 0 && doneStages === totalStages,
    };
  }

  // Belum pernah dibuka/di-cache: hitung stageProgress yang mungkin sudah ada untuk rentang ini
  let doneStages = 0;
  let totalStars = 0;
  for (const [stageId, entry] of Object.entries(stageProgress)) {
    const [sidStr, rangeStr] = stageId.split(':');
    if (Number(sidStr) !== surahId || !rangeStr) continue;
    const [sStr, eStr] = rangeStr.split('-');
    const s = Number(sStr);
    const e = Number(eStr);
    if (s >= fromVerse && e <= toVerse && (entry?.stars || 0) > 0) {
      doneStages += 1;
      totalStars += entry.stars;
    }
  }

  const surah = segment.surah || getSurah(surahId);
  const estimatedStages = Math.max(
    1,
    surah && Array.isArray(surah.pages) && fromVerse === 1 && toVerse === surah.versesCount
      ? Math.max(surah.pages[1] - surah.pages[0] + 1, Math.ceil((toVerse - fromVerse + 1) / 10))
      : Math.ceil((toVerse - fromVerse + 1) / 10)
  );

  return {
    hasKnownStages: false,
    doneStages,
    totalStages: estimatedStages,
    stars: totalStars,
    maxStars: estimatedStages * 3,
    displayStars: doneStages > 0 ? Math.min(3, Math.round(totalStars / doneStages)) : legacyStars,
    isComplete: false,
  };
}

export function getJuzProgress(juzNumber, profile) {
  const segments = getSegmentsInJuz(juzNumber);
  let doneStages = 0;
  let totalStages = 0;
  let completedSegments = 0;
  let totalStars = 0;
  let maxStars = 0;

  for (const seg of segments) {
    const p = getSegmentProgress(seg, profile);
    doneStages += p.doneStages;
    totalStages += p.totalStages;
    totalStars += p.stars;
    maxStars += p.maxStars;
    if (p.isComplete) completedSegments += 1;
  }

  const totalSegments = segments.length;
  const pct = totalStages > 0 ? Math.round((doneStages / totalStages) * 100) : 0;

  return {
    doneStages,
    totalStages,
    completedSegments,
    totalSegments,
    totalStars,
    maxStars,
    pct,
    isComplete: totalSegments > 0 && completedSegments === totalSegments,
  };
}

/**
 * Temukan bagian terakhir atau titik mulai yang direkomendasikan ("Lanjutkan: ...").
 */
export function getResumeTarget(profile) {
  const juzOrder = [...JUZS].sort((a, b) => b.juz - a.juz);
  for (const juzObj of juzOrder) {
    for (const seg of juzObj.segments) {
      const segProg = getSegmentProgress(seg, profile);
      if (segProg.doneStages > 0 && !segProg.isComplete) {
        const surah = getSurah(seg.surahId);
        return {
          juz: juzObj.juz,
          segment: {
            surahId: seg.surahId,
            fromVerse: seg.fromVerse,
            toVerse: seg.toVerse,
            juz: juzObj.juz,
          },
          surahName: surah?.nameSimple || 'Surat',
          stageNumber: segProg.doneStages + 1,
          label: `Lanjutkan: Juz ${juzObj.juz}, ${surah?.nameSimple || 'Surat'} bagian ${
            segProg.doneStages + 1
          }`,
        };
      }
    }
  }

  const juz30 = JUZS.find((j) => j.juz === 30) || JUZS[JUZS.length - 1];
  const firstSeg = juz30?.segments?.[0];
  const firstSurah = firstSeg ? getSurah(firstSeg.surahId) : null;
  return {
    juz: 30,
    segment: firstSeg
      ? {
          surahId: firstSeg.surahId,
          fromVerse: firstSeg.fromVerse,
          toVerse: firstSeg.toVerse,
          juz: 30,
        }
      : null,
    surahName: firstSurah?.nameSimple || 'An-Naba',
    stageNumber: 1,
    label: `Lanjutkan: Juz 30, ${firstSurah?.nameSimple || 'An-Naba'} bagian 1`,
  };
}

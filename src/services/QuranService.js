import { FALLBACK_SURAHS } from '../data/fallbackSurahs.js';
import { getJuz, getSurah } from '../data/quranIndex.js';
import VerseCache from './VerseCache.js';

const PAGE_API_BASE = 'https://api.quran.com/api/v4/verses/by_page';
const VERSE_KEY_API_BASE = 'https://api.quran.com/api/v4/verses/by_key';
const ARABIC_LETTER_REGEX = /[\u0621-\u064A\u0671-\u06D3]/;
const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

// Pool kata umum (hanya dipakai jika stage sangat pendek punya < 6 kata unik)
const EXTRA_ARABIC_DISTRACTORS = [
  'ٱللَّهُ',
  'رَبِّ',
  'ٱلنَّاسِ',
  'يَوْمَ',
  'ٱلْحَقِّ',
  'عَلَىٰ',
  'مِنْ',
  'فِى',
  'إِنَّ',
  'قُلْ',
  'هُوَ',
  'وَمَا',
];

const EXTRA_ID_DISTRACTORS = [
  'Allah',
  'Tuhan',
  'manusia',
  'pada',
  'yang',
  'dari',
  'sesungguhnya',
  'dengan',
  'dan',
  'mereka',
  'hari',
  'kebenaran',
];

export function toArabicIndic(num) {
  return String(num)
    .split('')
    .map((ch) => ARABIC_INDIC_DIGITS[Number(ch)] ?? ch)
    .join('');
}

export function cleanTranslationText(rawHtml = '') {
  if (!rawHtml) return '';
  return rawHtml
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Ekstrak token kata Arab secara bersih tanpa memotong harakat/tashkil atau simbol waqaf.
 * Token tanda waqaf yang berdiri sendiri digabung ke kata sebelumnya agar tidak jadi slot terpisah.
 */
function extractArabicWords(rawWords = []) {
  const words = [];
  const wordAudios = [];
  for (const w of rawWords) {
    if (w.char_type_name !== 'word') continue;
    const text = (w.text_uthmani || w.text || '').trim();
    if (!text) continue;

    if (!ARABIC_LETTER_REGEX.test(text) && words.length > 0) {
      words[words.length - 1] = `${words[words.length - 1]} ${text}`;
    } else {
      words.push(text);
      wordAudios.push(w.audio_url || null);
    }
  }
  return { words, wordAudios };
}

function extractTranslationWords(translationText) {
  if (!translationText) return [];
  return translationText
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function normalizeVerses(rawVerses = []) {
  return rawVerses.map((v) => {
    const rawTr = v.translations?.[0]?.text || '';
    const translation = cleanTranslationText(rawTr);
    const { words: arabicWords, wordAudios: arabicWordAudios } = extractArabicWords(v.words || []);
    const translationWords = extractTranslationWords(translation);
    const surahId =
      Number(v.chapter_id) ||
      Number(String(v.verse_key || '').split(':')[0]) ||
      null;

    return {
      id: v.id,
      surahId,
      verseNumber: v.verse_number,
      verseKey: v.verse_key,
      pageNumber: v.page_number,
      arabicFull: arabicWords.join(' '),
      arabicWords,
      arabicWordAudios,
      translation,
      translationWords,
    };
  });
}

/**
 * Bagi ayat-ayat dalam segmen/surat menjadi stage berdasarkan halaman mushaf
 * dengan batas maksimal 10 ayat per stage agar nyaman di layar mobile 9:16.
 */
export function buildSurahStages(verses = [], maxVersesPerStage = 10) {
  if (!verses.length) return [];

  const pageGroups = [];
  for (const verse of verses) {
    const last = pageGroups[pageGroups.length - 1];
    if (!last || last.pageNumber !== verse.pageNumber) {
      pageGroups.push({ pageNumber: verse.pageNumber, verses: [verse] });
    } else {
      last.verses.push(verse);
    }
  }

  const stages = [];
  for (const group of pageGroups) {
    for (let i = 0; i < group.verses.length; i += maxVersesPerStage) {
      const slice = group.verses.slice(i, i + maxVersesPerStage);
      const first = slice[0];
      const last = slice[slice.length - 1];
      const surahId =
        first.surahId || Number(String(first.verseKey || '').split(':')[0]) || 0;
      const startVerse = first.verseNumber;
      const endVerse = last.verseNumber;
      stages.push({
        stageId: `${surahId}:${startVerse}-${endVerse}`,
        stageNumber: stages.length + 1,
        pageNumber: group.pageNumber,
        startVerse,
        endVerse,
        verses: slice,
      });
    }
  }
  return stages;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Hasilkan 4 (Anak) atau 6 (Dewasa) tombol kata acak: 1 kata benar + kata pengecoh.
 */
export function buildWordChoices(
  targetWord,
  distractorPoolWords = [],
  mode = 'mushaf',
  choiceCount = 6
) {
  const distractorTarget = Math.max(1, Number(choiceCount) - 1);
  const seen = new Set([targetWord]);
  const uniquePool = [];

  for (const word of distractorPoolWords) {
    if (!seen.has(word)) {
      seen.add(word);
      uniquePool.push(word);
    }
  }

  const distractors = shuffleArray(uniquePool).slice(0, distractorTarget);

  if (distractors.length < distractorTarget) {
    const extraPool = mode === 'mushaf' ? EXTRA_ARABIC_DISTRACTORS : EXTRA_ID_DISTRACTORS;
    for (const extra of shuffleArray(extraPool)) {
      if (distractors.length >= distractorTarget) break;
      if (!seen.has(extra)) {
        seen.add(extra);
        distractors.push(extra);
      }
    }
  }

  const choices = [
    { id: `target-${targetWord}`, text: targetWord, isTarget: true },
    ...distractors.map((text, idx) => ({
      id: `dist-${idx}-${text}`,
      text,
      isTarget: false,
    })),
  ];

  return shuffleArray(choices);
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

export const QuranService = {
  async fetchPage(pageNumber, { forceRefresh = false } = {}) {
    if (!forceRefresh) {
      const cached = await VerseCache.getPage(pageNumber);
      if (cached && cached.length > 0) {
        return cached;
      }
    }

    let apiPage = 1;
    let nextPage = 1;
    const rawVerses = [];

    while (nextPage !== null) {
      const url = `${PAGE_API_BASE}/${pageNumber}?words=true&translations=33&word_fields=text_uthmani,audio_url&per_page=50&page=${apiPage}`;
      const data = await fetchJson(url);
      if (Array.isArray(data?.verses)) {
        rawVerses.push(...data.verses);
      }
      nextPage = data?.pagination?.next_page ?? null;
      apiPage = nextPage || apiPage + 1;
    }

    const normalized = normalizeVerses(rawVerses);
    if (normalized.length > 0) {
      await VerseCache.setPage(pageNumber, normalized);
    }
    return normalized;
  },

  async fetchSegment({ surahId, fromVerse, toVerse }) {
    const surah = getSurah(surahId);
    const startV = Number(fromVerse || 1);
    const endV = Number(toVerse || surah?.versesCount || 999);
    const expectedCount = endV - startV + 1;
    const minPage = surah?.pages?.[0] || 1;
    const maxPage = surah?.pages?.[1] || 604;

    // 1. Cek apakah semua ayat segmen ini sudah tersedia di VerseCache (IndexedDB)
    const cachedVerses = [];
    for (let page = minPage; page <= maxPage; page += 1) {
      const pageVerses = await VerseCache.getPage(page);
      if (!pageVerses) continue;
      for (const v of pageVerses) {
        if (v.surahId === surahId && v.verseNumber >= startV && v.verseNumber <= endV) {
          cachedVerses.push(v);
        }
      }
    }

    if (cachedVerses.length >= expectedCount) {
      cachedVerses.sort((a, b) => a.verseNumber - b.verseNumber);
      return {
        surahId,
        fromVerse: startV,
        toVerse: endV,
        isPartialFallback: false,
        verses: cachedVerses,
        source: 'cache',
      };
    }

    // 2. Ambil halaman yang belum ada (atau yang belum lengkap) dari API Quran.com
    try {
      let startPage = minPage;
      if (startV > 1) {
        const startInCache = cachedVerses.find((v) => v.verseNumber === startV);
        if (startInCache?.pageNumber) {
          startPage = startInCache.pageNumber;
        } else {
          const keyData = await fetchJson(`${VERSE_KEY_API_BASE}/${surahId}:${startV}`);
          if (keyData?.verse?.page_number) {
            startPage = keyData.verse.page_number;
          }
        }
      }

      const collected = [];
      for (let page = startPage; page <= maxPage; page += 1) {
        let pageVerses = await this.fetchPage(page);
        let matches = pageVerses.filter(
          (v) => v.surahId === surahId && v.verseNumber >= startV && v.verseNumber <= endV
        );

        // Jika halaman berasal dari migrasi parsial v1 namun belum lengkap untuk surat ini, refresh halaman penuh
        if (matches.length === 0) {
          pageVerses = await this.fetchPage(page, { forceRefresh: true });
          matches = pageVerses.filter(
            (v) => v.surahId === surahId && v.verseNumber >= startV && v.verseNumber <= endV
          );
        }

        collected.push(...matches);
        if (matches.some((v) => v.verseNumber >= endV)) {
          break;
        }
      }

      if (collected.length === 0) {
        throw new Error('Empty verses response');
      }

      return {
        surahId,
        fromVerse: startV,
        toVerse: endV,
        isPartialFallback: false,
        verses: collected,
        fetchedAt: Date.now(),
        source: 'api',
      };
    } catch (err) {
      if (cachedVerses.length > 0) {
        cachedVerses.sort((a, b) => a.verseNumber - b.verseNumber);
        return {
          surahId,
          fromVerse: startV,
          toVerse: endV,
          isPartialFallback: cachedVerses.length < expectedCount,
          verses: cachedVerses,
          source: 'cache',
        };
      }

      const fallback = FALLBACK_SURAHS[String(surahId)];
      if (fallback) {
        const normalized = normalizeVerses(fallback.verses).filter(
          (v) => v.verseNumber >= startV && v.verseNumber <= endV
        );
        if (normalized.length > 0) {
          return {
            surahId,
            fromVerse: startV,
            toVerse: endV,
            isPartialFallback: Boolean(fallback.isPartialFallback),
            verses: normalized,
            source: 'fallback',
          };
        }
      }

      const label = surah ? surah.nameSimple : `Surat ${surahId}`;
      throw new Error(
        `Tidak dapat memuat ${label} (Ayat ${startV}–${endV}). Periksa koneksi internetmu untuk mengunduh pertama kali.`
      );
    }
  },

  async fetchSurah(surahId) {
    const surah = getSurah(surahId);
    return this.fetchSegment({
      surahId,
      fromVerse: 1,
      toVerse: surah?.versesCount || 999,
    });
  },

  async isSegmentCached({ surahId, fromVerse, toVerse }) {
    const surah = getSurah(surahId);
    const startV = Number(fromVerse || 1);
    const endV = Number(toVerse || surah?.versesCount || 999);
    const expectedCount = endV - startV + 1;
    const minPage = surah?.pages?.[0] || 1;
    const maxPage = surah?.pages?.[1] || 604;

    let count = 0;
    for (let page = minPage; page <= maxPage; page += 1) {
      const pageVerses = await VerseCache.getPage(page);
      if (!pageVerses) continue;
      for (const v of pageVerses) {
        if (v.surahId === surahId && v.verseNumber >= startV && v.verseNumber <= endV) {
          count += 1;
        }
      }
      if (count >= expectedCount) return true;
    }
    return false;
  },

  async getJuzPageRange(juzNumber) {
    const juz = getJuz(juzNumber);
    if (!juz || !juz.segments.length) return [1, 1];
    const firstSeg = juz.segments[0];
    const lastSeg = juz.segments[juz.segments.length - 1];
    const firstSurah = getSurah(firstSeg.surahId);
    const lastSurah = getSurah(lastSeg.surahId);

    let startPage = firstSurah?.pages?.[0] || 1;
    if (firstSeg.fromVerse > 1) {
      const keyData = await fetchJson(`${VERSE_KEY_API_BASE}/${firstSeg.surahId}:${firstSeg.fromVerse}`);
      if (keyData?.verse?.page_number) {
        startPage = keyData.verse.page_number;
      }
    }

    let endPage = lastSurah?.pages?.[1] || startPage;
    if (lastSurah && lastSeg.toVerse < lastSurah.versesCount) {
      const keyData = await fetchJson(`${VERSE_KEY_API_BASE}/${lastSeg.surahId}:${lastSeg.toVerse}`);
      if (keyData?.verse?.page_number) {
        endPage = keyData.verse.page_number;
      }
    }

    return [startPage, Math.max(startPage, endPage)];
  },

  async downloadJuzForOffline(juzNumber, onProgress = null) {
    const [startPage, endPage] = await this.getJuzPageRange(juzNumber);
    const pages = [];
    for (let p = startPage; p <= endPage; p += 1) {
      pages.push(p);
    }

    let completed = 0;
    onProgress?.(0, pages.length);

    // Unduh 2 halaman paralel agar cepat namun ramah terhadap rate limit API
    for (let i = 0; i < pages.length; i += 2) {
      const batch = pages.slice(i, i + 2);
      await Promise.all(
        batch.map(async (pageNum) => {
          await this.fetchPage(pageNum);
          completed += 1;
          onProgress?.(Math.round((completed / pages.length) * 100), pages.length);
        })
      );
    }

    await VerseCache.setJuzPageRange(juzNumber, startPage, endPage);
    return { startPage, endPage, totalPages: pages.length };
  },
};

export default QuranService;

import { getSurah } from '../data/quranIndex.js';

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickDistractors(promptV, answerV, ayatList, byKey, miripMap = {}, tingkat = 'sedang') {
  const exclude = new Set([promptV.k, answerV.k]);
  const pool = [];

  if (tingkat === 'mirip') {
    const simKeys = [
      ...(miripMap[answerV.k] || []),
      ...(miripMap[promptV.k] || []),
    ];
    for (const sk of simKeys) {
      if (pool.length >= 3) break;
      if (!exclude.has(sk) && byKey.has(sk)) {
        pool.push(byKey.get(sk));
        exclude.add(sk);
      }
    }
  }

  const sameSurah = ayatList
    .filter((a) => a.s === answerV.s && !exclude.has(a.k))
    .sort((a, b) => Math.abs(a.t.length - answerV.t.length) - Math.abs(b.t.length - answerV.t.length));

  if (tingkat === 'sulit' || tingkat === 'mirip') {
    for (const a of sameSurah) {
      if (pool.length >= 3) break;
      pool.push(a);
      exclude.add(a.k);
    }
  } else if (tingkat === 'sedang' && sameSurah.length) {
    for (const a of sameSurah.slice(0, 2)) {
      if (pool.length >= 3) break;
      pool.push(a);
      exclude.add(a.k);
    }
  }

  if (pool.length < 3) {
    const others = shuffleArray(ayatList.filter((a) => !exclude.has(a.k)));
    for (const a of others) {
      if (pool.length >= 3) break;
      pool.push(a);
      exclude.add(a.k);
    }
  }

  return pool.slice(0, 3);
}

export function generateSambungQuestions({
  verses = [],
  miripMap = {},
  cakupan = { tipe: 'juz' },
  arah = 'sesudah',
  tingkat = 'sedang',
  panjang = 10,
  wrongAyahs = {},
}) {
  const byKey = new Map(verses.map((v) => [v.k, v]));
  const candidates = [];

  for (const v of verses) {
    if (cakupan.tipe === 'surah' && v.s !== Number(cakupan.surah)) continue;
    if (cakupan.tipe === 'rentang') {
      if (
        v.s !== Number(cakupan.surah) ||
        v.a < Number(cakupan.dari) ||
        v.a > Number(cakupan.sampai)
      ) {
        continue;
      }
    }
    if (cakupan.tipe === 'salah' && !wrongAyahs[v.k]) continue;

    const targetAyah = arah === 'sebelum' ? v.a - 1 : v.a + 1;
    const target = byKey.get(`${v.s}:${targetAyah}`);
    if (!target) continue;

    const weight = 1 + (wrongAyahs[v.k] || 0) * 2;
    candidates.push({ prompt: v, answer: target, weight });
  }

  if (!candidates.length) return [];

  candidates.sort((x, y) => Math.random() / x.weight - Math.random() / y.weight);
  const selected = candidates.slice(0, Math.min(Number(panjang || 10), candidates.length));

  return selected.map((item) => {
    const distractors = pickDistractors(
      item.prompt,
      item.answer,
      verses,
      byKey,
      miripMap,
      tingkat
    );
    const pilihan = shuffleArray([
      { k: item.answer.k, t: item.answer.t, g: item.answer.g, benar: true },
      ...distractors.map((d) => ({ k: d.k, t: d.t, g: d.g, benar: false })),
    ]);
    return {
      soal: item.prompt,
      jawaban: item.answer,
      arah,
      pilihan,
    };
  });
}

export function getMurajaahLevelPool(verses = [], juzNumber = 30, level = 1) {
  if (!verses.length) return [];
  if (Number(juzNumber) === 30) {
    const minSurah = level === 1 ? 93 : level === 2 ? 87 : 78;
    const maxSurah = level === 1 ? 114 : level === 2 ? 92 : 114;
    const filtered = verses.filter((v) => v.s >= minSurah && v.s <= maxSurah);
    return filtered.length ? filtered : verses;
  }

  if (level === 3 || verses.length <= 15) return verses;
  const third = Math.max(10, Math.floor(verses.length / 3));
  if (level === 1) {
    return verses.slice(Math.max(0, verses.length - third));
  }
  const midStart = Math.max(0, Math.floor(verses.length / 3));
  return verses.slice(midStart, Math.min(verses.length, midStart + third));
}

export function generateMurajaahQuestions({
  verses = [],
  juzNumber = 30,
  category = 'tebak_surat',
  level = 1,
  count = 10,
}) {
  const pool = getMurajaahLevelPool(verses, juzNumber, level);
  if (!pool.length) return [];

  const byKey = new Map(verses.map((v) => [v.k, v]));
  const surahIdsInPool = Array.from(new Set(verses.map((v) => v.s)));
  const picked = shuffleArray(pool).slice(0, Math.min(count, pool.length));

  return picked.map((v) => {
    const surahName = getSurah(v.s)?.nameSimple || `Surat ${v.s}`;

    if (category === 'tebak_surat') {
      const words = v.t.split(/\s+/).filter(Boolean);
      const canMaskWord = words.length >= 4 && (surahIdsInPool.length < 4 || Math.random() > 0.5);
      if (canMaskWord) {
        const longIndices = words
          .map((w, idx) => ({ w, idx }))
          .filter((item) => item.w.length >= 3)
          .map((item) => item.idx);
        const hideIdx =
          longIndices.length > 0
            ? longIndices[Math.floor(Math.random() * longIndices.length)]
            : Math.floor(Math.random() * words.length);
        const missing = words[hideIdx];
        const masked = words.map((w, i) => (i === hideIdx ? '______' : w)).join(' ');

        const allCandidates = [];
        for (const other of shuffleArray(pool.filter((x) => x.k !== v.k))) {
          for (const candidate of other.t.split(/\s+/).filter(Boolean)) {
            if (candidate && candidate !== missing) allCandidates.push(candidate);
          }
        }
        const wrongWords = [];
        const seenW = new Set([missing]);
        // Utamakan pengecoh dengan panjang huruf mirip agar tidak mudah ditebak secara visual
        for (const candidate of allCandidates) {
          if (Math.abs(candidate.length - missing.length) <= 3 && !seenW.has(candidate)) {
            seenW.add(candidate);
            wrongWords.push(candidate);
            if (wrongWords.length >= 3) break;
          }
        }
        for (const candidate of allCandidates) {
          if (wrongWords.length >= 3) break;
          if (!seenW.has(candidate)) {
            seenW.add(candidate);
            wrongWords.push(candidate);
          }
        }
        return {
          tipe: 'arab',
          prompt: masked,
          fullText: v.t,
          hideAudioBeforeAnswer: true,
          sub: `Lengkapi kata yang hilang (${surahName}:${v.a})`,
          s: v.s,
          a: v.a,
          g: v.g,
          opsi: shuffleArray([
            { teks: missing, benar: true },
            ...wrongWords.map((w) => ({ teks: w, benar: false })),
          ]),
        };
      }

      const wrongSurahIds = shuffleArray(surahIdsInPool.filter((id) => id !== v.s)).slice(0, 3);
      return {
        tipe: 'latin',
        prompt: v.t,
        sub: 'Tebak nama surat dari ayat di atas',
        s: v.s,
        a: v.a,
        g: v.g,
        opsi: shuffleArray([
          { teks: surahName, benar: true },
          ...wrongSurahIds.map((id) => ({
            teks: getSurah(id)?.nameSimple || `Surat ${id}`,
            benar: false,
          })),
        ]),
      };
    }

    if (category === 'sambung') {
      const nextV = byKey.get(`${v.s}:${v.a + 1}`);
      const prevV = byKey.get(`${v.s}:${v.a - 1}`);
      const baseV = nextV ? v : prevV || v;
      const ansV = nextV || v;
      const baseName = getSurah(baseV.s)?.nameSimple || `Surat ${baseV.s}`;
      const wrongA = shuffleArray(
        pool.filter((x) => x.k !== ansV.k && x.k !== baseV.k)
      )
        .slice(0, 3)
        .map((x) => ({ teks: x.t, benar: false }));
      return {
        tipe: 'arab',
        prompt: baseV.t,
        sub: `Pilih ayat sesudahnya (${baseName}:${baseV.a})`,
        s: baseV.s,
        a: baseV.a,
        g: baseV.g,
        ansS: ansV.s,
        ansA: ansV.a,
        ansG: ansV.g,
        opsi: shuffleArray([{ teks: ansV.t, benar: true }, ...wrongA]),
      };
    }

    // category === 'terjemah'
    const wrongT = shuffleArray(
      pool.filter((x) => x.k !== v.k && x.tr && x.tr !== v.tr)
    )
      .slice(0, 3)
      .map((x) => ({ teks: x.tr, benar: false }));
    return {
      tipe: 'latin',
      prompt: v.t,
      sub: `Pilih arti yang tepat (${surahName}:${v.a})`,
      s: v.s,
      a: v.a,
      g: v.g,
      opsi: shuffleArray([{ teks: v.tr || '(Terjemahan tidak tersedia)', benar: true }, ...wrongT]),
    };
  });
}

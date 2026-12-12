import { createStore, get, keys, set } from 'idb-keyval';

const PAGE_KEY_PREFIX = 'page:';
const JUZ_RANGE_PREFIX = 'juz-range:';
const memoryFallback = new Map();
let idbAvailable = typeof indexedDB !== 'undefined';
let store = null;

function getStore() {
  if (!idbAvailable) return null;
  if (!store) {
    try {
      store = createStore('quran-play-cache', 'mushaf-pages');
    } catch {
      idbAvailable = false;
      return null;
    }
  }
  return store;
}

function pageKey(pageNumber) {
  return `${PAGE_KEY_PREFIX}${Number(pageNumber)}`;
}

export const VerseCache = {
  async getPage(pageNumber) {
    const key = pageKey(pageNumber);
    const activeStore = getStore();
    if (activeStore) {
      try {
        const val = await get(key, activeStore);
        return Array.isArray(val) ? val : null;
      } catch {
        idbAvailable = false;
      }
    }
    const mem = memoryFallback.get(key);
    return Array.isArray(mem) ? mem : null;
  },

  async setPage(pageNumber, verses) {
    const key = pageKey(pageNumber);
    const payload = Array.isArray(verses) ? verses : [];
    const activeStore = getStore();
    if (activeStore) {
      try {
        await set(key, payload, activeStore);
        return;
      } catch {
        idbAvailable = false;
      }
    }
    memoryFallback.set(key, payload);
  },

  async mergePageVerses(pageNumber, newVerses) {
    if (!Array.isArray(newVerses) || newVerses.length === 0) return;
    const existing = (await this.getPage(pageNumber)) || [];
    const byKey = new Map();
    for (const v of existing) {
      if (v?.verseKey) byKey.set(v.verseKey, v);
    }
    for (const v of newVerses) {
      if (v?.verseKey) byKey.set(v.verseKey, v);
    }
    const merged = Array.from(byKey.values()).sort((a, b) => {
      const sa = Number(a.surahId || 0);
      const sb = Number(b.surahId || 0);
      if (sa !== sb) return sa - sb;
      return Number(a.verseNumber || 0) - Number(b.verseNumber || 0);
    });
    await this.setPage(pageNumber, merged);
  },

  async hasPage(pageNumber) {
    const data = await this.getPage(pageNumber);
    return Array.isArray(data) && data.length > 0;
  },

  async getCachedPages() {
    const pages = new Set();
    const activeStore = getStore();
    if (activeStore) {
      try {
        const allKeys = await keys(activeStore);
        for (const k of allKeys) {
          if (typeof k === 'string' && k.startsWith(PAGE_KEY_PREFIX)) {
            const num = Number(k.slice(PAGE_KEY_PREFIX.length));
            if (Number.isInteger(num) && num > 0) pages.add(num);
          }
        }
        return pages;
      } catch {
        idbAvailable = false;
      }
    }
    for (const k of memoryFallback.keys()) {
      if (k.startsWith(PAGE_KEY_PREFIX)) {
        const num = Number(k.slice(PAGE_KEY_PREFIX.length));
        if (Number.isInteger(num) && num > 0) pages.add(num);
      }
    }
    return pages;
  },

  async setJuzPageRange(juzNumber, startPage, endPage) {
    const key = `${JUZ_RANGE_PREFIX}${Number(juzNumber)}`;
    const payload = [Number(startPage), Number(endPage)];
    const activeStore = getStore();
    if (activeStore) {
      try {
        await set(key, payload, activeStore);
        return;
      } catch {
        idbAvailable = false;
      }
    }
    memoryFallback.set(key, payload);
  },

  async getAllJuzPageRanges() {
    const ranges = new Map();
    const activeStore = getStore();
    if (activeStore) {
      try {
        const allKeys = await keys(activeStore);
        for (const k of allKeys) {
          if (typeof k === 'string' && k.startsWith(JUZ_RANGE_PREFIX)) {
            const num = Number(k.slice(JUZ_RANGE_PREFIX.length));
            const val = await get(k, activeStore);
            if (Number.isInteger(num) && Array.isArray(val) && val.length === 2) {
              ranges.set(num, val);
            }
          }
        }
        return ranges;
      } catch {
        idbAvailable = false;
      }
    }
    for (const [k, val] of memoryFallback.entries()) {
      if (k.startsWith(JUZ_RANGE_PREFIX)) {
        const num = Number(k.slice(JUZ_RANGE_PREFIX.length));
        if (Number.isInteger(num) && Array.isArray(val) && val.length === 2) {
          ranges.set(num, val);
        }
      }
    }
    return ranges;
  },
};

export default VerseCache;

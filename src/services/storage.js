import { api } from "./api.js";

let activeLevel = "N5";

function keysFor(level) {
  const p = level === "N3" ? "n3" : level === "N4" ? "n4" : "n5";
  return {
    vocab: `${p}_vocab_learned_v1`,
    kanji: `${p}_kanji_learned_v1`,
    vocabHard: `${p}_vocab_hard_v1`,
    kanjiHard: `${p}_kanji_hard_v1`,
    hist: `${p}_test_history_v1`
  };
}

export const store = {
  learnedSet: new Set(),
  kanjiLearnedSet: new Set(),
  hardVocabSet: new Set(),
  hardKanjiSet: new Set(),
  testHistory: []
};

export function loadLocalForLevel(level) {
  activeLevel = level;
  const k = keysFor(level);
  store.learnedSet = new Set(JSON.parse(localStorage.getItem(k.vocab) || "[]"));
  store.kanjiLearnedSet = new Set(JSON.parse(localStorage.getItem(k.kanji) || "[]"));
  store.hardVocabSet = new Set(JSON.parse(localStorage.getItem(k.vocabHard) || "[]"));
  store.hardKanjiSet = new Set(JSON.parse(localStorage.getItem(k.kanjiHard) || "[]"));
  store.testHistory = JSON.parse(localStorage.getItem(k.hist) || "[]");
}

export async function hydrateProgressFromServer(level) {
  loadLocalForLevel(level);
  const k = keysFor(level);
  try {
    const remote = await api.fetchProgress(level);
    if (Array.isArray(remote.vocabLearned) && remote.vocabLearned.length) {
      remote.vocabLearned.forEach(id => store.learnedSet.add(id));
      localStorage.setItem(k.vocab, JSON.stringify([...store.learnedSet]));
    }
    if (Array.isArray(remote.kanjiLearned) && remote.kanjiLearned.length) {
      remote.kanjiLearned.forEach(id => store.kanjiLearnedSet.add(id));
      localStorage.setItem(k.kanji, JSON.stringify([...store.kanjiLearnedSet]));
    }
    if (Array.isArray(remote.vocabHard) && remote.vocabHard.length) {
      remote.vocabHard.forEach(id => store.hardVocabSet.add(id));
      localStorage.setItem(k.vocabHard, JSON.stringify([...store.hardVocabSet]));
    }
    if (Array.isArray(remote.kanjiHard) && remote.kanjiHard.length) {
      remote.kanjiHard.forEach(id => store.hardKanjiSet.add(id));
      localStorage.setItem(k.kanjiHard, JSON.stringify([...store.hardKanjiSet]));
    }
    if (Array.isArray(remote.testHistory) && remote.testHistory.length && !store.testHistory.length) {
      store.testHistory = remote.testHistory;
      localStorage.setItem(k.hist, JSON.stringify(store.testHistory));
    }
  } catch {
    // Fallback to localStorage seamlessly
  }
}

export function saveVocabLearned() {
  const k = keysFor(activeLevel);
  const arr = [...store.learnedSet];
  localStorage.setItem(k.vocab, JSON.stringify(arr));
  api.saveProgress(activeLevel, { vocabLearned: arr });
}

export function saveKanjiLearned() {
  const k = keysFor(activeLevel);
  const arr = [...store.kanjiLearnedSet];
  localStorage.setItem(k.kanji, JSON.stringify(arr));
  api.saveProgress(activeLevel, { kanjiLearned: arr });
}

export function saveVocabHard() {
  const k = keysFor(activeLevel);
  const arr = [...store.hardVocabSet];
  localStorage.setItem(k.vocabHard, JSON.stringify(arr));
  api.saveProgress(activeLevel, { vocabHard: arr });
}

export function saveKanjiHard() {
  const k = keysFor(activeLevel);
  const arr = [...store.kanjiHardSet];
  localStorage.setItem(k.kanjiHard, JSON.stringify(arr));
  api.saveProgress(activeLevel, { kanjiHard: arr });
}

export function addTestHistoryEntry(entry) {
  const k = keysFor(activeLevel);
  store.testHistory.unshift(entry);
  store.testHistory = store.testHistory.slice(0, 20);
  localStorage.setItem(k.hist, JSON.stringify(store.testHistory));
  api.saveProgress(activeLevel, { testHistory: store.testHistory });
}

export function clearTestHistory() {
  const k = keysFor(activeLevel);
  store.testHistory = [];
  localStorage.removeItem(k.hist);
  api.saveProgress(activeLevel, { testHistory: [] });
}

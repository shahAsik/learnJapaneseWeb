// Static GitHub Pages API adapter — loads N5 & N4 JSON directly & persists progress/custom words in localStorage
function lvlDir(level = "N5") {
  const up = String(level).toUpperCase();
  if (up === "N3") return "n3";
  if (up === "N4") return "n4";
  return "n5";
}

async function loadStaticJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Static load ${path} failed (${res.status})`);
  return res.json();
}

function customVocabKey(level) {
  return `jlpt_static_custom_vocab_${lvlDir(level)}`;
}

function progressKey(level) {
  return `jlpt_static_progress_${lvlDir(level)}`;
}

function readLocal(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

export const api = {
  fetchHealth: async () => ({ ok: true, app: "jlpt-n5-hub-web", dbEngine: "GitHub Pages (Static)" }),

  fetchVocab: async (level = "N5") => {
    const base = await loadStaticJson(`./data/${lvlDir(level)}/vocab.json`);
    const custom = readLocal(customVocabKey(level), []);
    return [...base, ...custom];
  },

  createVocab: async (payload) => {
    const level = payload.level || "N5";
    const key = customVocabKey(level);
    const custom = readLocal(key, []);
    const item = {
      id: Date.now(),
      level,
      lesson: Number(payload.lesson) || (level === "N3" ? 51 : level === "N4" ? 26 : 1),
      jp: String(payload.jp || "").trim(),
      romaji: String(payload.romaji || "").trim(),
      bn_pron: String(payload.bn_pron || "").trim(),
      kanji: String(payload.kanji || "").trim(),
      en: String(payload.en || "").trim(),
      bn: String(payload.bn || "").trim(),
      tts: String(payload.tts || payload.jp || "").trim()
    };
    custom.push(item);
    writeLocal(key, custom);
    return item;
  },

  fetchKanji: async (level = "N5") => loadStaticJson(`./data/${lvlDir(level)}/kanji.json`),

  fetchGrammar: async (level = "N5") => {
    const list = await loadStaticJson(`./data/${lvlDir(level)}/grammar.json`);
    const map = {};
    if (Array.isArray(list)) {
      list.forEach((item) => {
        map[item.key] = { title: item.title, html: item.html, order: item.order };
      });
    }
    return map;
  },

  fetchGrammarTests: async (level = "N5") => loadStaticJson(`./data/${lvlDir(level)}/grammarTests.json`),

  fetchInteractiveTests: async (level = "N5") => loadStaticJson(`./data/${lvlDir(level)}/passages.json`),

  fetchStories: async (level = "N5") => {
    try {
      return await loadStaticJson(`./data/${lvlDir(level)}/stories.json`);
    } catch {
      return [];
    }
  },

  fetchProgress: async (level = "N5") =>
    readLocal(progressKey(level), {
      vocabLearned: [],
      kanjiLearned: [],
      vocabHard: [],
      kanjiHard: [],
      testHistory: []
    }),

  saveProgress: async (level, payload) => {
    writeLocal(progressKey(level), payload);
  }
};

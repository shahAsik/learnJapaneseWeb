import { api } from "./services/api.js";
import { initVoices, setRepeat2x, getRepeat2x } from "./services/speech.js";
import { store, hydrateProgressFromServer } from "./services/storage.js";
import { initSakura, toggleSakura, isSakuraEnabled, renderSakura } from "./services/sakura.js";
import { createVocabFeature } from "./features/vocab/vocabView.js";
import { createGrammarFeature } from "./features/grammar/grammarView.js";
import { createKanjiFeature } from "./features/kanji/kanjiView.js";
import { createHardFeature } from "./features/hard/hardView.js";
import { createTestsFeature } from "./features/tests/testsView.js";

const data = {
  vocab: [],
  kanji: [],
  grammar: {},
  grammarTests: [],
  stories: [],
  interactive: { passages: [], cloze: [], scrambles: [] }
};

const savedLvl = localStorage.getItem("jlpt_active_level");
const state = {
  level: savedLvl === "N3" ? "N3" : savedLvl === "N4" ? "N4" : "N5",
  activeTab: "vocab",
  currentLesson: 1,
  currentGrammarKey: "1",
  currentKanjiFilter: "all",
  searchQuery: "",
  hideLearned: false,
  hideLearnedKanji: false,
  isFlashcard: false
};

const getState = () => state;
const setState = patch => Object.assign(state, patch);

function syncStickyOffset() {
  const c = document.querySelector(".controls");
  if (c) document.documentElement.style.setProperty("--controls-h", (c.getBoundingClientRect().height + 12) + "px");
}

function updateProgress() {
  const isK = state.activeTab === "kanji";
  const total = isK ? data.kanji.length : data.vocab.length;
  const done = isK ? store.kanjiLearnedSet.size : store.learnedSet.size;
  document.getElementById("progressLabel").textContent = `${state.level} ${isK ? "কানজি শেখা:" : "ভোকাবুলারি শেখা:"}`;
  document.getElementById("progressText").textContent = `${done} / ${total}`;
  document.getElementById("progressFill").style.width = total ? `${(done / total * 100).toFixed(1)}%` : "0%";
}

function updateLevelHeaderUI() {
  const isN3 = state.level === "N3";
  const isN4 = state.level === "N4";
  document.getElementById("lvlN5").classList.toggle("active", !isN4 && !isN3);
  document.getElementById("lvlN4").classList.toggle("active", isN4);
  const lvlN3El = document.getElementById("lvlN3");
  if (lvlN3El) lvlN3El.classList.toggle("active", isN3);
  document.getElementById("appHeader").classList.toggle("level-n4", isN4);
  document.getElementById("appHeader").classList.toggle("level-n3", isN3);

  document.getElementById("headerTitle").textContent = isN3
    ? "🍁 JLPT N3 Bangla Study Hub — Minna no Nihongo Chukyu I"
    : isN4
    ? "🌸 JLPT N4 Bangla Study Hub — Minna no Nihongo II"
    : "🇯🇵 JLPT N5 Bangla Study Hub — Minna no Nihongo I";
  document.getElementById("headerSubtitle").textContent = isN3
    ? `Minna no Nihongo Chukyu I (Lessons 51–62) • ${data.vocab.length}টি N3 ভোকাবুলারি + ১২টি গ্রামার পাঠ + ${data.kanji.length}টি N3 কানজি + ${data.grammarTests.length}টি গ্রামার টেস্ট ও গল্প`
    : isN4
    ? `Minna no Nihongo II (Lessons 26–50) • ${data.vocab.length}টি N4 ভোকাবুলারি + ২৫টি গ্রামার পাঠ + ${data.kanji.length}টি N4 কানজি + ${data.grammarTests.length}টি গ্রামার টেস্ট ও মক এক্সাম`
    : `Minna no Nihongo I (Lessons 1–25) • ${data.vocab.length}টি N5 ভোকাবুলারি + ২৫টি গ্রামার পাঠ + ${data.kanji.length}টি N5 কানজি + ${data.grammarTests.length}টি গ্রামার টেস্ট ও মক এক্সাম`;

  document.getElementById("tabVocab").textContent = `📚 Vocabulary (${data.vocab.length})`;
  document.getElementById("tabGrammar").textContent = isN3 ? "📖 Grammar (পাঠ ৫১–৬২)" : isN4 ? "📖 Grammar (পাঠ ২৬–৫০)" : "📖 Grammar (পাঠ ১–২৫)";
  document.getElementById("tabKanji").textContent = `🈶 Kanji (${data.kanji.length})`;
}

function updateHardBadge() {
  const totalHard = store.hardVocabSet.size + store.hardKanjiSet.size;
  const tab = document.getElementById("tabHard");
  if (tab) tab.textContent = `⭐ Hard (${totalHard})`;
  const mBadge = document.getElementById("mHardCount");
  if (mBadge) mBadge.textContent = totalHard ? ` (${totalHard})` : "";
}

const vocabFeature = createVocabFeature({
  getVocab: () => data.vocab,
  getStories: () => data.stories,
  getState,
  onProgressChange: updateProgress,
  onHardChange: updateHardBadge
});

const kanjiFeature = createKanjiFeature({
  getKanji: () => data.kanji,
  getState,
  onProgressChange: updateProgress,
  onHardChange: updateHardBadge
});

const testsFeature = createTestsFeature({
  getData: () => data,
  getActiveTab: () => state.activeTab,
  onStopAutoPlay: () => {
    vocabFeature.stopAutoPlay();
    hardFeature.stopAutoPlay();
  }
});

const hardFeature = createHardFeature({
  getData: () => data,
  getState,
  onProgressChange: updateProgress,
  onHardChange: updateHardBadge,
  onStartHardQuiz: (questions, label) => {
    switchTab("tests");
    testsFeature.startCustomSession(questions, label);
  }
});

const grammarFeature = createGrammarFeature({
  getGrammar: () => data.grammar,
  getState,
  setState,
  onSwitchTab: switchTab,
  onRebuildPills: buildLessonPills,
  onOpenLessonTest: scopeValue => {
    document.getElementById("testScopeSelect").value = scopeValue;
    switchTab("tests");
    testsFeature.selectMode("mock");
    document.getElementById("testCountSelect").value = "20";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
});

function buildLessonPills() {
  const box = document.getElementById("lessonPills");
  box.innerHTML = "";
  const start = state.level === "N3" ? 51 : state.level === "N4" ? 26 : 1;
  const end = state.level === "N3" ? 62 : state.level === "N4" ? 50 : 25;

  if (state.activeTab === "vocab") {
    const makePill = (label, val) => {
      const btn = document.createElement("button");
      btn.className = "pill" + (state.currentLesson === val ? " active" : "");
      btn.textContent = label;
      btn.onclick = () => {
        vocabFeature.stopAutoPlay();
        state.currentLesson = val;
        if (val >= start && val <= end) state.currentGrammarKey = String(val);
        vocabFeature.resetFlashcardIndex();
        buildLessonPills();
        vocabFeature.render();
      };
      box.appendChild(btn);
    };
    makePill(`সব (${start}–${end})`, 0);
    for (let l = start; l <= end; l++) makePill("L" + l, l);
  } else if (state.activeTab === "grammar") {
    const makeGPill = (label, key) => {
      const btn = document.createElement("button");
      btn.className = "pill" + (state.currentGrammarKey === key ? " active" : "");
      btn.textContent = label;
      btn.onclick = () => {
        vocabFeature.stopAutoPlay();
        state.currentGrammarKey = key;
        if (/^\d+$/.test(key)) state.currentLesson = parseInt(key, 10);
        buildLessonPills();
        grammarFeature.render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      };
      box.appendChild(btn);
    };
    makeGPill("📗 ভূমিকা (Intro)", "intro");
    for (let l = start; l <= end; l++) makeGPill("L" + l, String(l));
    makeGPill("📕 Summary & Charts", "summary");
  } else if (state.activeTab === "kanji") {
    const makeKPill = (label, key) => {
      const btn = document.createElement("button");
      btn.className = "pill" + (state.currentKanjiFilter === key ? " active" : "");
      btn.textContent = label;
      btn.onclick = () => {
        vocabFeature.stopAutoPlay();
        state.currentKanjiFilter = key;
        kanjiFeature.resetFlashcardIndex();
        buildLessonPills();
        kanjiFeature.render();
      };
      box.appendChild(btn);
    };
    makeKPill(`সব (${data.kanji.length})`, "all");
    if (state.level === "N5") {
      makeKPill("⭐ Core N5 (১০০)", "part1");
      makeKPill("🔁 Recurring (১৫৮)", "part2");
    }
    for (let l = start; l <= end; l++) {
      if (data.kanji.some(k => k.lesson === l)) makeKPill("L" + l, "L" + l);
    }
  }
}

function switchTab(tab) {
  vocabFeature.stopAutoPlay();
  hardFeature.stopAutoPlay();
  if (state.activeTab === "tests" && tab !== "tests") testsFeature.stopTimer();
  state.activeTab = tab;

  document.getElementById("tabVocab").classList.toggle("active", tab === "vocab");
  document.getElementById("tabGrammar").classList.toggle("active", tab === "grammar");
  document.getElementById("tabKanji").classList.toggle("active", tab === "kanji");
  document.getElementById("tabHard").classList.toggle("active", tab === "hard");
  document.getElementById("tabTests").classList.toggle("active", tab === "tests");
  document.querySelectorAll("#mobileBottomNav .m-nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tab);
  });

  document.getElementById("vocabSection").style.display = tab === "vocab" ? "block" : "none";
  document.getElementById("grammarSection").style.display = tab === "grammar" ? "block" : "none";
  document.getElementById("kanjiSection").style.display = tab === "kanji" ? "block" : "none";
  document.getElementById("hardSection").style.display = tab === "hard" ? "block" : "none";
  document.getElementById("testsSection").style.display = tab === "tests" ? "block" : "none";

  document.getElementById("lessonPills").style.display = (tab === "tests" || tab === "hard") ? "none" : "flex";
  document.querySelector(".ctrl-search-wrap").style.display = (tab === "grammar" || tab === "tests") ? "none" : "flex";
  document.getElementById("autoPlayBtn").style.display = tab === "vocab" ? "" : "none";
  document.getElementById("modeBtn").style.display = (tab === "grammar" || tab === "tests" || tab === "hard") ? "none" : "";

  updateProgress();
  buildLessonPills();
  if (tab === "vocab") vocabFeature.render();
  else if (tab === "grammar") grammarFeature.render();
  else if (tab === "kanji") kanjiFeature.render();
  else if (tab === "hard") hardFeature.render();
  else testsFeature.renderHistory();
  syncStickyOffset();
}

async function loadLevel(level) {
  vocabFeature.stopAutoPlay();
  testsFeature.stopTimer();
  state.level = level;
  localStorage.setItem("jlpt_active_level", level);

  const firstLesson = level === "N3" ? 51 : level === "N4" ? 26 : 1;
  state.currentLesson = firstLesson;
  state.currentGrammarKey = String(firstLesson);
  state.currentKanjiFilter = "all";
  state.searchQuery = "";
  document.getElementById("searchBox").value = "";
  vocabFeature.resetFlashcardIndex();
  kanjiFeature.resetFlashcardIndex();

  const [vocab, kanji, grammar, grammarTests, interactive, stories] = await Promise.all([
    api.fetchVocab(level),
    api.fetchKanji(level),
    api.fetchGrammar(level),
    api.fetchGrammarTests(level),
    api.fetchInteractiveTests(level),
    api.fetchStories(level)
  ]);
  data.vocab = vocab;
  data.kanji = kanji;
  data.grammar = grammar;
  data.grammarTests = grammarTests;
  data.stories = stories;
  data.interactive = interactive;

  await hydrateProgressFromServer(level);
  updateLevelHeaderUI();
  updateHardBadge();
  testsFeature.resetToLobby(level);
  updateProgress();
  buildLessonPills();

  if (state.activeTab === "vocab") vocabFeature.render();
  else if (state.activeTab === "grammar") grammarFeature.render();
  else if (state.activeTab === "kanji") kanjiFeature.render();
  else if (state.activeTab === "hard") hardFeature.render();
  else testsFeature.renderHistory();
  syncStickyOffset();
}

function bindGlobalControls() {
  document.getElementById("lvlN5").onclick = () => {
    if (state.level !== "N5") loadLevel("N5");
  };
  document.getElementById("lvlN4").onclick = () => {
    if (state.level !== "N4") loadLevel("N4");
  };
  const lvlN3Btn = document.getElementById("lvlN3");
  if (lvlN3Btn) {
    lvlN3Btn.onclick = () => {
      if (state.level !== "N3") loadLevel("N3");
    };
  }

  document.getElementById("tabVocab").onclick = () => switchTab("vocab");
  document.getElementById("tabGrammar").onclick = () => switchTab("grammar");
  document.getElementById("tabKanji").onclick = () => switchTab("kanji");
  document.getElementById("tabHard").onclick = () => switchTab("hard");
  document.getElementById("tabTests").onclick = () => switchTab("tests");

  document.getElementById("repeatBtn").onclick = e => {
    const next = !getRepeat2x();
    setRepeat2x(next);
    e.target.textContent = next ? "🔁 2x ON" : "🔁 2x";
    e.target.classList.toggle("active", next);
  };

  document.getElementById("modeBtn").onclick = e => {
    vocabFeature.stopAutoPlay();
    state.isFlashcard = !state.isFlashcard;
    e.target.textContent = state.isFlashcard ? "📋 Table View" : "🃏 Flashcards";
    e.target.classList.toggle("active", state.isFlashcard);
    if (state.activeTab === "kanji") kanjiFeature.render();
    else vocabFeature.render();
  };

  const opacitySlider = document.getElementById("opacitySlider");
  const opacityVal = document.getElementById("opacityVal");
  if (opacitySlider && opacityVal) {
    const applyOpacity = pct => {
      const clamped = Math.max(0, Math.min(100, Number(pct)));
      document.documentElement.style.setProperty("--card-alpha", (clamped / 100).toFixed(2));
      opacitySlider.value = String(clamped);
      opacityVal.textContent = `${clamped}%`;
    };
    const savedOp = localStorage.getItem("jlpt_card_opacity");
    applyOpacity(savedOp !== null ? savedOp : 85);
    opacitySlider.addEventListener("input", e => {
      applyOpacity(e.target.value);
      localStorage.setItem("jlpt_card_opacity", e.target.value);
    });
  }

  const blossomBtn = document.getElementById("blossomBtn");
  if (blossomBtn) {
    const syncBlossomBtn = () => {
      const on = isSakuraEnabled();
      blossomBtn.textContent = on ? "🌸" : "🚫🌸";
      blossomBtn.classList.toggle("active", on);
    };
    syncBlossomBtn();
    blossomBtn.onclick = () => {
      toggleSakura();
      syncBlossomBtn();
    };
  }

  const themeBtn = document.getElementById("themeBtn");
  if (themeBtn) {
    const savedTheme = localStorage.getItem("jlpt_theme_mode");
    if (savedTheme === "dark") document.body.classList.add("dark");
    const syncThemeBtn = () => {
      const isDark = document.body.classList.contains("dark");
      themeBtn.textContent = isDark ? "☀️" : "🌙";
    };
    syncThemeBtn();
    themeBtn.onclick = () => {
      document.body.classList.toggle("dark");
      const isDark = document.body.classList.contains("dark");
      localStorage.setItem("jlpt_theme_mode", isDark ? "dark" : "light");
      syncThemeBtn();
      renderSakura();
    };
  }

  document.getElementById("searchBox").addEventListener("input", e => {
    vocabFeature.stopAutoPlay();
    hardFeature.stopAutoPlay();
    state.searchQuery = e.target.value;
    vocabFeature.resetFlashcardIndex();
    kanjiFeature.resetFlashcardIndex();
    hardFeature.resetIndex();
    if (state.activeTab === "kanji") kanjiFeature.render();
    else if (state.activeTab === "hard") hardFeature.render();
    else vocabFeature.render();
  });

  document.getElementById("hideLearnedChk").onchange = e => {
    state.hideLearned = e.target.checked;
    vocabFeature.resetFlashcardIndex();
    vocabFeature.render();
  };

  document.getElementById("hideLearnedKanjiChk").onchange = e => {
    state.hideLearnedKanji = e.target.checked;
    kanjiFeature.resetFlashcardIndex();
    kanjiFeature.render();
  };

  // Dynamic Add New Word directly into DB (POST /api/vocab)
  const addBox = document.getElementById("addWordBox");
  const openAdd = document.getElementById("openAddWordBtn");
  const closeAdd = document.getElementById("closeAddWordBtn");
  const saveAdd = document.getElementById("saveNewWordBtn");
  if (openAdd && addBox && saveAdd) {
    openAdd.onclick = () => {
      addBox.style.display = addBox.style.display === "none" ? "block" : "none";
      document.getElementById("awLesson").value = state.currentLesson || (state.level === "N3" ? 51 : state.level === "N4" ? 26 : 1);
      document.getElementById("awStatus").textContent = "";
    };
    closeAdd.onclick = () => { addBox.style.display = "none"; };
    saveAdd.onclick = async () => {
      const status = document.getElementById("awStatus");
      const payload = {
        level: state.level,
        lesson: parseInt(document.getElementById("awLesson").value, 10) || (state.level === "N3" ? 51 : state.level === "N4" ? 26 : 1),
        jp: document.getElementById("awJp").value.trim(),
        romaji: document.getElementById("awRomaji").value.trim(),
        bn_pron: document.getElementById("awBnPron").value.trim(),
        kanji: document.getElementById("awKanji").value.trim(),
        en: document.getElementById("awEn").value.trim(),
        bn: document.getElementById("awBn").value.trim()
      };
      if (!payload.jp || !payload.bn) {
        status.textContent = "⚠️ জাপানি শব্দ ও বাংলা অর্থ অবশ্যই দিতে হবে।";
        return;
      }
      try {
        const created = await api.createVocab(payload);
        data.vocab.push(created);
        updateLevelHeaderUI();
        updateProgress();
        vocabFeature.render();
        ["awJp", "awRomaji", "awBnPron", "awKanji", "awEn", "awBn"].forEach(id => {
          document.getElementById(id).value = "";
        });
        status.textContent = `✅ ডেটাবেজে সেভ হয়েছে (ID #${created.id})!`;
      } catch (err) {
        status.textContent = `❌ ${err.message}`;
      }
    };
  }

  const mToggle = document.getElementById("mobileAudioToggle");
  const ctrlEl = document.querySelector(".controls");
  if (mToggle && ctrlEl) {
    mToggle.onclick = () => {
      const open = ctrlEl.classList.toggle("mobile-open");
      mToggle.classList.toggle("active", open);
    };
  }
  document.querySelectorAll("#mobileBottomNav .m-nav-btn").forEach(btn => {
    btn.onclick = () => {
      switchTab(btn.dataset.tab);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
  });

  window.addEventListener("resize", syncStickyOffset);
}

async function bootstrap() {
  if (localStorage.getItem("jlpt_theme_mode") === "dark") {
    document.body.classList.add("dark");
  }
  initSakura();
  initVoices();
  bindGlobalControls();
  vocabFeature.bindEvents();
  grammarFeature.bindEvents();
  kanjiFeature.bindEvents();
  hardFeature.bindEvents();
  testsFeature.bindEvents();

  try {
    const health = await api.fetchHealth();
    const badge = document.getElementById("dbStatusBadge");
    if (badge && health.dbEngine) {
      badge.textContent = health.dbEngine === "mongodb" ? "🍃 Live DB: MongoDB" : "🗄️ Live DB: SQLite";
    }
    await loadLevel(state.level);
  } catch (err) {
    document.getElementById("showingCount").textContent =
      `⚠️ সার্ভারের সাথে সংযোগ হয়নি (${err.message})। টার্মিনালে "npm start" চালিয়ে http://localhost:5000 ওপেন করুন।`;
  }
}

bootstrap();

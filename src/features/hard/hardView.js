import { escapeHtml } from "../../utils/helpers.js";
import { speakText, cancelSpeech } from "../../services/speech.js";
import {
  store,
  saveVocabHard,
  saveKanjiHard,
  saveVocabLearned,
  saveKanjiLearned
} from "../../services/storage.js";
import { makeVocabQuestions, makeKanjiQuestions } from "../tests/testGenerator.js";

export function createHardFeature({
  getData,
  getState,
  onProgressChange,
  onHardChange,
  onStartHardQuiz
}) {
  let subTab = "vocab"; // "vocab" | "kanji"
  let isCardMode = false;
  let cardIdx = 0;
  let autoPlaying = false;
  let autoIdx = 0;
  let autoTimer = null;

  function getHardVocab() {
    const q = getState().searchQuery.trim().toLowerCase();
    return getData().vocab.filter(v => {
      if (!store.hardVocabSet.has(v.id)) return false;
      if (!q) return true;
      return (
        v.jp.toLowerCase().includes(q) ||
        v.romaji.toLowerCase().includes(q) ||
        v.kanji.toLowerCase().includes(q) ||
        v.en.toLowerCase().includes(q) ||
        v.bn.toLowerCase().includes(q)
      );
    });
  }

  function getHardKanji() {
    const q = getState().searchQuery.trim().toLowerCase();
    return getData().kanji.filter(k => {
      if (!store.hardKanjiSet.has(k.id)) return false;
      if (!q) return true;
      return (
        k.kanji.includes(q) ||
        k.en.toLowerCase().includes(q) ||
        k.bn.toLowerCase().includes(q) ||
        k.story.toLowerCase().includes(q)
      );
    });
  }

  function stopAutoPlay() {
    autoPlaying = false;
    clearTimeout(autoTimer);
    cancelSpeech();
    const btn = document.getElementById("hAutoPlayBtn");
    if (btn) {
      btn.textContent = "▶ সবগুলো শুনুন (Auto-Play)";
      btn.className = "primary";
    }
  }

  function startAutoPlay() {
    const list = subTab === "vocab" ? getHardVocab() : getHardKanji();
    if (!list.length) return;
    autoPlaying = true;
    autoIdx = 0;
    const btn = document.getElementById("hAutoPlayBtn");
    btn.textContent = "⏹ বন্ধ করুন";
    btn.className = "danger";
    const playNext = () => {
      if (!autoPlaying || autoIdx >= list.length) {
        stopAutoPlay();
        return;
      }
      const item = list[autoIdx];
      if (isCardMode) {
        cardIdx = autoIdx;
        renderCard(list);
        document.getElementById("hFcBack").classList.add("shown");
      }
      speakText(item.tts, () => {
        if (!autoPlaying) return;
        autoIdx++;
        autoTimer = setTimeout(playNext, 750);
      });
    };
    playNext();
  }

  function renderCard(list) {
    if (!list.length) return;
    if (cardIdx >= list.length) cardIdx = 0;
    if (cardIdx < 0) cardIdx = list.length - 1;
    const item = list[cardIdx];

    document.getElementById("hFcCounter").textContent =
      `⭐ কঠিন কার্ড ${cardIdx + 1} / ${list.length} (Lesson ${item.lesson})`;
    if (subTab === "vocab") {
      document.getElementById("hFcMain").textContent = item.jp;
      document.getElementById("hFcMain").style.fontSize = "2.1rem";
      document.getElementById("hFcSub").textContent = `${item.kanji ? item.kanji + " • " : ""}${item.romaji}`;
      document.getElementById("hFcExtra").textContent = item.bn_pron ? `উচ্চারণ: ${item.bn_pron}` : "";
      document.getElementById("hFcBn").textContent = item.bn;
      document.getElementById("hFcEn").textContent = item.en;
    } else {
      document.getElementById("hFcMain").textContent = item.kanji;
      document.getElementById("hFcMain").style.fontSize = "4rem";
      document.getElementById("hFcSub").textContent = `Lesson ${item.lesson}`;
      document.getElementById("hFcExtra").textContent = item.radicals || "";
      document.getElementById("hFcBn").textContent = `${item.en} — ${item.bn}`;
      document.getElementById("hFcEn").textContent = item.story || "";
    }
    document.getElementById("hFcBack").classList.remove("shown");
  }

  function render() {
    const vCount = store.hardVocabSet.size;
    const kCount = store.hardKanjiSet.size;
    document.getElementById("hSubVocab").textContent = `📚 কঠিন শব্দ (${vCount})`;
    document.getElementById("hSubKanji").textContent = `🈶 কঠিন কানজি (${kCount})`;
    document.getElementById("hSubVocab").classList.toggle("active", subTab === "vocab");
    document.getElementById("hSubKanji").classList.toggle("active", subTab === "kanji");

    document.getElementById("hQuizRevBtn").style.display = subTab === "vocab" ? "" : "none";
    document.getElementById("hQuizListenBtn").style.display = subTab === "vocab" ? "" : "none";

    const list = subTab === "vocab" ? getHardVocab() : getHardKanji();
    const emptyBox = document.getElementById("hardEmptyState");
    const contentBox = document.getElementById("hardContentWrap");
    const modeBtn = document.getElementById("hCardModeBtn");
    if (modeBtn) {
      modeBtn.textContent = isCardMode ? "📋 তালিকা দেখুন" : "🃏 ফ্ল্যাশকার্ড প্র্যাকটিস";
      modeBtn.classList.toggle("active", isCardMode);
    }

    if (!list.length) {
      emptyBox.style.display = "block";
      contentBox.style.display = "none";
      return;
    }
    emptyBox.style.display = "none";
    contentBox.style.display = "block";

    if (isCardMode) {
      document.getElementById("hardTableWrap").style.display = "none";
      document.getElementById("hardFlashcardWrap").style.display = "block";
      renderCard(list);
      return;
    }

    document.getElementById("hardTableWrap").style.display = "block";
    document.getElementById("hardFlashcardWrap").style.display = "none";

    const tbody = document.getElementById("hardBody");
    tbody.innerHTML = "";
    const frag = document.createDocumentFragment();

    if (subTab === "vocab") {
      list.forEach(item => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td style="text-align:center;"><button class="play-btn" title="শুনুন">🔊</button></td>
          <td>
            <div class="jp-word"><span class="lesson-tag">L${item.lesson}</span>${escapeHtml(item.jp)}</div>
            <div class="romaji">${escapeHtml(item.romaji)}${item.bn_pron ? ` (${escapeHtml(item.bn_pron)})` : ""}</div>
          </td>
          <td class="kanji-cell">${escapeHtml(item.kanji)}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(item.bn)}</div>
            <div style="font-size:0.82rem; color:var(--muted);">${escapeHtml(item.en)}</div>
          </td>
          <td style="text-align:center; white-space:nowrap;">
            <button class="h-master-btn" title="শিখে ফেলেছি — তালিকা থেকে সরান">✅ আয়ত্ত</button>
            <button class="h-rem-btn" title="শুধু স্টার সরান">✕</button>
          </td>
        `;
        const playNow = () => speakText(item.tts);
        tr.querySelector(".play-btn").onclick = playNow;
        tr.querySelector(".jp-word").onclick = playNow;
        tr.querySelector(".h-master-btn").onclick = () => {
          store.hardVocabSet.delete(item.id);
          store.learnedSet.add(item.id);
          saveVocabHard();
          saveVocabLearned();
          onProgressChange();
          onHardChange();
          render();
        };
        tr.querySelector(".h-rem-btn").onclick = () => {
          store.hardVocabSet.delete(item.id);
          saveVocabHard();
          onHardChange();
          render();
        };
        frag.appendChild(tr);
      });
    } else {
      list.forEach(k => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
          <td style="text-align:center;"><button class="play-btn" title="শুনুন">🔊</button></td>
          <td>
            <div class="k-char" style="font-size:1.7rem;">${escapeHtml(k.kanji)} <span class="lesson-tag">L${k.lesson}</span></div>
            <div style="font-size:0.8rem; color:var(--muted);">${escapeHtml(k.radicals)}</div>
          </td>
          <td class="hide-sm" style="font-size:0.84rem; color:var(--muted);">${escapeHtml(k.story)}</td>
          <td>
            <div style="font-weight:700;">${escapeHtml(k.bn)}</div>
            <div style="font-size:0.82rem; color:var(--muted);">${escapeHtml(k.en)}</div>
          </td>
          <td style="text-align:center; white-space:nowrap;">
            <button class="h-master-btn" title="শিখে ফেলেছি — তালিকা থেকে সরান">✅ আয়ত্ত</button>
            <button class="h-rem-btn" title="শুধু স্টার সরান">✕</button>
          </td>
        `;
        tr.querySelector(".play-btn").onclick = () => speakText(k.tts);
        tr.querySelector(".k-char").onclick = () => speakText(k.tts);
        tr.querySelector(".h-master-btn").onclick = () => {
          store.hardKanjiSet.delete(k.id);
          store.kanjiLearnedSet.add(k.id);
          saveKanjiHard();
          saveKanjiLearned();
          onProgressChange();
          onHardChange();
          render();
        };
        tr.querySelector(".h-rem-btn").onclick = () => {
          store.hardKanjiSet.delete(k.id);
          saveKanjiHard();
          onHardChange();
          render();
        };
        frag.appendChild(tr);
      });
    }
    tbody.appendChild(frag);
  }

  function launchQuiz(mode) {
    stopAutoPlay();
    const { vocab, kanji } = getData();
    if (subTab === "vocab") {
      const hardList = getHardVocab();
      if (!hardList.length) return;
      // Generate questions strictly for hard words, using full vocab bank for distractors
      const allQs = makeVocabQuestions(vocab, "all", mode);
      const hardJpSet = new Set(hardList.map(x => x.tts));
      const hardQs = allQs.filter(q => hardJpSet.has(q.tts));
      const lbl = mode === "listening"
        ? "⭐ কঠিন শব্দের লিসেনিং কুইজ"
        : mode === "vocab_bn_jp"
          ? "⭐ কঠিন শব্দের রিভার্স কুইজ"
          : "⭐ কঠিন শব্দের কুইজ (JP → বাংলা)";
      onStartHardQuiz(hardQs, lbl);
    } else {
      const hardList = getHardKanji();
      if (!hardList.length) return;
      const allQs = makeKanjiQuestions(kanji, "all");
      const hardChars = new Set(hardList.map(k => k.kanji));
      const hardWords = new Set(hardList.flatMap(k => (k.words || []).map(w => w.word)));
      const hardQs = allQs.filter(q => hardChars.has(q.jp) || hardWords.has(q.jp));
      onStartHardQuiz(hardQs, "⭐ কঠিন কানজি প্র্যাকটিস কুইজ");
    }
  }

  function bindEvents() {
    document.getElementById("hSubVocab").onclick = () => {
      stopAutoPlay();
      subTab = "vocab";
      cardIdx = 0;
      render();
    };
    document.getElementById("hSubKanji").onclick = () => {
      stopAutoPlay();
      subTab = "kanji";
      cardIdx = 0;
      render();
    };
    document.getElementById("hAutoPlayBtn").onclick = () => (autoPlaying ? stopAutoPlay() : startAutoPlay());
    document.getElementById("hCardModeBtn").onclick = () => {
      stopAutoPlay();
      isCardMode = !isCardMode;
      cardIdx = 0;
      render();
    };
    document.getElementById("hQuizMainBtn").onclick = () => launchQuiz("vocab_jp_bn");
    document.getElementById("hQuizRevBtn").onclick = () => launchQuiz("vocab_bn_jp");
    document.getElementById("hQuizListenBtn").onclick = () => launchQuiz("listening");

    document.getElementById("hFcCard").onclick = () => document.getElementById("hFcBack").classList.toggle("shown");
    document.getElementById("hFcFlip").onclick = () => document.getElementById("hFcBack").classList.toggle("shown");
    document.getElementById("hFcSpeak").onclick = () => {
      const l = subTab === "vocab" ? getHardVocab() : getHardKanji();
      if (l[cardIdx]) speakText(l[cardIdx].tts);
    };
    document.getElementById("hFcPrev").onclick = () => {
      cardIdx--;
      render();
      const l = subTab === "vocab" ? getHardVocab() : getHardKanji();
      if (l[cardIdx]) speakText(l[cardIdx].tts);
    };
    document.getElementById("hFcNext").onclick = () => {
      cardIdx++;
      render();
      const l = subTab === "vocab" ? getHardVocab() : getHardKanji();
      if (l[cardIdx]) speakText(l[cardIdx].tts);
    };
    document.getElementById("hFcMastered").onclick = () => {
      const l = subTab === "vocab" ? getHardVocab() : getHardKanji();
      const item = l[cardIdx];
      if (!item) return;
      if (subTab === "vocab") {
        store.hardVocabSet.delete(item.id);
        store.learnedSet.add(item.id);
        saveVocabHard();
        saveVocabLearned();
      } else {
        store.hardKanjiSet.delete(item.id);
        store.kanjiLearnedSet.add(item.id);
        saveKanjiHard();
        saveKanjiLearned();
      }
      onProgressChange();
      onHardChange();
      render();
    };
  }

  return {
    render,
    bindEvents,
    stopAutoPlay,
    resetIndex: () => { cardIdx = 0; }
  };
}

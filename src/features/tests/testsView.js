import { escapeHtml, shuffleArr, formatMMSS } from "../../utils/helpers.js";
import { speakWithRate, cancelSpeech } from "../../services/speech.js";
import { store, addTestHistoryEntry, clearTestHistory } from "../../services/storage.js";
import { buildShuffledQuestion, generateQuizQuestions } from "./testGenerator.js";
import { createInteractiveModes } from "./interactiveModes.js";

const TEST_MODE_NAMES = {
  grammar: "🧩 Grammar & Particles",
  conjugation: "✍️ Verb & Adj Conjugation",
  vocab_jp_bn: "📚 Vocabulary (JP → বাংলা/EN)",
  vocab_bn_jp: "🔄 Reverse Vocab (বাংলা → JP)",
  listening: "🎧 Listening Test",
  kanji: "🈶 Kanji Meaning & Reading",
  mock: "🏆 Full JLPT N5 Mock Exam"
};

export function createTestsFeature({ getData, getActiveTab, onStopAutoPlay }) {
  let selectedTestMode = "grammar";
  let activeQuiz = [];
  let quizIdx = 0;
  let quizCorrect = 0;
  let quizWrong = 0;
  let quizAnswered = false;
  let quizMistakes = [];
  let quizStartTime = 0;
  let quizTimerId = null;
  let quizRemainingSec = 0;
  let quizLastConfig = null;
  let quizCatStats = {};

  const interactive = createInteractiveModes({
    getData,
    onBackToLobby: () => {
      document.getElementById("testLobby").style.display = "block";
    },
    onHistoryUpdate: () => renderHistory()
  });

  function populateScopes(level = "N5") {
    const sel = document.getElementById("testScopeSelect");
    const isN3 = level === "N3";
    const isN4 = level === "N4";
    const start = isN3 ? 51 : isN4 ? 26 : 1;
    const end = isN3 ? 74 : isN4 ? 50 : 25;
    const groups = isN3
      ? [
          ["all", "সব পাঠ (Lessons 51–74)"],
          ["51-56", "Lessons 51–56 (Chukyu I Part 1)"],
          ["57-62", "Lessons 57–62 (Chukyu I Part 2)"],
          ["63-68", "Lessons 63–68 (Chukyu II Part 1)"],
          ["69-74", "Lessons 69–74 (Chukyu II Part 2)"]
        ]
      : isN4
      ? [
          ["all", "সব পাঠ (Lessons 26–50)"],
          ["26-30", "Lessons 26–30 (～んです, Potential, ～てある/おく)"],
          ["31-35", "Lessons 31–35 (Volitional, 命令・禁止, Conditional ば)"],
          ["36-40", "Lessons 36–40 (～ように, Passive, ～のは, ～ので)"],
          ["41-45", "Lessons 41–45 (বিনয়ী দেওয়া-নেওয়া, ～ために, ～そう/すぎ)"],
          ["46-50", "Lessons 46–50 (～ところ/はず, Causative, Keigo)"]
        ]
      : [
          ["all", "সব পাঠ (Lessons 1–25)"],
          ["1-5", "Lessons 1–5 (মৌলিক ও সময়)"],
          ["6-10", "Lessons 6–10 (ক্রিয়া, বিশেষণ ও あります)"],
          ["11-15", "Lessons 11–15 (সংখ্যা ও て-form)"],
          ["16-20", "Lessons 16–20 (ない/Dictionary/た/Plain)"],
          ["21-25", "Lessons 21–25 (Advanced N5 ও শর্ত)"]
        ];
    sel.innerHTML = "";
    groups.forEach(([val, label]) => {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      sel.appendChild(opt);
    });
    const grp = document.createElement("optgroup");
    grp.label = "নির্দিষ্ট একটি পাঠ (Single Lesson)";
    for (let l = start; l <= end; l++) {
      const opt = document.createElement("option");
      opt.value = "L" + l;
      opt.textContent = `Lesson ${l}`;
      grp.appendChild(opt);
    }
    sel.appendChild(grp);
    sel.value = "all";
  }

  function resetToLobby(level) {
    stopTimer();
    cancelSpeech();
    populateScopes(level);
    interactive.hide();
    document.getElementById("testRunner").style.display = "none";
    document.getElementById("testResult").style.display = "none";
    document.getElementById("testLobby").style.display = "block";
    const heroTitle = document.querySelector(".t-hero h2");
    if (heroTitle) heroTitle.textContent = `📝 JLPT ${level} Test & Mock Exam Center`;
    renderHistory();
  }

  function selectMode(mode) {
    selectedTestMode = mode;
    document.querySelectorAll(".t-mode-card").forEach(c => {
      c.classList.toggle("selected", c.getAttribute("data-mode") === mode);
    });
  }

  function stopTimer() {
    if (quizTimerId) {
      clearInterval(quizTimerId);
      quizTimerId = null;
    }
  }

  function renderHistory() {
    const hist = store.testHistory;
    document.getElementById("tStatTotal").textContent = hist.length;
    if (hist.length) {
      const best = Math.max(...hist.map(h => h.pct));
      const avg = Math.round(hist.reduce((s, h) => s + h.pct, 0) / hist.length);
      document.getElementById("tStatBest").textContent = best + "%";
      document.getElementById("tStatAvg").textContent = avg + "%";
    } else {
      document.getElementById("tStatBest").textContent = "—";
      document.getElementById("tStatAvg").textContent = "—";
    }
    const box = document.getElementById("testHistoryList");
    if (!hist.length) {
      box.innerHTML = "এখনো কোনো টেস্ট দেওয়া হয়নি। উপরে একটি মোড বেছে নিয়ে শুরু করুন!";
      return;
    }
    box.innerHTML = hist.map(h => `
      <div class="t-hist-row">
        <div><strong>${escapeHtml(h.mode)}</strong> <span style="color:var(--muted); font-size:0.78rem;">(${escapeHtml(h.date)})</span></div>
        <div>
          <span style="font-weight:700; margin-right:8px;">${h.score} (${h.pct}%)</span>
          <span class="t-pass-badge ${h.passed ? "pass" : "fail"}" style="padding:2px 8px; font-size:0.72rem; margin:0;">${h.passed ? "PASS" : "PRACTICE"}</span>
        </div>
      </div>
    `).join("");
  }

  function startSession(questions, metaLabel, timed) {
    onStopAutoPlay();
    stopTimer();
    if (!questions.length) {
      alert("এই সিলেকশনে পর্যাপ্ত প্রশ্ন পাওয়া যায়নি। অন্য একটি Lesson Scope বেছে নিন।");
      return;
    }
    activeQuiz = questions;
    quizIdx = 0;
    quizCorrect = 0;
    quizWrong = 0;
    quizAnswered = false;
    quizMistakes = [];
    quizCatStats = {};
    quizStartTime = Date.now();

    document.getElementById("testLobby").style.display = "none";
    document.getElementById("testResult").style.display = "none";
    document.getElementById("testRunner").style.display = "block";
    document.getElementById("tRunModeLabel").textContent = metaLabel;

    const timerEl = document.getElementById("tRunTimer");
    if (timed) {
      quizRemainingSec = questions.length * 30;
      timerEl.style.display = "inline-block";
      timerEl.classList.remove("warn");
      timerEl.textContent = "⏱️ " + formatMMSS(quizRemainingSec);
      quizTimerId = setInterval(() => {
        quizRemainingSec--;
        timerEl.textContent = "⏱️ " + formatMMSS(Math.max(0, quizRemainingSec));
        if (quizRemainingSec <= 30) timerEl.classList.add("warn");
        if (quizRemainingSec <= 0) {
          stopTimer();
          finishQuiz(metaLabel);
        }
      }, 1000);
    } else {
      timerEl.style.display = "none";
    }
    renderQuestion();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderQuestion() {
    const q = activeQuiz[quizIdx];
    quizAnswered = false;
    document.getElementById("tRunCounter").textContent = `প্রশ্ন ${quizIdx + 1} / ${activeQuiz.length}`;
    document.getElementById("tRunScore").textContent = `✅ ${quizCorrect}   ❌ ${quizWrong}`;
    document.getElementById("tProgFill").style.width = `${(quizIdx / activeQuiz.length * 100).toFixed(1)}%`;
    document.getElementById("tQPromptLabel").textContent = q.promptLabel;
    document.getElementById("tQLessonBadge").textContent = `Lesson ${q.lesson} • ${q.catLabel}`;

    const listenBox = document.getElementById("tListenBox");
    const textWrap = document.getElementById("tQTextWrap");
    const speakBtn = document.getElementById("tQSpeakBtn");

    document.getElementById("tQJp").textContent = q.jp;
    document.getElementById("tQRomaji").textContent = q.romaji || "";
    document.getElementById("tQBn").textContent = q.bn || "";

    if (q.listening) {
      listenBox.style.display = "block";
      textWrap.style.display = "none";
      document.getElementById("tListenPlayBtn").onclick = () => speakWithRate(q.tts);
      document.getElementById("tListenSlowBtn").onclick = () => speakWithRate(q.tts, 0.58);
      setTimeout(() => speakWithRate(q.tts), 200);
    } else {
      listenBox.style.display = "none";
      textWrap.style.display = "block";
      speakBtn.style.display = (!q.tts || q.hideTopSpeak) ? "none" : "inline-flex";
      speakBtn.onclick = () => speakWithRate(q.tts);
    }

    const fb = document.getElementById("tFeedback");
    fb.className = "t-feedback";
    fb.style.display = "none";

    const optsGrid = document.getElementById("tOptsGrid");
    optsGrid.innerHTML = "";
    const keys = ["A", "B", "C", "D"];
    q.options.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.className = "t-opt";
      btn.innerHTML = `<span class="t-opt-key">${keys[idx]}</span><span>${escapeHtml(opt)}</span>`;
      btn.onclick = () => submitAnswer(idx);
      optsGrid.appendChild(btn);
    });
  }

  function submitAnswer(chosenIdx) {
    if (quizAnswered) return;
    quizAnswered = true;
    const q = activeQuiz[quizIdx];
    const isRight = chosenIdx === q.ans;
    document.querySelectorAll("#tOptsGrid .t-opt").forEach((b, i) => {
      b.disabled = true;
      if (i === q.ans) b.classList.add("correct");
      else if (i === chosenIdx && !isRight) b.classList.add("wrong");
    });

    if (!quizCatStats[q.catLabel]) quizCatStats[q.catLabel] = { right: 0, total: 0 };
    quizCatStats[q.catLabel].total++;

    if (isRight) {
      quizCorrect++;
      quizCatStats[q.catLabel].right++;
    } else {
      quizWrong++;
      quizMistakes.push({ q, chosenText: q.options[chosenIdx], correctText: q.options[q.ans] });
    }

    if (q.listening) {
      document.getElementById("tQTextWrap").style.display = "block";
      document.getElementById("tQSpeakBtn").style.display = "inline-flex";
      document.getElementById("tQSpeakBtn").onclick = () => speakWithRate(q.tts);
    }

    document.getElementById("tRunScore").textContent = `✅ ${quizCorrect}   ❌ ${quizWrong}`;
    const fb = document.getElementById("tFeedback");
    fb.className = "t-feedback " + (isRight ? "ok" : "bad");
    fb.style.display = "block";
    document.getElementById("tFbTitle").textContent = isRight
      ? "✅ চমৎকার! সঠিক উত্তর!"
      : `❌ ভুল হয়েছে! সঠিক উত্তর: ${q.options[q.ans]}`;
    document.getElementById("tFbExp").textContent = q.exp || "";
    const fbSpeak = document.getElementById("tFbSpeakBtn");
    fbSpeak.style.display = q.tts ? "inline-flex" : "none";
    fbSpeak.onclick = () => speakWithRate(q.tts);
    document.getElementById("tNextBtn").textContent =
      quizIdx === activeQuiz.length - 1 ? "📊 ফলাফল দেখুন" : "পরের প্রশ্ন ➡️";
  }

  function goNextQuestion() {
    if (!quizAnswered) return;
    if (quizIdx < activeQuiz.length - 1) {
      quizIdx++;
      renderQuestion();
    } else {
      finishQuiz(document.getElementById("tRunModeLabel").textContent);
    }
  }

  function finishQuiz(metaLabel) {
    stopTimer();
    cancelSpeech();
    document.getElementById("testRunner").style.display = "none";
    document.getElementById("testResult").style.display = "block";

    const total = activeQuiz.length;
    const pct = total ? Math.round((quizCorrect / total) * 100) : 0;
    const passed = pct >= 60;
    const elapsedSec = Math.max(1, Math.round((Date.now() - quizStartTime) / 1000));

    document.getElementById("tResMode").textContent = metaLabel;
    document.getElementById("tResScore").textContent = `${quizCorrect} / ${total}`;
    document.getElementById("tResPct").textContent = `${pct}%`;
    const badge = document.getElementById("tResPassBadge");
    badge.className = "t-pass-badge " + (passed ? "pass" : "fail");
    badge.textContent = passed ? "🎉 JLPT N5 PASSED! (≥ 60%)" : "💪 আরেকটু অনুশীলন দরকার (< 60%)";
    document.getElementById("tResTime").textContent = `⏱️ মোট সময় লেগেছে: ${formatMMSS(elapsedSec)}`;

    const catKeys = Object.keys(quizCatStats);
    document.getElementById("tResBreakdown").innerHTML = catKeys.length > 1
      ? catKeys.map(k => `<span class="lesson-tag" style="font-size:0.78rem; padding:3px 8px;">${k}: ${quizCatStats[k].right}/${quizCatStats[k].total}</span>`).join(" ")
      : "";

    const retryBtn = document.getElementById("tRetryWrongBtn");
    if (quizMistakes.length > 0) {
      retryBtn.style.display = "inline-flex";
      retryBtn.textContent = `🔁 শুধু ভুল ${quizMistakes.length}টি প্রশ্ন আবার দিন`;
    } else {
      retryBtn.style.display = "none";
    }

    addTestHistoryEntry({
      mode: metaLabel,
      score: `${quizCorrect}/${total}`,
      pct,
      passed,
      date: new Date().toLocaleString()
    });
    renderHistory();

    const mBox = document.getElementById("tMistakeList");
    if (!quizMistakes.length) {
      mBox.innerHTML = `<div class="t-result-card" style="padding:18px; color:#4ade80; font-weight:700;">🌟 অসাধারণ! একটিও ভুল হয়নি — ১০০% নিখুঁত স্কোর!</div>`;
    } else {
      mBox.innerHTML = `<h3 style="margin:0 0 10px; font-size:1rem;">🔍 ভুল প্রশ্নগুলোর রিভিউ (${quizMistakes.length}টি)</h3>` +
        quizMistakes.map((m, idx) => `
          <div class="t-mistake-item">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
              <strong>${idx + 1}. ${escapeHtml(m.q.jp)}</strong>
              ${m.q.tts ? `<button class="g-play" data-tts="${escapeHtml(m.q.tts)}">🔊</button>` : ""}
            </div>
            ${m.q.romaji ? `<div class="g-romaji" style="font-size:0.84rem; margin-bottom:4px;">${escapeHtml(m.q.romaji)}</div>` : ""}
            <div style="color:#f87171;">❌ আপনার উত্তর: ${escapeHtml(m.chosenText)}</div>
            <div style="color:#4ade80;">✅ সঠিক উত্তর: ${escapeHtml(m.correctText)}</div>
            ${m.q.exp ? `<div style="color:var(--muted); margin-top:4px; font-size:0.84rem;">💡 ${escapeHtml(m.q.exp)}</div>` : ""}
          </div>
        `).join("");
      mBox.querySelectorAll(".g-play").forEach(b => {
        b.onclick = () => speakWithRate(b.getAttribute("data-tts"));
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindEvents() {
    populateScopes();
    document.querySelectorAll(".t-mode-card").forEach(card => {
      card.onclick = () => selectMode(card.getAttribute("data-mode"));
    });

    document.getElementById("startTestBtn").onclick = () => {
      const scope = document.getElementById("testScopeSelect").value;
      const count = parseInt(document.getElementById("testCountSelect").value, 10);
      if (selectedTestMode === "passage") return interactive.startPassageMode();
      if (selectedTestMode === "cloze") return interactive.startClozeMode();
      if (selectedTestMode === "match") return interactive.startMatchMode(scope, count);
      if (selectedTestMode === "scramble") return interactive.startScrambleMode(count);

      const timed = document.getElementById("testTimerSelect").value === "on";
      quizLastConfig = { mode: selectedTestMode, scope, count, timed };
      const qs = generateQuizQuestions(getData(), selectedTestMode, scope, count);
      const scopeLabel = document.getElementById("testScopeSelect").selectedOptions[0].textContent;
      startSession(qs, `${TEST_MODE_NAMES[selectedTestMode]} • ${scopeLabel}`, timed);
    };

    document.getElementById("tNextBtn").onclick = goNextQuestion;
    document.getElementById("tQuitBtn").onclick = () => {
      stopTimer();
      cancelSpeech();
      document.getElementById("testRunner").style.display = "none";
      document.getElementById("testLobby").style.display = "block";
    };
    document.getElementById("tBackLobbyBtn").onclick = () => {
      document.getElementById("testResult").style.display = "none";
      document.getElementById("testLobby").style.display = "block";
    };
    document.getElementById("tNewRandomBtn").onclick = () => {
      if (!quizLastConfig) return;
      const qs = generateQuizQuestions(getData(), quizLastConfig.mode, quizLastConfig.scope, quizLastConfig.count);
      const scopeLabel = document.getElementById("testScopeSelect").selectedOptions[0].textContent;
      startSession(qs, `${TEST_MODE_NAMES[quizLastConfig.mode]} • ${scopeLabel}`, quizLastConfig.timed);
    };
    document.getElementById("tRetryWrongBtn").onclick = () => {
      if (!quizMistakes.length) return;
      const retryQs = shuffleArr(quizMistakes.map(m => buildShuffledQuestion({
        ...m.q,
        options: m.q.options,
        ans: m.q.ans
      })));
      startSession(retryQs, "🔁 ভুল প্রশ্নের রিভিশন টেস্ট", false);
    };
    document.getElementById("clearHistoryBtn").onclick = () => {
      clearTestHistory();
      renderHistory();
    };

    window.addEventListener("keydown", e => {
      if (getActiveTab() !== "tests" || document.getElementById("testRunner").style.display !== "block") return;
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
      const key = e.key.toLowerCase();
      if (!quizAnswered) {
        const map = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
        if (key in map) {
          e.preventDefault();
          submitAnswer(map[key]);
        }
      } else if (key === "enter" || key === " ") {
        e.preventDefault();
        goNextQuestion();
      }
    });
  }

  return {
    bindEvents,
    renderHistory,
    selectMode,
    stopTimer,
    resetToLobby,
    startCustomSession: (questions, label) => startSession(questions, label, false)
  };
}

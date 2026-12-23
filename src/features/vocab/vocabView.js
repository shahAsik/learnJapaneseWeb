import { escapeHtml } from "../../utils/helpers.js";
import { speakText, cancelSpeech } from "../../services/speech.js";
import { store, saveVocabLearned, saveVocabHard } from "../../services/storage.js";

export function createVocabFeature({ getVocab, getStories, getState, onProgressChange, onHardChange }) {
  let fcIndex = 0;
  let autoPlaying = false;
  let autoIdx = 0;
  let autoTimer = null;

  function getFiltered() {
    const { currentLesson, searchQuery, hideLearned } = getState();
    const q = searchQuery.trim().toLowerCase();
    return getVocab().filter(item => {
      if (currentLesson !== 0 && item.lesson !== currentLesson) return false;
      if (hideLearned && store.learnedSet.has(item.id)) return false;
      if (!q) return true;
      return (
        item.jp.toLowerCase().includes(q) ||
        item.romaji.toLowerCase().includes(q) ||
        item.kanji.toLowerCase().includes(q) ||
        item.en.toLowerCase().includes(q) ||
        item.bn.toLowerCase().includes(q) ||
        item.bn_pron.toLowerCase().includes(q)
      );
    });
  }

  function clearHighlight() {
    document.querySelectorAll("tr.playing").forEach(el => el.classList.remove("playing"));
  }

  function highlightRow(id) {
    clearHighlight();
    const r = document.getElementById("row-" + id);
    if (r) {
      r.classList.add("playing");
      r.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function stopAutoPlay() {
    autoPlaying = false;
    clearTimeout(autoTimer);
    cancelSpeech();
    clearHighlight();
    const btn = document.getElementById("autoPlayBtn");
    if (btn) {
      btn.textContent = "▶ Auto-Play";
      btn.className = "primary";
    }
  }

  function startAutoPlay() {
    const list = getFiltered();
    if (!list.length) return;
    autoPlaying = true;
    autoIdx = 0;
    const btn = document.getElementById("autoPlayBtn");
    btn.textContent = "⏹ Stop";
    btn.className = "danger";
    const playNext = () => {
      if (!autoPlaying || autoIdx >= list.length) {
        stopAutoPlay();
        return;
      }
      const item = list[autoIdx];
      if (getState().isFlashcard) {
        fcIndex = autoIdx;
        renderFlashcard(list);
        document.getElementById("fcBack").classList.add("shown");
      } else {
        highlightRow(item.id);
      }
      speakText(item.tts, () => {
        if (!autoPlaying) return;
        autoIdx++;
        autoTimer = setTimeout(playNext, 750);
      });
    };
    playNext();
  }

  function renderFlashcard(list) {
    if (!list.length) {
      document.getElementById("fcCounter").textContent = "কোনো শব্দ পাওয়া যায়নি";
      return;
    }
    if (fcIndex >= list.length) fcIndex = 0;
    if (fcIndex < 0) fcIndex = list.length - 1;
    const item = list[fcIndex];
    document.getElementById("fcCounter").textContent = `কার্ড ${fcIndex + 1} / ${list.length} (Lesson ${item.lesson})`;
    document.getElementById("fcJp").textContent = item.jp;
    document.getElementById("fcKanji").textContent = item.kanji || "";
    document.getElementById("fcRomaji").textContent = item.romaji;
    document.getElementById("fcPron").textContent = item.bn_pron ? `উচ্চারণ: ${item.bn_pron}` : "";
    document.getElementById("fcBn").textContent = item.bn;
    document.getElementById("fcEn").textContent = item.en;
    document.getElementById("fcBack").classList.remove("shown");
    document.getElementById("fcMark").textContent = store.learnedSet.has(item.id) ? "✅ শেখা হয়েছে" : "⬜ শিখেছি";
    const hardBtn = document.getElementById("fcHard");
    if (hardBtn) {
      const isHard = store.hardVocabSet.has(item.id);
      hardBtn.textContent = isHard ? "⭐ কঠিন তালিকায় আছে" : "☆ কঠিন হিসেবে রাখুন";
      hardBtn.classList.toggle("active", isHard);
    }
  }

  function render() {
    const { currentLesson, isFlashcard, level } = getState();
    const list = getFiltered();
    const rangeTxt = level === "N3" ? "Lessons 51–62" : level === "N4" ? "Lessons 26–50" : "Lessons 1–25";
    document.getElementById("showingCount").textContent =
      (currentLesson === 0 ? `সকল পাঠ (${rangeTxt})` : `Lesson ${currentLesson}`) +
      ` — মোট ${list.length}টি শব্দ দেখাচ্ছে`;

    if (isFlashcard) {
      document.getElementById("tableView").style.display = "none";
      document.getElementById("flashcardView").style.display = "block";
      renderFlashcard(list);
      return;
    }
    document.getElementById("tableView").style.display = "block";
    document.getElementById("flashcardView").style.display = "none";

    const tbody = document.getElementById("vocabBody");
    tbody.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach(item => {
      const tr = document.createElement("tr");
      tr.id = "row-" + item.id;
      if (store.learnedSet.has(item.id)) tr.classList.add("learned-row");
      const isHard = store.hardVocabSet.has(item.id);
      tr.innerHTML = `
        <td style="text-align:center;">
          <button class="play-btn" title="জাপানি উচ্চারণ শুনুন">🔊</button>
        </td>
        <td>
          <div class="jp-word">${currentLesson === 0 ? `<span class="lesson-tag">L${item.lesson}</span>` : ""}${escapeHtml(item.jp)}</div>
          <div class="romaji">${escapeHtml(item.romaji)}</div>
        </td>
        <td class="hide-sm">${escapeHtml(item.bn_pron)}</td>
        <td class="kanji-cell">${escapeHtml(item.kanji)}</td>
        <td class="hide-sm">${escapeHtml(item.en)}</td>
        <td>${escapeHtml(item.bn)}</td>
        <td style="text-align:center;">
          <button class="star-btn ${isHard ? "starred" : ""}" title="কঠিন শব্দ হিসেবে সেভ করুন">${isHard ? "⭐" : "☆"}</button>
        </td>
        <td class="chk-wrap"><input type="checkbox" ${store.learnedSet.has(item.id) ? "checked" : ""}></td>
      `;
      const playNow = () => {
        stopAutoPlay();
        highlightRow(item.id);
        speakText(item.tts, () => clearHighlight());
      };
      tr.querySelector(".play-btn").onclick = playNow;
      tr.querySelector(".jp-word").onclick = playNow;
      tr.querySelector(".kanji-cell").onclick = playNow;
      tr.querySelector(".star-btn").onclick = e => {
        const btn = e.currentTarget;
        if (store.hardVocabSet.has(item.id)) {
          store.hardVocabSet.delete(item.id);
          btn.textContent = "☆";
          btn.classList.remove("starred");
        } else {
          store.hardVocabSet.add(item.id);
          btn.textContent = "⭐";
          btn.classList.add("starred");
        }
        saveVocabHard();
        if (onHardChange) onHardChange();
      };
      tr.querySelector('input[type="checkbox"]').onchange = e => {
        if (e.target.checked) {
          store.learnedSet.add(item.id);
          tr.classList.add("learned-row");
        } else {
          store.learnedSet.delete(item.id);
          tr.classList.remove("learned-row");
        }
        saveVocabLearned();
        onProgressChange();
      };
      frag.appendChild(tr);
    });
    tbody.appendChild(frag);
    renderChapterStory(currentLesson);
  }

  function splitStorySentences(text, regex) {
    return (String(text || "").match(regex) || []).map(s => s.trim()).filter(Boolean);
  }

  function renderChapterStory(currentLesson) {
    const box = document.getElementById("vocabStoryBox");
    if (!box) return;
    if (!currentLesson || currentLesson === 0) {
      box.innerHTML = `<div class="v-story-hint">📖 যেকোনো একটি Lesson সিলেক্ট করলে সেই অধ্যায়ের ভোকাবুলারি দিয়ে তৈরি জাপানি গল্প (Romaji ও বাংলা অর্থসহ) নিচে দেখা যাবে।</div>`;
      return;
    }
    const stories = typeof getStories === "function" ? getStories() : [];
    const story = stories.find(s => Number(s.lesson) === Number(currentLesson));
    if (!story) {
      box.innerHTML = "";
      return;
    }
    const chips = (story.keywords || [])
      .map(k => `<span class="v-story-chip">${escapeHtml(k)}</span>`)
      .join("");

    const jpList = splitStorySentences(story.jp, /[^。！？]+(?:[。！？]+[」』”]?|$)/g);
    const roList = splitStorySentences(story.romaji, /[^.!?]+(?:[.!?]+['"”’]?|$)/g);
    const bnList = splitStorySentences(story.bn, /[^।!?]+(?:[।!?]+['"”’]?|$)/g);

    const isExactMatch = jpList.length > 0 && jpList.length === roList.length && roList.length === bnList.length;
    let bodyHtml = "";

    if (isExactMatch) {
      bodyHtml = `
        <div class="v-story-cols-wrap">
          <div class="v-story-grid v-story-grid-head">
            <div>🇯🇵 Japanese</div>
            <div>🔤 Romaji</div>
            <div>🇧🇩 বাংলা অর্থ</div>
          </div>
          ${jpList.map((jpLine, idx) => `
            <div class="v-story-grid v-story-grid-row">
              <div class="v-story-col-jp" data-sent-tts="${escapeHtml(jpLine)}" title="এই বাক্যটি শুনুন">${escapeHtml(jpLine)}</div>
              <div class="v-story-col-ro">${escapeHtml(roList[idx])}</div>
              <div class="v-story-col-bn">${escapeHtml(bnList[idx])}</div>
            </div>
          `).join("")}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="v-story-cols-wrap">
          <div class="v-story-grid v-story-grid-head">
            <div>🇯🇵 Japanese</div>
            <div>🔤 Romaji</div>
            <div>🇧🇩 বাংলা অর্থ</div>
          </div>
          <div class="v-story-grid v-story-grid-row v-story-grid-full">
            <div class="v-story-col-jp">${escapeHtml(story.jp)}</div>
            <div class="v-story-col-ro">${escapeHtml(story.romaji)}</div>
            <div class="v-story-col-bn">${escapeHtml(story.bn)}</div>
          </div>
        </div>
      `;
    }

    box.innerHTML = `
      <div class="v-story-card">
        <div class="v-story-head">
          <div>
            <div class="v-story-badge">📖 Lesson ${story.lesson} — Vocabulary Story</div>
            <h3 class="v-story-title">${escapeHtml(story.title_jp)} <span class="v-story-title-bn">(${escapeHtml(story.title_bn)})</span></h3>
          </div>
          <button type="button" class="primary v-story-play" id="vocabStoryPlayBtn">🔊 গল্প শুনুন</button>
        </div>
        ${chips ? `<div class="v-story-chips">${chips}</div>` : ""}
        ${bodyHtml}
      </div>
    `;
    const playBtn = document.getElementById("vocabStoryPlayBtn");
    if (playBtn) {
      playBtn.onclick = () => {
        stopAutoPlay();
        speakText(story.jp);
      };
    }
    box.querySelectorAll("[data-sent-tts]").forEach(el => {
      el.onclick = () => {
        stopAutoPlay();
        speakText(el.getAttribute("data-sent-tts"));
      };
    });
  }

  function bindEvents() {
    document.getElementById("autoPlayBtn").onclick = () => (autoPlaying ? stopAutoPlay() : startAutoPlay());
    document.getElementById("fcCard").onclick = () => document.getElementById("fcBack").classList.toggle("shown");
    document.getElementById("fcFlip").onclick = () => document.getElementById("fcBack").classList.toggle("shown");
    document.getElementById("fcSpeak").onclick = () => {
      const l = getFiltered();
      if (l[fcIndex]) speakText(l[fcIndex].tts);
    };
    document.getElementById("fcPrev").onclick = () => {
      fcIndex--;
      render();
      const l = getFiltered();
      if (l[fcIndex]) speakText(l[fcIndex].tts);
    };
    document.getElementById("fcNext").onclick = () => {
      fcIndex++;
      render();
      const l = getFiltered();
      if (l[fcIndex]) speakText(l[fcIndex].tts);
    };
    document.getElementById("fcMark").onclick = () => {
      const l = getFiltered();
      const item = l[fcIndex];
      if (!item) return;
      if (store.learnedSet.has(item.id)) store.learnedSet.delete(item.id);
      else store.learnedSet.add(item.id);
      saveVocabLearned();
      onProgressChange();
      renderFlashcard(l);
    };
    const fcHard = document.getElementById("fcHard");
    if (fcHard) {
      fcHard.onclick = () => {
        const l = getFiltered();
        const item = l[fcIndex];
        if (!item) return;
        if (store.hardVocabSet.has(item.id)) store.hardVocabSet.delete(item.id);
        else store.hardVocabSet.add(item.id);
        saveVocabHard();
        if (onHardChange) onHardChange();
        renderFlashcard(l);
      };
    }
  }

  return {
    render,
    bindEvents,
    stopAutoPlay,
    resetFlashcardIndex: () => { fcIndex = 0; }
  };
}

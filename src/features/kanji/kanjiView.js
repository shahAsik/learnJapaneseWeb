import { escapeHtml } from "../../utils/helpers.js";
import { speakText } from "../../services/speech.js";
import { store, saveKanjiLearned, saveKanjiHard } from "../../services/storage.js";

export function createKanjiFeature({ getKanji, getState, onProgressChange, onHardChange }) {
  let kfcIndex = 0;

  function getFiltered() {
    const { currentKanjiFilter, searchQuery, hideLearnedKanji } = getState();
    const q = searchQuery.trim().toLowerCase();
    return getKanji().filter(k => {
      if (currentKanjiFilter === "part1" && k.part !== 1) return false;
      if (currentKanjiFilter === "part2" && k.part !== 2) return false;
      if (currentKanjiFilter.startsWith("L") && k.lesson !== parseInt(currentKanjiFilter.slice(1), 10)) return false;
      if (hideLearnedKanji && store.kanjiLearnedSet.has(k.id)) return false;
      if (!q) return true;
      const wordsText = k.words.map(w => `${w.word} ${w.kana} ${w.romaji} ${w.meaning}`).join(" ").toLowerCase();
      return (
        k.kanji.includes(q) ||
        k.en.toLowerCase().includes(q) ||
        k.bn.toLowerCase().includes(q) ||
        k.radicals.toLowerCase().includes(q) ||
        k.story.toLowerCase().includes(q) ||
        wordsText.includes(q)
      );
    });
  }

  function renderFlashcard(list) {
    if (!list.length) {
      document.getElementById("kfcCounter").textContent = "কোনো কানজি পাওয়া যায়নি";
      return;
    }
    if (kfcIndex >= list.length) kfcIndex = 0;
    if (kfcIndex < 0) kfcIndex = list.length - 1;
    const k = list[kfcIndex];
    document.getElementById("kfcCounter").textContent =
      `কানজি কার্ড ${kfcIndex + 1} / ${list.length} (Lesson ${k.lesson} • ${k.part === 1 ? "Core N5" : "Recurring"})`;
    document.getElementById("kfcChar").textContent = k.kanji;
    document.getElementById("kfcMeta").textContent = `Lesson ${k.lesson}`;
    document.getElementById("kfcMeaning").textContent = `${k.en} — ${k.bn}`;
    document.getElementById("kfcRadicals").textContent = k.radicals;
    document.getElementById("kfcStory").textContent = k.story;
    const wBox = document.getElementById("kfcWords");
    wBox.innerHTML = k.words.map(w => `
      <div class="k-word-item">
        ${w.tts ? `<button class="g-play" data-tts="${escapeHtml(w.tts)}">🔊</button>` : ""}
        <div><span class="k-word-main">${escapeHtml(w.word)}</span> (${escapeHtml(w.kana)}) <span class="g-romaji">${escapeHtml(w.romaji)}</span> — ${escapeHtml(w.meaning)}</div>
      </div>
    `).join("");
    wBox.querySelectorAll(".g-play").forEach(b => {
      b.onclick = ev => {
        ev.stopPropagation();
        speakText(b.getAttribute("data-tts"));
      };
    });
    document.getElementById("kfcBack").classList.remove("shown");
    document.getElementById("kfcMark").textContent = store.kanjiLearnedSet.has(k.id) ? "✅ শেখা হয়েছে" : "⬜ শিখেছি";
    const kHard = document.getElementById("kfcHard");
    if (kHard) {
      const isHard = store.hardKanjiSet.has(k.id);
      kHard.textContent = isHard ? "⭐ কঠিন তালিকায় আছে" : "☆ কঠিন হিসেবে রাখুন";
      kHard.classList.toggle("active", isHard);
    }
  }

  function render() {
    const list = getFiltered();
    document.getElementById("kanjiShowingCount").textContent = `মোট ${list.length}টি কানজি দেখাচ্ছে`;
    if (getState().isFlashcard) {
      document.getElementById("kanjiTableView").style.display = "none";
      document.getElementById("kanjiFlashcardView").style.display = "block";
      renderFlashcard(list);
      return;
    }
    document.getElementById("kanjiTableView").style.display = "block";
    document.getElementById("kanjiFlashcardView").style.display = "none";

    const tbody = document.getElementById("kanjiBody");
    tbody.innerHTML = "";
    const frag = document.createDocumentFragment();
    list.forEach(k => {
      const tr = document.createElement("tr");
      if (store.kanjiLearnedSet.has(k.id)) tr.classList.add("learned-row");
      const wordsHtml = k.words.map(w => `
        <div class="k-word-item">
          ${w.tts ? `<button class="g-play" data-tts="${escapeHtml(w.tts)}" title="শুনুন">🔊</button>` : ""}
          <div>
            <span class="k-word-main">${escapeHtml(w.word)}</span>
            ${w.kana ? ` <span style="color:var(--muted);">(${escapeHtml(w.kana)})</span>` : ""}
            ${w.romaji ? ` <span class="g-romaji">${escapeHtml(w.romaji)}</span>` : ""}
            ${w.meaning ? ` — ${escapeHtml(w.meaning)}` : ""}
          </div>
        </div>
      `).join("");
      const isHard = store.hardKanjiSet.has(k.id);
      tr.innerHTML = `
        <td style="text-align:center;">
          <div class="k-char" title="ক্লিক করে শুনুন">${escapeHtml(k.kanji)}</div>
          <div style="font-size:0.74rem; color:var(--muted); margin-top:2px;">Lesson ${k.lesson}</div>
          <span class="k-badge ${k.part === 1 ? "core" : "rec"}">${k.part === 1 ? "Core" : "Recurring"}</span>
        </td>
        <td>
          <div style="font-weight:700;">${escapeHtml(k.en)}</div>
          <div style="color:var(--romaji); margin-top:3px;">${escapeHtml(k.bn)}</div>
        </td>
        <td class="hide-sm">
          <div class="k-radicals">${escapeHtml(k.radicals)}</div>
          <div class="k-story">${escapeHtml(k.story)}</div>
        </td>
        <td>${wordsHtml}</td>
        <td style="text-align:center;">
          <button class="star-btn ${isHard ? "starred" : ""}" title="কঠিন কানজি হিসেবে সেভ করুন">${isHard ? "⭐" : "☆"}</button>
        </td>
        <td class="chk-wrap"><input type="checkbox" ${store.kanjiLearnedSet.has(k.id) ? "checked" : ""}></td>
      `;
      tr.querySelector(".k-char").onclick = () => speakText(k.tts);
      tr.querySelector(".star-btn").onclick = e => {
        const btn = e.currentTarget;
        if (store.hardKanjiSet.has(k.id)) {
          store.hardKanjiSet.delete(k.id);
          btn.textContent = "☆";
          btn.classList.remove("starred");
        } else {
          store.hardKanjiSet.add(k.id);
          btn.textContent = "⭐";
          btn.classList.add("starred");
        }
        saveKanjiHard();
        if (onHardChange) onHardChange();
      };
      tr.querySelectorAll(".g-play").forEach(btn => {
        btn.onclick = () => {
          btn.classList.add("speaking");
          speakText(btn.getAttribute("data-tts"), () => btn.classList.remove("speaking"));
        };
      });
      tr.querySelector('input[type="checkbox"]').onchange = e => {
        if (e.target.checked) {
          store.kanjiLearnedSet.add(k.id);
          tr.classList.add("learned-row");
        } else {
          store.kanjiLearnedSet.delete(k.id);
          tr.classList.remove("learned-row");
        }
        saveKanjiLearned();
        onProgressChange();
      };
      frag.appendChild(tr);
    });
    tbody.appendChild(frag);
  }

  function bindEvents() {
    document.getElementById("kfcCard").onclick = () => document.getElementById("kfcBack").classList.toggle("shown");
    document.getElementById("kfcFlip").onclick = () => document.getElementById("kfcBack").classList.toggle("shown");
    document.getElementById("kfcSpeak").onclick = () => {
      const l = getFiltered();
      if (l[kfcIndex]) speakText(l[kfcIndex].tts);
    };
    document.getElementById("kfcPrev").onclick = () => {
      kfcIndex--;
      render();
      const l = getFiltered();
      if (l[kfcIndex]) speakText(l[kfcIndex].tts);
    };
    document.getElementById("kfcNext").onclick = () => {
      kfcIndex++;
      render();
      const l = getFiltered();
      if (l[kfcIndex]) speakText(l[kfcIndex].tts);
    };
    document.getElementById("kfcMark").onclick = () => {
      const l = getFiltered();
      const k = l[kfcIndex];
      if (!k) return;
      if (store.kanjiLearnedSet.has(k.id)) store.kanjiLearnedSet.delete(k.id);
      else store.kanjiLearnedSet.add(k.id);
      saveKanjiLearned();
      onProgressChange();
      renderFlashcard(l);
    };
    const kfcHard = document.getElementById("kfcHard");
    if (kfcHard) {
      kfcHard.onclick = () => {
        const l = getFiltered();
        const k = l[kfcIndex];
        if (!k) return;
        if (store.hardKanjiSet.has(k.id)) store.hardKanjiSet.delete(k.id);
        else store.hardKanjiSet.add(k.id);
        saveKanjiHard();
        if (onHardChange) onHardChange();
        renderFlashcard(l);
      };
    }
  }

  return {
    render,
    bindEvents,
    resetFlashcardIndex: () => { kfcIndex = 0; }
  };
}

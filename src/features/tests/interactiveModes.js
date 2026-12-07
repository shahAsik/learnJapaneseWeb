import { escapeHtml, shuffleArr, matchScope } from "../../utils/helpers.js";
import { speakWithRate, cancelSpeech } from "../../services/speech.js";
import { addTestHistoryEntry } from "../../services/storage.js";
import { buildShuffledQuestion } from "./testGenerator.js";

export function createInteractiveModes({ getData, onBackToLobby, onHistoryUpdate }) {
  const host = () => document.getElementById("testSpecialRunner");

  function showHost(html) {
    document.getElementById("testLobby").style.display = "none";
    document.getElementById("testRunner").style.display = "none";
    document.getElementById("testResult").style.display = "none";
    const el = host();
    el.style.display = "block";
    el.innerHTML = html;
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function exitToLobby() {
    cancelSpeech();
    host().style.display = "none";
    onBackToLobby();
  }

  /* ===================== 1. READING PASSAGE COMPREHENSION ===================== */
  function startPassageMode() {
    const passages = shuffleArr(getData().interactive?.passages || []);
    if (!passages.length) return alert("কোনো Reading Passage পাওয়া যায়নি।");
    let pIdx = 0;

    function renderPassage() {
      const p = passages[pIdx];
      const qs = p.questions.map(q => buildShuffledQuestion(q));
      let answeredCount = 0;
      let correctCount = 0;

      showHost(`
        <div class="t-topbar">
          <div><strong>📖 Reading Passage</strong> • অনুচ্ছেদ ${pIdx + 1} / ${passages.length} (Lesson ${p.lesson})</div>
          <div style="display:flex; gap:8px;">
            <button id="spPrevP" ${pIdx === 0 ? "disabled" : ""}>⬅️ আগের অনুচ্ছেদ</button>
            <button id="spNextP" ${pIdx === passages.length - 1 ? "disabled" : ""}>পরের অনুচ্ছেদ ➡️</button>
            <button id="spExit">✕ লবি</button>
          </div>
        </div>
        <div class="t-qcard">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            <h3 style="margin:0; color:var(--accent);">${escapeHtml(p.title)}</h3>
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button id="spSpeakP" class="primary">🔊 পুরো অনুচ্ছেদ শুনুন</button>
              <button id="spHintBtn">👁️ Romaji ও বাংলা অনুবাদ</button>
            </div>
          </div>
          <div class="t-passage-box">${escapeHtml(p.jp)}</div>
          <div id="spHintBox" class="t-passage-hint" style="display:none;">
            <div class="g-romaji" style="margin-bottom:6px;">${escapeHtml(p.romaji)}</div>
            <div>${escapeHtml(p.bn)}</div>
          </div>
          <div id="spQuestions" style="margin-top:16px; display:flex; flex-direction:column; gap:14px;"></div>
        </div>
      `);

      document.getElementById("spExit").onclick = exitToLobby;
      document.getElementById("spSpeakP").onclick = () => speakWithRate(p.jp);
      document.getElementById("spHintBtn").onclick = () => {
        const b = document.getElementById("spHintBox");
        b.style.display = b.style.display === "none" ? "block" : "none";
      };
      document.getElementById("spPrevP").onclick = () => { if (pIdx > 0) { pIdx--; renderPassage(); } };
      document.getElementById("spNextP").onclick = () => { if (pIdx < passages.length - 1) { pIdx++; renderPassage(); } };

      const qBox = document.getElementById("spQuestions");
      qs.forEach((q, qi) => {
        const card = document.createElement("div");
        card.className = "t-sub-q";
        const keys = ["A", "B", "C", "D"];
        card.innerHTML = `
          <div style="font-weight:700; margin-bottom:2px;">প্রশ্ন ${qi + 1}: ${escapeHtml(q.q_jp)}</div>
          <div class="g-romaji" style="font-size:0.84rem;">${escapeHtml(q.q_romaji)}</div>
          <div style="font-size:0.84rem; color:var(--muted); margin-bottom:8px;">${escapeHtml(q.q_bn)}</div>
          <div class="t-opts">
            ${q.options.map((o, oi) => `<button class="t-opt" data-oi="${oi}"><span class="t-opt-key">${keys[oi]}</span><span>${escapeHtml(o)}</span></button>`).join("")}
          </div>
          <div class="t-feedback" style="margin-top:8px;"></div>
        `;
        let done = false;
        card.querySelectorAll(".t-opt").forEach(btn => {
          btn.onclick = () => {
            if (done) return;
            done = true;
            const chosen = parseInt(btn.getAttribute("data-oi"), 10);
            const right = chosen === q.ans;
            answeredCount++;
            if (right) correctCount++;
            card.querySelectorAll(".t-opt").forEach((b, i) => {
              b.disabled = true;
              if (i === q.ans) b.classList.add("correct");
              else if (i === chosen && !right) b.classList.add("wrong");
            });
            const fb = card.querySelector(".t-feedback");
            fb.className = "t-feedback " + (right ? "ok" : "bad");
            fb.innerHTML = `<strong>${right ? "✅ সঠিক!" : "❌ ভুল হয়েছে!"}</strong> ${escapeHtml(q.exp)}`;
            if (answeredCount === qs.length) {
              const pct = Math.round((correctCount / qs.length) * 100);
              addTestHistoryEntry({
                mode: `📖 Reading: ${p.title}`,
                score: `${correctCount}/${qs.length}`,
                pct,
                passed: pct >= 60,
                date: new Date().toLocaleString()
              });
              onHistoryUpdate();
            }
          };
        });
        qBox.appendChild(card);
      });
    }
    renderPassage();
  }

  /* ===================== 2. PASSAGE FILL-IN-THE-GAP (CLOZE) ===================== */
  function startClozeMode() {
    const list = shuffleArr(getData().interactive?.cloze || []);
    if (!list.length) return alert("কোনো Fill-in-the-Gap অনুচ্ছেদ পাওয়া যায়নি।");
    let cIdx = 0;

    function renderCloze() {
      const item = list[cIdx];
      const blanks = item.blanks.map(b => buildShuffledQuestion(b));

      // Replace [1], [2]... with inline <select> dropdowns
      let htmlText = escapeHtml(item.text);
      blanks.forEach((b, bi) => {
        const optsHtml = `<option value="-1">--- (${bi + 1}) বাছুন ---</option>` +
          b.options.map((o, oi) => `<option value="${oi}">${escapeHtml(o)}</option>`).join("");
        htmlText = htmlText.replace(
          `[${bi + 1}]`,
          `<select class="t-cloze-select" data-bi="${bi}">${optsHtml}</select>`
        );
      });

      showHost(`
        <div class="t-topbar">
          <div><strong>🕳️ Passage Fill-in-the-Gap</strong> • অনুচ্ছেদ ${cIdx + 1} / ${list.length} (Lesson ${item.lesson})</div>
          <div style="display:flex; gap:8px;">
            <button id="clPrev" ${cIdx === 0 ? "disabled" : ""}>⬅️ আগেরটি</button>
            <button id="clNext" ${cIdx === list.length - 1 ? "disabled" : ""}>পরেরটি ➡️</button>
            <button id="clExit">✕ লবি</button>
          </div>
        </div>
        <div class="t-qcard">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:12px;">
            <h3 style="margin:0; color:var(--accent);">${escapeHtml(item.title)}</h3>
            <div style="display:flex; gap:6px;">
              <button id="clSpeak">🔊 পুরো অনুচ্ছেদ শুনুন</button>
              <button id="clHintBtn">👁️ বাংলা অর্থ ও Romaji</button>
            </div>
          </div>
          <div class="t-passage-box t-cloze-box">${htmlText}</div>
          <div id="clHintBox" class="t-passage-hint" style="display:none;">
            <div class="g-romaji" style="margin-bottom:5px;">${escapeHtml(item.romaji)}</div>
            <div>${escapeHtml(item.bn)}</div>
          </div>
          <div style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <button id="clCheckBtn" class="primary">✅ উত্তর যাচাই করুন (Check Answers)</button>
            <span id="clScoreText" style="font-weight:700;"></span>
          </div>
          <div id="clExpList" style="margin-top:14px; display:flex; flex-direction:column; gap:8px;"></div>
        </div>
      `);

      document.getElementById("clExit").onclick = exitToLobby;
      document.getElementById("clSpeak").onclick = () => speakWithRate(item.tts);
      document.getElementById("clHintBtn").onclick = () => {
        const b = document.getElementById("clHintBox");
        b.style.display = b.style.display === "none" ? "block" : "none";
      };
      document.getElementById("clPrev").onclick = () => { if (cIdx > 0) { cIdx--; renderCloze(); } };
      document.getElementById("clNext").onclick = () => { if (cIdx < list.length - 1) { cIdx++; renderCloze(); } };

      document.getElementById("clCheckBtn").onclick = () => {
        const selects = host().querySelectorAll(".t-cloze-select");
        let right = 0;
        const expLines = [];
        selects.forEach((sel, bi) => {
          const val = parseInt(sel.value, 10);
          const b = blanks[bi];
          const ok = val === b.ans;
          if (ok) right++;
          sel.classList.remove("ok", "bad");
          sel.classList.add(ok ? "ok" : "bad");
          expLines.push(`
            <div class="t-feedback ${ok ? "ok" : "bad"}" style="margin:0; padding:8px 12px; font-size:0.86rem;">
              <strong>(${bi + 1}) ${ok ? "✅ সঠিক" : "❌ ভুল"} — সঠিক উত্তর: ${escapeHtml(b.options[b.ans])}</strong>
              <div style="color:var(--muted); margin-top:2px;">💡 ${escapeHtml(b.exp)}</div>
            </div>
          `);
        });
        const pct = Math.round((right / blanks.length) * 100);
        document.getElementById("clScoreText").textContent = `স্কোর: ${right} / ${blanks.length} (${pct}%)`;
        document.getElementById("clExpList").innerHTML = expLines.join("");
        addTestHistoryEntry({
          mode: `🕳️ Cloze: ${item.title}`,
          score: `${right}/${blanks.length}`,
          pct,
          passed: pct >= 60,
          date: new Date().toLocaleString()
        });
        onHistoryUpdate();
      };
    }
    renderCloze();
  }

  /* ===================== 3. MATCH THE PAIRS (UNLIMITED!) ===================== */
  function startMatchMode(scope, count = 6) {
    let subType = "vocab"; // "vocab" | "kanji"
    const pairCount = Math.min(Math.max(4, count), 10);

    function renderRound() {
      const { vocab, kanji } = getData();
      let pairs = [];
      if (subType === "vocab") {
        let pool = vocab.filter(v => matchScope(v.lesson, scope) && v.jp && v.bn);
        if (pool.length < pairCount) pool = vocab.filter(v => v.jp && v.bn);
        pairs = shuffleArr(pool).slice(0, pairCount).map(v => ({
          id: v.id,
          leftMain: v.jp,
          leftSub: `${v.romaji}${v.kanji ? " • " + v.kanji : ""}`,
          rightMain: v.bn,
          rightSub: v.en,
          tts: v.tts
        }));
      } else {
        let pool = kanji.filter(k => matchScope(k.lesson, scope));
        if (pool.length < pairCount) pool = kanji;
        pairs = shuffleArr(pool).slice(0, pairCount).map(k => ({
          id: k.id,
          leftMain: k.kanji,
          leftSub: `Lesson ${k.lesson}`,
          rightMain: k.bn,
          rightSub: k.en,
          tts: k.tts
        }));
      }

      const leftList = shuffleArr(pairs);
      const rightList = shuffleArr(pairs);
      let selLeft = null;
      let selRight = null;
      let matched = 0;
      let mistakes = 0;

      showHost(`
        <div class="t-topbar">
          <div><strong>🔗 Match the Pairs</strong> • <span id="mStat">মিলিয়েছেন: 0 / ${pairs.length} • ভুল: 0</span></div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button id="mTypeVocab" class="${subType === "vocab" ? "active" : ""}">📚 Vocab Match</button>
            <button id="mTypeKanji" class="${subType === "kanji" ? "active" : ""}">🈶 Kanji Match</button>
            <button id="mNewRound" class="primary">🆕 নতুন ৬টি জোড়া</button>
            <button id="mExit">✕ লবি</button>
          </div>
        </div>
        <div class="t-qcard">
          <p style="margin:0 0 12px; font-size:0.86rem; color:var(--muted);">বাম দিক থেকে একটি জাপানি শব্দ/কানজি সিলেক্ট করুন, তারপর ডান দিক থেকে তার সঠিক বাংলা/ইংরেজি অর্থ মিলান!</p>
          <div class="t-match-grid">
            <div class="t-match-col" id="mLeftCol">
              ${leftList.map(p => `<button class="t-match-tile" data-id="${p.id}" data-tts="${escapeHtml(p.tts)}">
                <strong style="font-size:${subType === "kanji" ? "1.6rem" : "1.05rem"};">${escapeHtml(p.leftMain)}</strong>
                <span class="g-romaji" style="font-size:0.78rem;">${escapeHtml(p.leftSub)}</span>
              </button>`).join("")}
            </div>
            <div class="t-match-col" id="mRightCol">
              ${rightList.map(p => `<button class="t-match-tile" data-id="${p.id}">
                <strong>${escapeHtml(p.rightMain)}</strong>
                <span style="font-size:0.78rem; color:var(--muted);">${escapeHtml(p.rightSub)}</span>
              </button>`).join("")}
            </div>
          </div>
          <div id="mDoneBanner" class="t-feedback ok" style="display:none; margin-top:14px; text-align:center;"></div>
        </div>
      `);

      document.getElementById("mExit").onclick = exitToLobby;
      document.getElementById("mNewRound").onclick = renderRound;
      document.getElementById("mTypeVocab").onclick = () => { subType = "vocab"; renderRound(); };
      document.getElementById("mTypeKanji").onclick = () => { subType = "kanji"; renderRound(); };

      function checkPair() {
        if (!selLeft || !selRight) return;
        const lId = selLeft.getAttribute("data-id");
        const rId = selRight.getAttribute("data-id");
        if (lId === rId) {
          selLeft.classList.remove("selected");
          selRight.classList.remove("selected");
          selLeft.classList.add("matched");
          selRight.classList.add("matched");
          selLeft.disabled = true;
          selRight.disabled = true;
          speakWithRate(selLeft.getAttribute("data-tts"));
          matched++;
        } else {
          mistakes++;
          const a = selLeft, b = selRight;
          a.classList.add("wrong");
          b.classList.add("wrong");
          setTimeout(() => {
            a.classList.remove("selected", "wrong");
            b.classList.remove("selected", "wrong");
          }, 420);
        }
        selLeft = null;
        selRight = null;
        document.getElementById("mStat").textContent = `মিলিয়েছেন: ${matched} / ${pairs.length} • ভুল: ${mistakes}`;
        if (matched === pairs.length) {
          const pct = Math.max(40, Math.round((pairs.length / (pairs.length + mistakes)) * 100));
          const b = document.getElementById("mDoneBanner");
          b.style.display = "block";
          b.innerHTML = `🎉 <strong>অসাধারণ! সব ${pairs.length}টি জোড়া মিলিয়েছেন!</strong> (ভুল: ${mistakes} বার) — আরও খেলতে উপরে <b>🆕 নতুন ৬টি জোড়া</b> চাপুন!`;
          addTestHistoryEntry({
            mode: `🔗 Match (${subType === "kanji" ? "Kanji" : "Vocab"})`,
            score: `${pairs.length}/${pairs.length} (${mistakes} err)`,
            pct,
            passed: true,
            date: new Date().toLocaleString()
          });
          onHistoryUpdate();
        }
      }

      document.querySelectorAll("#mLeftCol .t-match-tile").forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll("#mLeftCol .t-match-tile.selected").forEach(x => x.classList.remove("selected"));
          btn.classList.add("selected");
          selLeft = btn;
          checkPair();
        };
      });
      document.querySelectorAll("#mRightCol .t-match-tile").forEach(btn => {
        btn.onclick = () => {
          document.querySelectorAll("#mRightCol .t-match-tile.selected").forEach(x => x.classList.remove("selected"));
          btn.classList.add("selected");
          selRight = btn;
          checkPair();
        };
      });
    }
    renderRound();
  }

  /* ===================== 4. SENTENCE SCRAMBLE (JLPT ★ ORDERING) ===================== */
  function startScrambleMode(count = 10) {
    const allItems = shuffleArr(getData().interactive?.scrambles || []);
    if (!allItems.length) return alert("কোনো Sentence Scramble প্রশ্ন পাওয়া যায়নি।");
    const items = allItems.slice(0, Math.min(count, allItems.length));
    let sIdx = 0;
    let score = 0;

    function renderScramble() {
      const item = items[sIdx];
      const pool = shuffleArr(item.tiles.map((text, idx) => ({ idx, text })));
      let chosen = [];
      let checked = false;

      showHost(`
        <div class="t-topbar">
          <div><strong>🔀 Sentence Scramble (★ বাক্য সাজানো)</strong> • প্রশ্ন ${sIdx + 1} / ${items.length} (Lesson ${item.lesson})</div>
          <div style="display:flex; gap:8px; align-items:center;">
            <span>✅ ${score}</span>
            <button id="scExit">✕ লবি</button>
          </div>
        </div>
        <div class="t-qcard">
          <div style="font-size:0.84rem; color:var(--muted); margin-bottom:4px;">নিচের বাংলা বাক্যটি সঠিক জাপানি ক্রমে সাজান (টুকরোগুলোতে ক্লিক করুন):</div>
          <div style="font-size:1.2rem; font-weight:700; margin-bottom:14px;">🇧🇩 ${escapeHtml(item.bn)}</div>

          <div class="t-scramble-zone" id="scZone">
            <span style="color:var(--muted); font-size:0.84rem;">এখানে আপনার সাজানো জাপানি বাক্য দেখাবে...</span>
          </div>

          <div class="t-tile-bank" id="scBank"></div>

          <div style="margin-top:14px; display:flex; gap:8px; flex-wrap:wrap;">
            <button id="scCheckBtn" class="primary">✅ উত্তর যাচাই করুন</button>
            <button id="scResetBtn">↺ রিসেট</button>
          </div>
          <div id="scFeedback" class="t-feedback"></div>
        </div>
      `);

      document.getElementById("scExit").onclick = exitToLobby;

      function paintTiles() {
        const zone = document.getElementById("scZone");
        const bank = document.getElementById("scBank");
        if (!chosen.length) {
          zone.innerHTML = `<span style="color:var(--muted); font-size:0.84rem;">এখানে আপনার সাজানো জাপানি বাক্য দেখাবে...</span>`;
        } else {
          zone.innerHTML = chosen.map((t, ci) => `<button class="t-tile placed" data-ci="${ci}">${escapeHtml(t.text)}</button>`).join("");
          zone.querySelectorAll(".t-tile").forEach(b => {
            b.onclick = () => {
              if (checked) return;
              chosen.splice(parseInt(b.getAttribute("data-ci"), 10), 1);
              paintTiles();
            };
          });
        }
        const chosenIds = new Set(chosen.map(c => c.idx));
        bank.innerHTML = pool.map(t => `<button class="t-tile" data-idx="${t.idx}" ${chosenIds.has(t.idx) ? "disabled" : ""}>${escapeHtml(t.text)}</button>`).join("");
        bank.querySelectorAll(".t-tile").forEach(b => {
          b.onclick = () => {
            if (checked) return;
            const tid = parseInt(b.getAttribute("data-idx"), 10);
            const found = pool.find(x => x.idx === tid);
            if (found) {
              chosen.push(found);
              paintTiles();
            }
          };
        });
      }

      paintTiles();
      document.getElementById("scResetBtn").onclick = () => {
        if (checked) return;
        chosen = [];
        paintTiles();
      };

      document.getElementById("scCheckBtn").onclick = () => {
        if (checked) return;
        if (chosen.length !== item.tiles.length) {
          alert("সবগুলো শব্দ-টুকরো সাজিয়ে তারপর যাচাই করুন!");
          return;
        }
        checked = true;
        const userSent = chosen.map(c => c.text).join(" ");
        const rightSent = item.tiles.join(" ");
        const ok = userSent === rightSent;
        if (ok) score++;
        const fb = document.getElementById("scFeedback");
        fb.className = "t-feedback " + (ok ? "ok" : "bad");
        fb.innerHTML = `
          <div style="font-weight:700; margin-bottom:4px;">${ok ? "✅ একদম সঠিক বাক্য!" : "❌ ক্রমটি ঠিক হয়নি! সঠিক বাক্য:"}</div>
          <div style="font-size:1.1rem; font-weight:700;">${escapeHtml(rightSent)}</div>
          <div class="g-romaji" style="margin:3px 0;">${escapeHtml(item.romaji)}</div>
          <div style="font-size:0.86rem; color:var(--muted);">💡 ${escapeHtml(item.exp)}</div>
          <div class="t-next-row">
            <button id="scSpeakBtn">🔊 বাক্যটি শুনুন</button>
            <button id="scNextBtn" class="primary">${sIdx === items.length - 1 ? "🏁 শেষ করুন" : "পরের বাক্য ➡️"}</button>
          </div>
        `;
        document.getElementById("scSpeakBtn").onclick = () => speakWithRate(item.tiles.join(""));
        document.getElementById("scNextBtn").onclick = () => {
          if (sIdx < items.length - 1) {
            sIdx++;
            renderScramble();
          } else {
            const pct = Math.round((score / items.length) * 100);
            addTestHistoryEntry({
              mode: "🔀 Sentence Scramble ★",
              score: `${score}/${items.length}`,
              pct,
              passed: pct >= 60,
              date: new Date().toLocaleString()
            });
            onHistoryUpdate();
            exitToLobby();
          }
        };
      };
    }
    renderScramble();
  }

  return {
    startPassageMode,
    startClozeMode,
    startMatchMode,
    startScrambleMode,
    hide: () => { const el = host(); if (el) el.style.display = "none"; }
  };
}

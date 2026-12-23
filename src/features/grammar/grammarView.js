import { speakText } from "../../services/speech.js";

export function getGrammarOrder(level) {
  const start = level === "N3" ? 51 : level === "N4" ? 26 : 1;
  return ["intro", ...Array.from({ length: 25 }, (_, i) => String(start + i)), "summary"];
}

export function createGrammarFeature({ getGrammar, getState, setState, onSwitchTab, onOpenLessonTest, onRebuildPills }) {
  function render() {
    const { currentGrammarKey, level } = getState();
    const order = getGrammarOrder(level);
    const sec = getGrammar()[currentGrammarKey];
    const box = document.getElementById("grammarContent");
    box.innerHTML = sec ? sec.html : "<p>Lesson not found.</p>";
    box.querySelectorAll(".g-play").forEach(btn => {
      btn.onclick = () => {
        box.querySelectorAll(".g-play.speaking").forEach(b => b.classList.remove("speaking"));
        btn.classList.add("speaking");
        speakText(btn.getAttribute("data-tts"), () => btn.classList.remove("speaking"));
      };
    });

    const idx = order.indexOf(currentGrammarKey);
    document.getElementById("gPrevBtn").disabled = idx <= 0;
    document.getElementById("gNextBtn").disabled = idx >= order.length - 1;

    const sw = document.getElementById("gSwitchVocabBtn");
    const gt = document.getElementById("gTakeTestBtn");
    if (/^\d+$/.test(currentGrammarKey)) {
      sw.style.display = "";
      sw.textContent = `📚 Lesson ${currentGrammarKey}-এর Vocabulary দেখুন`;
      gt.style.display = "";
      gt.textContent = `📝 Lesson ${currentGrammarKey}-এর টেস্ট দিন`;
    } else {
      sw.style.display = "none";
      gt.style.display = "none";
    }
  }

  function bindEvents() {
    document.getElementById("gPrevBtn").onclick = () => {
      const { currentGrammarKey, level, currentLesson } = getState();
      const order = getGrammarOrder(level);
      const idx = order.indexOf(currentGrammarKey);
      if (idx > 0) {
        const nextKey = order[idx - 1];
        setState({
          currentGrammarKey: nextKey,
          currentLesson: /^\d+$/.test(nextKey) ? parseInt(nextKey, 10) : currentLesson
        });
        onRebuildPills();
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    document.getElementById("gNextBtn").onclick = () => {
      const { currentGrammarKey, level, currentLesson } = getState();
      const order = getGrammarOrder(level);
      const idx = order.indexOf(currentGrammarKey);
      if (idx < order.length - 1) {
        const nextKey = order[idx + 1];
        setState({
          currentGrammarKey: nextKey,
          currentLesson: /^\d+$/.test(nextKey) ? parseInt(nextKey, 10) : currentLesson
        });
        onRebuildPills();
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };

    document.getElementById("gSwitchVocabBtn").onclick = () => {
      const key = getState().currentGrammarKey;
      if (/^\d+$/.test(key)) setState({ currentLesson: parseInt(key, 10) });
      onSwitchTab("vocab");
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    document.getElementById("gTakeTestBtn").onclick = () => {
      const key = getState().currentGrammarKey;
      onOpenLessonTest(/^\d+$/.test(key) ? "L" + key : "all");
    };
  }

  return { render, bindEvents };
}

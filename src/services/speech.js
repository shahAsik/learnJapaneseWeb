let jaVoices = [];
let selectedVoice = null;
let repeat2x = false;

export function setRepeat2x(val) {
  repeat2x = Boolean(val);
}

export function getRepeat2x() {
  return repeat2x;
}

export function initVoices() {
  const load = () => {
    const all = speechSynthesis.getVoices();
    jaVoices = all.filter(v => v.lang && v.lang.toLowerCase().startsWith("ja"));
    const sel = document.getElementById("voiceSelect");
    const banner = document.getElementById("voiceBanner");
    if (!sel) return;
    sel.innerHTML = "";
    if (jaVoices.length === 0) {
      if (banner) banner.style.display = "block";
      const opt = document.createElement("option");
      opt.textContent = "Default ja-JP (Auto)";
      sel.appendChild(opt);
      selectedVoice = null;
    } else {
      if (banner) banner.style.display = "none";
      jaVoices.sort((a, b) => {
        const score = v => (v.name.includes("Natural") || v.name.includes("Nanami") ? 3 : v.name.includes("Google") ? 2 : 1);
        return score(b) - score(a);
      });
      jaVoices.forEach((v, i) => {
        const opt = document.createElement("option");
        opt.value = i;
        opt.textContent = "🎙️ " + v.name.replace("Microsoft ", "").replace(" Online (Natural)", " ★");
        sel.appendChild(opt);
      });
      selectedVoice = jaVoices[0];
    }
  };

  speechSynthesis.onvoiceschanged = load;
  load();
  setTimeout(load, 400);

  const sel = document.getElementById("voiceSelect");
  if (sel) {
    sel.addEventListener("change", e => {
      selectedVoice = jaVoices[parseInt(e.target.value, 10)] || null;
    });
  }
}

export function cancelSpeech() {
  speechSynthesis.cancel();
}

export function speakText(text, onEnd) {
  speechSynthesis.cancel();
  const speedEl = document.getElementById("speedSelect");
  const speed = speedEl ? parseFloat(speedEl.value) : 0.82;
  const speakOnce = (cb) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    u.rate = speed;
    if (selectedVoice) u.voice = selectedVoice;
    u.onend = () => cb && cb();
    u.onerror = () => cb && cb();
    speechSynthesis.speak(u);
  };
  if (repeat2x) {
    speakOnce(() => setTimeout(() => speakOnce(onEnd), 350));
  } else {
    speakOnce(onEnd);
  }
}

export function speakWithRate(text, rateOverride) {
  speechSynthesis.cancel();
  const speedEl = document.getElementById("speedSelect");
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = rateOverride || (speedEl ? parseFloat(speedEl.value) : 0.82);
  if (selectedVoice) u.voice = selectedVoice;
  speechSynthesis.speak(u);
}

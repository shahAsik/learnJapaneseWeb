let jaVoices = [];
let selectedVoice = null;
let repeat2x = false;
let voiceGender = localStorage.getItem("jlpt_voice_gender") === "male" ? "male" : "female";

const MALE_HINTS = ["keita", "ichiro", "otoya", "naoki", "daichi", "takumi", "hattori", "male", "man"];
const FEMALE_HINTS = ["nanami", "haruka", "ayumi", "kyoko", "mayu", "shiori", "sayaka", "female", "woman"];

function isMaleVoice(v) {
  const n = (v?.name || "").toLowerCase();
  return MALE_HINTS.some(k => n.includes(k));
}

function isFemaleVoice(v) {
  const n = (v?.name || "").toLowerCase();
  return FEMALE_HINTS.some(k => n.includes(k));
}

function updateGenderButton() {
  const btn = document.getElementById("voiceGenderBtn");
  if (!btn) return;
  btn.textContent = voiceGender === "male" ? "👨 Male" : "👩 Female";
  btn.classList.toggle("active", voiceGender === "male");
}

function pickBestVoiceForGender() {
  if (!jaVoices.length) {
    selectedVoice = null;
    return -1;
  }
  const idx = jaVoices.findIndex(v => (voiceGender === "male" ? isMaleVoice(v) : isFemaleVoice(v)));
  const chosenIdx = idx >= 0 ? idx : 0;
  selectedVoice = jaVoices[chosenIdx];
  return chosenIdx;
}

function getEffectivePitch() {
  if (voiceGender === "male") {
    // If real native male voice is selected, keep natural pitch; otherwise deepen pitch for male tone
    return selectedVoice && isMaleVoice(selectedVoice) ? 1.0 : 0.72;
  }
  return selectedVoice && isMaleVoice(selectedVoice) ? 1.18 : 1.0;
}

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
      opt.textContent = voiceGender === "male" ? "👨 Default ja-JP (Male)" : "👩 Default ja-JP (Auto)";
      sel.appendChild(opt);
      selectedVoice = null;
    } else {
      if (banner) banner.style.display = "none";
      jaVoices.sort((a, b) => {
        const score = v => (v.name.includes("Natural") || v.name.includes("Nanami") || v.name.includes("Keita") ? 3 : v.name.includes("Google") ? 2 : 1);
        return score(b) - score(a);
      });
      jaVoices.forEach((v, i) => {
        const opt = document.createElement("option");
        opt.value = i;
        const icon = isMaleVoice(v) ? "👨" : isFemaleVoice(v) ? "👩" : "🎙️";
        opt.textContent = icon + " " + v.name.replace("Microsoft ", "").replace(" Online (Natural)", " ★");
        sel.appendChild(opt);
      });
      const bestIdx = pickBestVoiceForGender();
      if (bestIdx >= 0) sel.value = String(bestIdx);
    }
    updateGenderButton();
  };

  speechSynthesis.onvoiceschanged = load;
  load();
  setTimeout(load, 400);

  const sel = document.getElementById("voiceSelect");
  if (sel) {
    sel.addEventListener("change", e => {
      const chosen = jaVoices[parseInt(e.target.value, 10)] || null;
      selectedVoice = chosen;
      if (chosen && isMaleVoice(chosen)) {
        voiceGender = "male";
        localStorage.setItem("jlpt_voice_gender", "male");
        updateGenderButton();
      } else if (chosen && isFemaleVoice(chosen)) {
        voiceGender = "female";
        localStorage.setItem("jlpt_voice_gender", "female");
        updateGenderButton();
      }
    });
  }

  const genderBtn = document.getElementById("voiceGenderBtn");
  if (genderBtn) {
    genderBtn.addEventListener("click", () => {
      voiceGender = voiceGender === "male" ? "female" : "male";
      localStorage.setItem("jlpt_voice_gender", voiceGender);
      const bestIdx = pickBestVoiceForGender();
      if (sel && bestIdx >= 0) sel.value = String(bestIdx);
      updateGenderButton();
      speakWithRate("こんにちは");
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
  const pitch = getEffectivePitch();
  const speakOnce = (cb) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "ja-JP";
    u.rate = speed;
    u.pitch = pitch;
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
  u.pitch = getEffectivePitch();
  if (selectedVoice) u.voice = selectedVoice;
  speechSynthesis.speak(u);
}

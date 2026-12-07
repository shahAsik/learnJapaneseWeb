let jaVoices = [];
let selectedVoice = null;
let repeat2x = false;
let voiceGender = localStorage.getItem("jlpt_voice_gender") === "male" ? "male" : "female";
let maleManifest = {};
let activeAudio = null;

// Real native Japanese male voice identifiers across Windows/Edge, macOS/iOS, and Android Google TTS
const MALE_HINTS = ["keita", "ichiro", "otoya", "naoki", "daichi", "takumi", "hattori", "x-jac", "x-jad", "x-jaf", "male", "man"];
const FEMALE_HINTS = ["nanami", "haruka", "ayumi", "kyoko", "mayu", "shiori", "sayaka", "x-jab", "x-htm", "female", "woman"];

function isMaleVoice(v) {
  const n = ((v?.name || "") + " " + (v?.voiceURI || "")).toLowerCase();
  return MALE_HINTS.some(k => n.includes(k));
}

function isFemaleVoice(v) {
  const n = ((v?.name || "") + " " + (v?.voiceURI || "")).toLowerCase();
  return FEMALE_HINTS.some(k => n.includes(k));
}

async function loadMaleManifest() {
  try {
    const res = await fetch("./audio/male/manifest.json");
    if (res.ok) {
      maleManifest = await res.json();
    }
  } catch {
    maleManifest = {};
  }
}

function updateGenderButton() {
  const btn = document.getElementById("voiceGenderBtn");
  if (!btn) return;
  btn.textContent = voiceGender === "male" ? "👨 Male (Keita)" : "👩 Female";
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

export function setRepeat2x(val) {
  repeat2x = Boolean(val);
}

export function getRepeat2x() {
  return repeat2x;
}

export function initVoices() {
  loadMaleManifest();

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
      opt.textContent = voiceGender === "male" ? "👨 Keita Neural (MP3)" : "👩 Default ja-JP";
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
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {}
    activeAudio = null;
  }
  if (window.speechSynthesis) {
    speechSynthesis.cancel();
  }
}

function playMp3Once(url, speed, onEnd, onFail) {
  const audio = new Audio(url);
  audio.playbackRate = Math.max(0.5, Math.min(2.0, speed));
  activeAudio = audio;
  audio.onended = () => {
    if (activeAudio === audio) activeAudio = null;
    if (onEnd) onEnd();
  };
  audio.onerror = () => {
    if (activeAudio === audio) activeAudio = null;
    if (onFail) onFail();
  };
  audio.play().catch(() => {
    if (activeAudio === audio) activeAudio = null;
    if (onFail) onFail();
  });
}

function speakSystemOnce(text, speed, cb) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = speed;
  u.pitch = voiceGender === "male" && (!selectedVoice || !isMaleVoice(selectedVoice)) ? 0.72 : 1.0;
  if (selectedVoice) u.voice = selectedVoice;
  u.onend = () => cb && cb();
  u.onerror = () => cb && cb();
  speechSynthesis.speak(u);
}

export function speakText(text, onEnd) {
  cancelSpeech();
  const clean = String(text || "").trim();
  if (!clean) {
    if (onEnd) onEnd();
    return;
  }
  const speedEl = document.getElementById("speedSelect");
  const speed = speedEl ? parseFloat(speedEl.value) : 0.82;
  const mp3File = voiceGender === "male" ? maleManifest[clean] : null;

  const speakOnce = (cb) => {
    if (mp3File) {
      playMp3Once(`./audio/male/${mp3File}`, speed, cb, () => speakSystemOnce(clean, speed, cb));
    } else {
      speakSystemOnce(clean, speed, cb);
    }
  };

  if (repeat2x) {
    speakOnce(() => setTimeout(() => speakOnce(onEnd), 350));
  } else {
    speakOnce(onEnd);
  }
}

export function speakWithRate(text, rateOverride) {
  cancelSpeech();
  const clean = String(text || "").trim();
  if (!clean) return;
  const speedEl = document.getElementById("speedSelect");
  const speed = rateOverride || (speedEl ? parseFloat(speedEl.value) : 0.82);
  const mp3File = voiceGender === "male" ? maleManifest[clean] : null;
  if (mp3File) {
    playMp3Once(`./audio/male/${mp3File}`, speed, null, () => speakSystemOnce(clean, speed, null));
  } else {
    speakSystemOnce(clean, speed, null);
  }
}
